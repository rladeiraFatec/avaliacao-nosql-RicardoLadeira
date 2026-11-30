import { FilterQuery } from 'mongoose';
import { ProductDocument } from '../models/product.model';
import { HttpError } from './http-error';

const MAX_TERMO_LENGTH = 60;

/** Escapa caracteres especiais para que o termo seja tratado como texto literal. */
function escapeRegExp(termo: string): string {
  return termo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBoolean(value: unknown, campo: string): boolean {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  throw new HttpError(400, `${campo} deve ser true ou false.`);
}

function parseNumber(value: unknown, campo: string): number {
  const parsed = Number(value);
  if (value === undefined || value === '' || !Number.isFinite(parsed)) {
    throw new HttpError(400, `${campo} deve ser um número válido.`);
  }
  if (parsed < 0) {
    throw new HttpError(400, `${campo} não pode ser negativo.`);
  }
  return parsed;
}

function parseString(value: unknown, campo: string): string {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${campo} deve ser texto.`);
  }
  return value;
}

/**
 * Constrói o filtro a partir de uma lista fechada de parâmetros.
 * O objeto recebido do cliente nunca é usado diretamente como consulta.
 *
 * Parâmetros aceitos: ativo, estoqueMax, precoMin, precoMax, termo,
 * somenteComDescricao e modo ("e" padrão, "ou" para combinar com $or).
 */
export function buildProductFilter(query: Record<string, unknown>): FilterQuery<ProductDocument> {
  const conditions: FilterQuery<ProductDocument>[] = [];
  const modo = query.modo === undefined ? 'e' : parseString(query.modo, 'modo');

  if (modo !== 'e' && modo !== 'ou') {
    throw new HttpError(400, 'modo deve ser "e" ou "ou".');
  }

  if (query.ativo !== undefined) {
    conditions.push({ ativo: parseBoolean(query.ativo, 'ativo') });
  }

  if (query.estoqueMax !== undefined) {
    conditions.push({ estoque: { $lte: parseNumber(query.estoqueMax, 'estoqueMax') } });
  }

  if (query.precoMin !== undefined || query.precoMax !== undefined) {
    if (
      query.precoMin !== undefined &&
      query.precoMax !== undefined &&
      parseNumber(query.precoMin, 'precoMin') > parseNumber(query.precoMax, 'precoMax')
    ) {
      throw new HttpError(400, 'precoMin não pode ser maior que precoMax.');
    }
    const preco: Record<string, number> = {};
    if (query.precoMin !== undefined) preco.$gte = parseNumber(query.precoMin, 'precoMin');
    if (query.precoMax !== undefined) preco.$lte = parseNumber(query.precoMax, 'precoMax');
    conditions.push({ preco } as FilterQuery<ProductDocument>);
  }

  if (query.termo !== undefined) {
    const termo = parseString(query.termo, 'termo').trim();
    if (termo.length === 0) {
      throw new HttpError(400, 'termo não pode ser vazio.');
    }
    if (termo.length > MAX_TERMO_LENGTH) {
      throw new HttpError(400, `termo deve ter no máximo ${MAX_TERMO_LENGTH} caracteres.`);
    }
    // Regex aplicada somente após escape: o cliente não injeta padrões.
    conditions.push({ nome: { $regex: escapeRegExp(termo), $options: 'i' } });
  }

  if (query.somenteComDescricao !== undefined) {
    const apenasComDescricao = parseBoolean(query.somenteComDescricao, 'somenteComDescricao');
    conditions.push(
      apenasComDescricao
        ? { descricao: { $exists: true, $nin: [null, ''] } }
        : { $or: [{ descricao: { $exists: false } }, { descricao: null }, { descricao: '' }] },
    );
  }

  if (conditions.length === 0) return {};
  if (conditions.length === 1) return conditions[0];
  return modo === 'ou' ? { $or: conditions } : { $and: conditions };
}
