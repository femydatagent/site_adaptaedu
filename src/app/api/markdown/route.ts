import type { NextRequest } from 'next/server';
import { INTERNAL_FETCH_HEADER, MARKDOWN_PATH_HEADER } from '@/lib/markdown/accept';
import { estimateTokens, htmlToMarkdown } from '@/lib/markdown/html-to-markdown';

/**
 * Versão em markdown de uma página do site. Não é chamada diretamente: o
 * src/proxy.ts reescreve para cá as requisições com `Accept: text/markdown`,
 * passando o caminho original num cabeçalho (ou em `?path=`, para testar à
 * mão). A rota busca o HTML da própria
 * página e o converte, então todo conteúdo novo ganha markdown sem trabalho.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FETCH_TIMEOUT_MS = 10_000;
/** Limite do HTML convertido, o mesmo da Cloudflare (6 MiB). */
const MAX_HTML_BYTES = 6 * 1024 * 1024;

function markdownResponse(body: string, status: number, extra: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      // Privado: todas as páginas passam pela mesma URL interna (/api/markdown),
      // então um cache compartilhado que a usasse como chave misturaria páginas.
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
      'x-markdown-tokens': String(estimateTokens(body)),
      ...extra,
    },
  });
}

/**
 * Só caminhos de página do próprio site: começa com uma única `/` (barra dupla
 * é URL de outro host) e nunca aponta para a API ou para os arquivos do Next.
 */
function resolveTarget(path: string | null, origin: string): URL | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  let target: URL;
  try {
    target = new URL(path, origin);
  } catch {
    return null;
  }
  if (target.origin !== origin) return null;
  if (/^\/(api|_next|_vercel)(\/|$)/.test(target.pathname)) return null;
  return target;
}

export async function GET(req: NextRequest): Promise<Response> {
  const origin = req.nextUrl.origin;
  const path = req.headers.get(MARKDOWN_PATH_HEADER) ?? req.nextUrl.searchParams.get('path');
  const target = resolveTarget(path, origin);
  if (!target) return markdownResponse('# 400\n\nCaminho inválido.\n', 400);

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { accept: 'text/html', [INTERNAL_FETCH_HEADER]: '1' },
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    console.error('[markdown] falha ao buscar a página', target.pathname, error);
    return markdownResponse('# 502\n\nNão foi possível gerar a versão em markdown desta página.\n', 502);
  }

  // Redirecionamento: devolve como veio; o agente segue e negocia de novo.
  const location = upstream.headers.get('location');
  if (upstream.status >= 300 && upstream.status < 400 && location) {
    return new Response(null, { status: upstream.status, headers: { Location: location, Vary: 'Accept' } });
  }

  // O HTML do not-found do Next chega sem conteúdo (só o payload em scripts).
  if (upstream.status === 404) {
    return markdownResponse(`# 404\n\nPágina não encontrada: ${target.pathname}\n\nÍndice do site: ${origin}/llms.txt\n`, 404);
  }

  const contentType = upstream.headers.get('content-type') ?? '';
  if (!contentType.includes('text/html')) {
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': contentType || 'application/octet-stream', Vary: 'Accept' },
    });
  }

  const html = await upstream.text();
  if (Buffer.byteLength(html) > MAX_HTML_BYTES) {
    return markdownResponse('# 502\n\nPágina grande demais para converter em markdown.\n', 502);
  }

  return markdownResponse(htmlToMarkdown(html, target.toString()), upstream.status);
}

export async function HEAD(req: NextRequest): Promise<Response> {
  const res = await GET(req);
  return new Response(null, { status: res.status, headers: res.headers });
}
