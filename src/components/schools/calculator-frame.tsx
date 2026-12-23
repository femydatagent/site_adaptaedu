'use client';

import { useEffect, useRef, useState } from 'react';
import { CALCULATOR_EMBED_URL } from '@/lib/facts';

const EMBED_ORIGIN = new URL(CALCULATOR_EMBED_URL).origin;
/** Espaço reservado até a calculadora informar a altura do conteúdo. */
const INITIAL_HEIGHT = 640;

/**
 * Calculadora do app num iframe. Ela avisa a própria altura por postMessage
 * (só um número), e o quadro acompanha o conteúdo, sem rolagem interna.
 *
 * O `allow` libera o que os botões do resultado usam: a área de transferência
 * para o "Copiar resumo" e o "Copiar link do relatório" (`clipboard-write`) e
 * a folha de compartilhamento do celular para o "Outros apps…" (`web-share`).
 * Os recursos vão separados por ponto e vírgula: com espaço, o segundo nome é
 * lido como a lista de origens do primeiro e bloqueia os dois.
 */
export default function CalculatorFrame({ title }: { title: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== EMBED_ORIGIN || event.source !== frame.contentWindow) return;
      if (typeof event.data !== 'number' || !Number.isFinite(event.data) || event.data <= 0) return;
      setHeight(event.data);
    };
    window.addEventListener('message', onMessage);
    // A calculadora só avisa quando a altura muda: com o `src` já no HTML, o
    // primeiro aviso poderia chegar antes deste ouvinte e se perder.
    frame.src = CALCULATOR_EMBED_URL;
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <iframe
      ref={frameRef}
      title={title}
      allow="clipboard-write; web-share"
      loading="lazy"
      style={{ height }}
      className="block w-full border-0"
    />
  );
}
