import { describe, expect, test } from 'bun:test';
import { estimateTokens, htmlToMarkdown } from './html-to-markdown';

const PAGE = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <title>Página de teste | AdaptaEDU</title>
  <meta name="description" content="Descrição com &quot;aspas&quot;">
  <meta property="og:description" content="não deve aparecer">
  <meta property="og:image" content="https://www.adaptaedu.com/og/pt.png">
  <link rel="canonical" href="https://www.adaptaedu.com/teste">
  <script type="application/ld+json">{"@type":"Organization","name":"AdaptaEDU"}</script>
</head>
<body>
  <div class="promo">Faixa promocional</div>
  <header><nav><a href="/">Menu</a></nav></header>
  <main>
    <h1>Título</h1>
    <p>Texto com <a href="/escolas">link relativo</a>.</p>
    <img src="/foto.png" alt="Foto da sala">
    <img src="/enfeite.png" alt="">
    <span aria-hidden="true">decoração</span>
    <button>Agendar</button>
    <script>self.__next_f.push([1,"payload"])</script>
  </main>
  <footer>Rodapé</footer>
</body>
</html>`;

describe('htmlToMarkdown', () => {
  const md = htmlToMarkdown(PAGE, 'https://www.adaptaedu.com/teste');

  test('abre com front matter dos metadados, com valores escapados', () => {
    expect(md.startsWith('---\ntitle: "Página de teste | AdaptaEDU"\n')).toBe(true);
    expect(md).toContain('description: "Descrição com \\"aspas\\""');
    expect(md).toContain('image: "https://www.adaptaedu.com/og/pt.png"');
    expect(md).toContain('url: "https://www.adaptaedu.com/teste"');
    expect(md).toContain('lang: "pt-BR"');
    expect(md).not.toContain('não deve aparecer');
  });

  test('converte só o conteúdo principal, com links absolutos', () => {
    expect(md).toContain('# Título');
    expect(md).toContain('[link relativo](https://www.adaptaedu.com/escolas)');
    expect(md).toContain('![Foto da sala](https://www.adaptaedu.com/foto.png)');
  });

  test('descarta navegação, rodapé, widgets, scripts e decoração', () => {
    for (const noise of ['Menu', 'Rodapé', 'Faixa promocional', 'Agendar', 'decoração', 'payload', 'enfeite']) {
      expect(md).not.toContain(noise);
    }
  });

  test('termina com o JSON-LD num bloco de código', () => {
    expect(md.trimEnd().endsWith('```')).toBe(true);
    expect(md).toContain('```json\n{\n  "@type": "Organization"');
  });

  test('sem metadados nem JSON-LD, sai só o corpo', () => {
    const plain = htmlToMarkdown('<html><body><p>Oi</p></body></html>', 'https://x.test/');
    expect(plain).toBe('Oi\n');
  });
});

describe('estimateTokens', () => {
  test('arredonda para cima a razão de 4 caracteres por token', () => {
    expect(estimateTokens('abcde')).toBe(2);
    expect(estimateTokens('')).toBe(0);
  });
});
