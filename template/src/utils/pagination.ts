import { HttpError } from './http-error';

export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
// O guia da avaliação limita a listagem a 50 documentos por página.
export const MAX_LIMIT = 50;

/**
 * Converte um parâmetro de paginação em inteiro positivo.
 * Valores ausentes usam o padrão; valores inválidos geram 400.
 */
function parsePositiveInt(value: unknown, fallback: number, campo: string): number {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new HttpError(400, `${campo} deve ser um número inteiro.`);
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new HttpError(400, `${campo} deve ser um número inteiro maior ou igual a 1.`);
  }
  return parsed;
}

export function parsePagination(page?: unknown, limit?: unknown): PaginationOptions {
  const pagina = parsePositiveInt(page, DEFAULT_PAGE, 'page');
  const limite = parsePositiveInt(limit, DEFAULT_LIMIT, 'limit');
  const limitFinal = Math.min(limite, MAX_LIMIT);
  return {
    page: pagina,
    limit: limitFinal,
    skip: (pagina - 1) * limitFinal,
  };
}

/**
 * skip/limit atende à avaliação. Paginação por cursor (por exemplo,
 * `_id > ultimoId`) é preferível em coleções grandes ou com muitas
 * inserções, porque evita custo crescente de skip e resultados duplicados.
 */
