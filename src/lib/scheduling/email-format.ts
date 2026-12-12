import type { NewBooking } from './booking-store';

/** Formatação compartilhada pelos e-mails de agendamento. Funções puras. */

export type BookingLocale = NewBooking['locale'];

const INTL_LOCALES: Record<BookingLocale, string> = { pt: 'pt-BR', en: 'en-US', es: 'es' };

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Data e hora por extenso no fuso de Brasília, no idioma de quem lê. */
export function formatBrasilia(iso: string, locale: BookingLocale = 'pt'): string {
  return new Intl.DateTimeFormat(INTL_LOCALES[locale], {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(iso));
}
