import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { INTERNAL_FETCH_HEADER, MARKDOWN_PATH_HEADER, prefersMarkdown } from './lib/markdown/accept';

const intlMiddleware = createMiddleware(routing);

/** Acrescenta `Accept` ao `Vary`, sem apagar o que já estiver lá. */
function varyOnAccept(response: NextResponse): NextResponse {
  const vary = response.headers.get('vary');
  const tokens = vary ? vary.split(',').map(token => token.trim().toLowerCase()) : [];
  if (!tokens.includes('accept') && !tokens.includes('*')) {
    response.headers.set('vary', vary ? `${vary}, Accept` : 'Accept');
  }
  return response;
}

function wantsMarkdown(req: NextRequest): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  if (req.headers.has(INTERNAL_FETCH_HEADER)) return false;
  return prefersMarkdown(req.headers.get('accept'));
}

/**
 * Markdown for Agents: com `Accept: text/markdown`, a mesma URL devolve a
 * página em markdown (src/app/api/markdown). Sem ele, segue o HTML de sempre,
 * com os idiomas do next-intl.
 */
export default function proxy(req: NextRequest): NextResponse {
  if (wantsMarkdown(req)) {
    // O caminho vai num cabeçalho: a query do destino de um rewrite não chega à rota.
    const headers = new Headers(req.headers);
    headers.set(MARKDOWN_PATH_HEADER, `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return varyOnAccept(NextResponse.rewrite(new URL('/api/markdown', req.url), { request: { headers } }));
  }
  return varyOnAccept(intlMiddleware(req));
}

export const config = {
  // Tudo, menos API, arquivos internos do Next e caminhos com extensão
  // (sitemap.xml, robots.txt, llms.txt, imagens).
  matcher: '/((?!api|_next|_vercel|.*\\..*).*)',
};
