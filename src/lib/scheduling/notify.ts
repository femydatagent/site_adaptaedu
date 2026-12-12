import { buildIcs, type CalendarEvent } from './calendar-links';
import type { NewBooking } from './booking-store';

/**
 * Avisa a equipe por e-mail (Resend) quando alguém agenda.
 *
 * Segue o envio que já funciona no app (adaptaai, src/lib/email.ts): mesmo
 * remetente verificado e versão texto junto do HTML.
 *
 * Fica inativo até existirem RESEND_API_KEY e BOOKING_NOTIFY_EMAIL. Uma falha
 * aqui não desfaz a reserva: ela já está gravada; só registramos o erro.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const TIMEOUT_MS = 8000;
const RETRIES = 2;

const LOCALE_NAMES: Record<NewBooking['locale'], string> = {
  pt: 'Português',
  en: 'Inglês — responder em inglês',
  es: 'Espanhol — responder em espanhol',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBrasilia(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(new Date(iso));
}

const DEFAULT_FROM = 'Adapta EDU <nao-responda@adaptaedu.com>';
const FOOTER = 'O convite (.ics) está em anexo. Envie o link da videochamada para o e-mail acima.';

function bookingRows(booking: NewBooking): Array<[string, string]> {
  return [
    ['Quando', `${formatBrasilia(booking.slotStart)} (horário de Brasília)`],
    ['Nome', booking.name],
    ['E-mail', booking.email],
    ['WhatsApp', booking.whatsapp],
    ['Escola', booking.schoolName],
    ['Idioma do site', LOCALE_NAMES[booking.locale]],
    ['Observações', booking.notes || '—'],
  ];
}

function buildHtml(booking: NewBooking): string {
  const body = bookingRows(booking)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#78716c">${k}</td><td>${escapeHtml(v)}</td></tr>`)
    .join('');
  return `<h2 style="font-family:sans-serif">Nova demonstração agendada</h2><table style="font-family:sans-serif;font-size:14px">${body}</table><p style="font-family:sans-serif;font-size:13px;color:#78716c">${FOOTER}</p>`;
}

/** E-mail só-HTML é sinal de spam barato de evitar: sempre vai a versão texto junto. */
export function buildText(booking: NewBooking): string {
  const lines = bookingRows(booking).map(([k, v]) => `${k}: ${v}`);
  return ['Nova demonstração agendada', '', ...lines, '', FOOTER].join('\n');
}

/**
 * Remetente. Mesmo endereço que o app (adaptaai) usa e que tem SPF/DKIM
 * alinhados em adaptaedu.com. Aceita EMAIL_FROM para quem copiou as variáveis
 * do app. Nunca cair em onboarding@resend.dev: o remetente de teste do Resend
 * só entrega ao dono da conta e costuma ir para o spam.
 */
export function resolveFrom(env: Record<string, string | undefined> = process.env): string {
  return env.BOOKING_FROM_EMAIL?.trim() || env.EMAIL_FROM?.trim() || DEFAULT_FROM;
}

/** Lê a mensagem de erro ou o id que o Resend devolve, sem dados pessoais. */
async function readResendBody(res: Response): Promise<{ id?: string; message?: string }> {
  try {
    const body = (await res.json()) as { id?: unknown; message?: unknown };
    return {
      id: typeof body.id === 'string' ? body.id : undefined,
      message: typeof body.message === 'string' ? body.message : undefined,
    };
  } catch {
    return {};
  }
}

async function postWithRetry(payload: unknown, apiKey: string): Promise<string | undefined> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    let status: number | null = null;
    try {
      const res = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = await readResendBody(res);
      if (res.ok) return body.id;
      status = res.status;
      lastError = new Error(`Resend respondeu ${res.status}: ${body.message ?? 'sem mensagem'}`);
    } catch (error) {
      lastError = error;
    }
    // 4xx (exceto 429) não melhora tentando de novo.
    if (status !== null && status < 500 && status !== 429) break;
    if (attempt < RETRIES) await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
  }
  throw lastError;
}

export async function notifyNewBooking(booking: NewBooking, event: CalendarEvent): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.BOOKING_NOTIFY_EMAIL;
  if (!apiKey || !to) return false;

  const ics = buildIcs(event);
  try {
    const emailId = await postWithRetry(
      {
        from: resolveFrom(),
        to: to.split(',').map((s) => s.trim()).filter(Boolean),
        reply_to: booking.email,
        subject: `Demo agendada: ${booking.schoolName} — ${formatBrasilia(booking.slotStart)}`,
        html: buildHtml(booking),
        text: buildText(booking),
        attachments: [{ filename: 'demonstracao-adaptaedu.ics', content: Buffer.from(ics).toString('base64') }],
      },
      apiKey,
    );
    console.info(`Aviso de agendamento aceito pelo Resend (id ${emailId ?? 'desconhecido'})`);
    return true;
  } catch (error) {
    console.error('Aviso de agendamento não enviado:', error instanceof Error ? error.message : 'erro desconhecido');
    return false;
  }
}
