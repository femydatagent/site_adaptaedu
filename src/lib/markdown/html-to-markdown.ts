import { NodeHtmlMarkdown } from 'node-html-markdown';
import { parse, type HTMLElement } from 'node-html-parser';

/**
 * Converte o HTML já renderizado de uma página em markdown para agentes, no
 * mesmo formato do Markdown for Agents da Cloudflare: front matter com os
 * metadados, o conteúdo principal e, no fim, o JSON-LD da página.
 */

/** O que não é conteúdo: navegação, rodapés, scripts, widgets, formulários e decoração. */
const NON_CONTENT_SELECTORS = [
  'script',
  'style',
  'noscript',
  'template',
  'svg',
  'iframe',
  'header',
  'nav',
  'footer',
  'form',
  'button',
  'dialog',
  '[hidden]',
  '[aria-hidden="true"]',
  '[role="dialog"]',
].join(', ');

const converter = new NodeHtmlMarkdown({ maxConsecutiveNewlines: 2 });

type FrontMatter = Partial<Record<'title' | 'description' | 'image' | 'url' | 'lang', string>>;

function meta(root: HTMLElement, selector: string): string | undefined {
  const value = root.querySelector(selector)?.getAttribute('content')?.trim();
  return value || undefined;
}

function frontMatterOf(root: HTMLElement): FrontMatter {
  const title = root.querySelector('title')?.text.trim() || meta(root, 'meta[property="og:title"]');
  return {
    title,
    description: meta(root, 'meta[name="description"]') ?? meta(root, 'meta[property="og:description"]'),
    image: meta(root, 'meta[property="og:image"]'),
    url: root.querySelector('link[rel="canonical"]')?.getAttribute('href')?.trim() || undefined,
    lang: root.querySelector('html')?.getAttribute('lang')?.trim() || undefined,
  };
}

/** YAML entre `---`; os valores vão como strings JSON, que também são YAML válido. */
function renderFrontMatter(fields: FrontMatter): string {
  const lines = Object.entries(fields)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
  return lines.length ? ['---', ...lines, '---', ''].join('\n') : '';
}

function jsonLdOf(root: HTMLElement): string {
  const blocks = root
    .querySelectorAll('script[type="application/ld+json"]')
    .flatMap(script => {
      try {
        return [JSON.parse(script.textContent)];
      } catch {
        return [];
      }
    });
  if (!blocks.length) return '';
  const data = blocks.length === 1 ? blocks[0] : blocks;
  return ['```json', JSON.stringify(data, null, 2), '```', ''].join('\n');
}

/** Links e imagens com URL absoluta, para que o markdown funcione fora do site. */
function absolutize(content: HTMLElement, baseUrl: string): void {
  for (const [selector, attr] of [['a[href]', 'href'], ['img[src]', 'src']] as const) {
    for (const el of content.querySelectorAll(selector)) {
      const value = el.getAttribute(attr);
      if (!value || value.startsWith('#') || value.startsWith('data:')) continue;
      try {
        el.setAttribute(attr, new URL(value, baseUrl).toString());
      } catch {
        // URL inválida: fica como veio.
      }
    }
  }
}

function contentOf(root: HTMLElement): HTMLElement | null {
  return root.querySelector('main') ?? root.querySelector('body');
}

/** Markdown de uma página HTML completa; `baseUrl` resolve os links relativos. */
export function htmlToMarkdown(html: string, baseUrl: string): string {
  const root = parse(html, { comment: false });
  const frontMatter = renderFrontMatter(frontMatterOf(root));
  const jsonLd = jsonLdOf(root);

  const content = contentOf(root);
  let body = '';
  if (content) {
    for (const el of content.querySelectorAll(NON_CONTENT_SELECTORS)) el.remove();
    // Imagem com alt vazio é decorativa por definição (WCAG): não vira markdown.
    for (const img of content.querySelectorAll('img')) {
      if (!img.getAttribute('alt')?.trim()) img.remove();
    }
    absolutize(content, baseUrl);
    body = converter.translate(content.innerHTML).trim();
  }

  return [frontMatter, body, jsonLd].map(part => part.trim()).filter(Boolean).join('\n\n') + '\n';
}

/** Estimativa de tokens (≈ 4 caracteres por token), para o cabeçalho `x-markdown-tokens`. */
export function estimateTokens(markdown: string): number {
  return Math.ceil(markdown.length / 4);
}
