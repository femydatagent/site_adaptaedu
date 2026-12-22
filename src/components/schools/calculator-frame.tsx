'use client';

import { useEffect, useRef, useState } from 'react';
import { CALCULATOR_EMBED_URL } from '@/lib/facts';

const EMBED_ORIGIN = new URL(CALCULATOR_EMBED_URL).origin;
/** Espaço reservado até a calculadora informar a altura do conteúdo. */
const INITIAL_HEIGHT = 640;

/**
 * Calculadora do app num iframe. Ela avisa a própria altura por postMessage
 * (só um número), e o quadro acompanha o conteúdo, sem rolagem interna.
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
      allow="clipboard-write"
      loading="lazy"
      style={{ height }}
      className="block w-full border-0"
    />
  );
}
