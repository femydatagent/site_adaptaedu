import { describe, expect, test } from 'bun:test';
import { prefersMarkdown } from './accept';

describe('prefersMarkdown', () => {
  test('aceita text/markdown sozinho', () => {
    expect(prefersMarkdown('text/markdown')).toBe(true);
  });

  test('aceita markdown com curinga, como os agentes costumam mandar', () => {
    expect(prefersMarkdown('text/markdown, */*;q=0.1')).toBe(true);
    expect(prefersMarkdown('text/markdown;charset=utf-8, text/html;q=0.9')).toBe(true);
  });

  test('empate entre markdown e html fica com markdown', () => {
    expect(prefersMarkdown('text/html, text/markdown')).toBe(true);
  });

  test('mantém html para navegadores', () => {
    expect(
      prefersMarkdown('text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8'),
    ).toBe(false);
  });

  test('mantém html quando o cliente prefere html', () => {
    expect(prefersMarkdown('text/html, text/markdown;q=0.5')).toBe(false);
  });

  test('q=0 recusa markdown', () => {
    expect(prefersMarkdown('text/markdown;q=0')).toBe(false);
  });

  test('curingas sozinhos não pedem markdown', () => {
    expect(prefersMarkdown('*/*')).toBe(false);
    expect(prefersMarkdown('text/*')).toBe(false);
  });

  test('cabeçalho ausente, vazio ou malformado fica no html', () => {
    expect(prefersMarkdown(null)).toBe(false);
    expect(prefersMarkdown('')).toBe(false);
    expect(prefersMarkdown('text/markdown;q=abc')).toBe(false);
  });

  test('ignora maiúsculas e espaços', () => {
    expect(prefersMarkdown('  Text/Markdown ; Q=0.8 ')).toBe(true);
  });
});
