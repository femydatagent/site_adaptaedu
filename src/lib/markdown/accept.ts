/**
 * Negociação de conteúdo para agentes (Markdown for Agents): decide, pelo
 * cabeçalho `Accept`, se a resposta deve sair em markdown em vez de HTML.
 */

export const MARKDOWN_MEDIA_TYPE = 'text/markdown';

/** Marca as requisições que a própria rota de markdown faz ao site, para não voltar a negociar. */
export const INTERNAL_FETCH_HEADER = 'x-adaptaedu-markdown-source';

/** Caminho original (com query) que o proxy repassa para a rota de markdown. */
export const MARKDOWN_PATH_HEADER = 'x-adaptaedu-markdown-path';

type MediaRange = { type: string; q: number };

function parseMediaRange(part: string): MediaRange | null {
  const [rawType, ...params] = part.split(';');
  const type = rawType.trim().toLowerCase();
  if (!type) return null;

  let q = 1;
  for (const param of params) {
    const [key, value] = param.split('=').map(s => s.trim().toLowerCase());
    if (key !== 'q') continue;
    const parsed = Number(value);
    q = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), 1) : 0;
  }
  return { type, q };
}

function qualityOf(ranges: MediaRange[], type: string): number {
  return ranges.reduce((best, range) => (range.type === type ? Math.max(best, range.q) : best), 0);
}

/**
 * `true` quando o cliente pede `text/markdown` explicitamente (q > 0) e não
 * prefere `text/html`. Curingas (`*\/*`, `text/*`) não contam: navegadores os
 * mandam sempre, e o HTML continua sendo o padrão para eles.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;

  const ranges = accept
    .split(',')
    .map(parseMediaRange)
    .filter((range): range is MediaRange => range !== null);

  const markdown = qualityOf(ranges, MARKDOWN_MEDIA_TYPE);
  if (markdown === 0) return false;
  return markdown >= qualityOf(ranges, 'text/html');
}
