import mongoose from 'mongoose';
import { Category } from '../models/category.model';
import { Product } from '../models/product.model';
import { HttpError } from '../utils/http-error';
import { buildProductFilter } from '../utils/query-builders';
import { parsePagination } from '../utils/pagination';

type Payload = Record<string, unknown>;

const CAMPOS_CRIACAO = ['nome', 'descricao', 'preco', 'estoque', 'ativo', 'categoriaId', 'tags'] as const;
// estoque só muda por estoqueDelta ($inc); campos de controle nunca são aceitos.
const CAMPOS_ATUALIZACAO = ['nome', 'descricao', 'preco', 'ativo', 'categoriaId', 'tags'] as const;

function idValido(id: string): void {
  if (!mongoose.isValidObjectId(id)) {
    throw new HttpError(400, 'Identificador inválido.');
  }
}

/** Converte erros de validação do Mongoose em respostas 400. */
function traduzErroValidacao(error: unknown): never {
  if (error instanceof mongoose.Error.ValidationError) {
    const mensagem = Object.values(error.errors)[0]?.message ?? 'Dados inválidos.';
    throw new HttpError(400, mensagem);
  }
  if (error instanceof mongoose.Error.CastError) {
    throw new HttpError(400, `Valor inválido para o campo ${error.path}.`);
  }
  throw error;
}

/** Mantém somente os campos previstos no contrato do produto. */
function sanitize(data: Payload, campos: readonly string[]): Payload {
  const limpo: Payload = {};
  for (const campo of campos) {
    if (data[campo] !== undefined) limpo[campo] = data[campo];
  }
  return limpo;
}

async function validarCategoria(categoriaId: unknown): Promise<void> {
  if (typeof categoriaId !== 'string' || !mongoose.isValidObjectId(categoriaId)) {
    throw new HttpError(400, 'categoriaId inválido.');
  }
  const existe = await Category.exists({ _id: categoriaId });
  if (!existe) {
    throw new HttpError(400, 'Categoria informada não existe.');
  }
}

// TODO 2 – ALUNO: implementar criação e consulta por ID.
export async function createProduct(data: Payload) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'Corpo da requisição inválido.');
  }

  const documento = sanitize(data, CAMPOS_CRIACAO);
  const obrigatorios = ['nome', 'preco', 'estoque', 'categoriaId'];
  const ausentes = obrigatorios.filter((campo) => documento[campo] === undefined || documento[campo] === '');
  if (ausentes.length > 0) {
    throw new HttpError(400, `Campos obrigatórios ausentes: ${ausentes.join(', ')}.`);
  }

  await validarCategoria(documento.categoriaId);

  try {
    return await Product.create(documento);
  } catch (error) {
    traduzErroValidacao(error);
  }
}

export async function getProductById(id: string) {
  idValido(id);
  const produto = await Product.findById(id);
  if (!produto) {
    throw new HttpError(404, 'Produto não encontrado.');
  }
  return produto;
}

// TODO 3 – ALUNO: construir filtro somente com parâmetros permitidos.
export { buildProductFilter };

// TODO 4 – ALUNO: implementar update com $set e $inc (quando estoqueDelta for informado).
export async function updateProduct(id: string, data: Payload) {
  idValido(id);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new HttpError(400, 'Corpo da requisição inválido.');
  }

  const documento = sanitize(data, CAMPOS_ATUALIZACAO);

  const deltaBruto = data.estoqueDelta;
  let delta: number | undefined;
  if (deltaBruto !== undefined) {
    delta = Number(deltaBruto);
    if (!Number.isInteger(delta) || delta === 0) {
      throw new HttpError(400, 'estoqueDelta deve ser um número inteiro diferente de zero.');
    }
  }

  if (documento.categoriaId !== undefined) {
    await validarCategoria(documento.categoriaId);
  }

  const $set: Payload = { ...documento };
  const $inc = delta !== undefined ? { estoque: delta } : undefined;

  if (Object.keys($set).length === 0 && !$inc) {
    throw new HttpError(400, 'Nenhum campo válido informado para atualização.');
  }

  // Filtro adicional impede que o $inc deixe o estoque negativo.
  const filtro: Record<string, unknown> = { _id: id };
  if ($inc && $inc.estoque < 0) {
    filtro.estoque = { $gte: Math.abs($inc.estoque) };
  }

  try {
    const atualizado = await Product.findOneAndUpdate(
      filtro,
      $inc ? { $set, $inc } : { $set },
      { new: true, runValidators: true },
    );

    if (!atualizado) {
      const existe = await Product.exists({ _id: id });
      if (!existe) throw new HttpError(404, 'Produto não encontrado.');
      throw new HttpError(400, 'Estoque insuficiente para a operação solicitada.');
    }
    return atualizado;
  } catch (error) {
    traduzErroValidacao(error);
  }
}

export async function deleteProduct(id: string) {
  idValido(id);
  // Exclusão lógica: preserva o documento para histórico.
  const produto = await Product.findByIdAndUpdate(id, { $set: { ativo: false } }, { new: true });
  if (!produto) {
    throw new HttpError(404, 'Produto não encontrado.');
  }
  return { mensagem: 'Produto desativado.', produto };
}

// TODO 5 – ALUNO: implementar paginação, limit máximo 50 e ordenação estável.
export async function listProducts(query: Record<string, unknown>) {
  const filtro = buildProductFilter(query);
  const { page, limit, skip } = parsePagination(query.page, query.limit);

  const [items, total] = await Promise.all([
    Product.find(filtro)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filtro),
  ]);

  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

// TODO 6 – ALUNO: pipeline com $match, $group, $project e $sort.
export async function stockByCategory() {
  return Product.aggregate([
    { $match: { ativo: true } },
    {
      $group: {
        _id: '$categoriaId',
        quantidadeProdutos: { $sum: 1 },
        unidadesEmEstoque: { $sum: '$estoque' },
        valorTotalEstoque: { $sum: { $multiply: ['$preco', '$estoque'] } },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'categoria',
      },
    },
    { $unwind: '$categoria' },
    {
      $project: {
        _id: 0,
        categoriaId: '$_id',
        categoria: '$categoria.nome',
        quantidadeProdutos: 1,
        unidadesEmEstoque: 1,
        valorTotalEstoque: { $round: ['$valorTotalEstoque', 2] },
      },
    },
    { $sort: { categoria: 1 } },
  ]);
}
