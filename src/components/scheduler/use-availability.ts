'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DayAvailability } from '@/lib/scheduling/slots';

export type AvailabilityErrorCode = 'not_configured' | 'timeout' | 'loadFailed';

export type AvailabilityState =
  | { status: 'loading' }
  | { status: 'error'; code: AvailabilityErrorCode }
  | { status: 'ready'; days: DayAvailability[] };

const REQUEST_TIMEOUT_MS = 10000;

/** Busca os horários livres. `reload` busca de novo (após erro ou conflito). */
export function useAvailability(): AvailabilityState & { reload: () => void } {
  const [state, setState] = useState<AvailabilityState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);

    fetch('/api/agendamento/horarios', { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          setState({ status: 'error', code: body.code === 'not_configured' ? 'not_configured' : 'loadFailed' });
          return;
        }
        setState({ status: 'ready', days: body.days ?? [] });
      })
      .catch(() => {
        // Abortado pela limpeza do efeito (fechou o modal ou recarregou): nada a mostrar.
        if (controller.signal.aborted && !timedOut) return;
        setState({ status: 'error', code: timedOut ? 'timeout' : 'loadFailed' });
      })
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);
  return { ...state, reload };
}
