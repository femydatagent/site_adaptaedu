import { buildIcs, type CalendarEvent } from './calendar-links';
import type { NewBooking } from './booking-store';
import { buildConfirmationEmail } from './confirmation-email';
import { escapeHtml, formatBrasilia } from './email-format';

/**
 * E-mails (Resend) de cada reserva: o aviso para a equipe e a confirmação
 * para quem agendou.
 *
 * Segue o envio que já funciona no app (adaptaai, src/lib/email.ts): mesmo
 * remetente verificado e versão texto junto do HTML.
 *
 * Sem RESEND_API_KEY nada sai; o aviso à equipe também exige
 * BOOKING_NOTIFY_EMAIL. Uma falha aqui não desfaz a reserva: ela já está
 * gravada; só registramos o erro.
 */

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const TIMEOUT_MS = 8000;
const RETRIES = 2;

const LOCALE_NAMES: Record<NewBooking['locale'], string> = {
  pt: 'Português',
  en: 'Inglês — responder em inglês',
  es: 'Espanhol — responder em espanhol',
};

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

async function postWithRetry(payload: unknown, apiKey: string, idempotencyKey: string): Promise<string | undefined> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
    let status: number | null = null;
    try {
      const res = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          // Uma nova tentativa depois de um timeout não pode virar e-mail duplicado.
          'Idempotency-Key': idempotencyKey,
        },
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

function splitAddresses(list: string | undefined): string[] {
  return (list ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

/**
 * Para onde vai a resposta de quem agendou: BOOKING_REPLY_TO ou, sem ela, o
 * primeiro e-mail da equipe. Nunca o nao-responda, que ninguém lê.
 */
export function resolveGuestReplyTo(env: Record<string, string | undefined> = process.env): string | undefined {
  return env.BOOKING_REPLY_TO?.trim() || env.EMAIL_REPLY_TO?.trim() || splitAddresses(env.BOOKING_NOTIFY_EMAIL)[0];
}

function icsAttachment(event: CalendarEvent, filename: string) {
  return { filename, content: Buffer.from(buildIcs(event)).toString('base64') };
}

async function send(label: string, payload: Record<string, unknown>, apiKey: string, key: string): Promise<boolean> {
  try {
    const emailId = await postWithRetry({ from: resolveFrom(), ...payload }, apiKey, key);
    console.info(`Resend aceitou: ${label} (id ${emailId ?? 'desconhecido'})`);
    return true;
  } catch (error) {
    console.error(`Falha no envio: ${label}:`, error instanceof Error ? error.message : 'erro desconhecido');
    return false;
  }
}

/** Aviso para a equipe, em português, com os dados de contato de quem agendou. */
export async function notifyNewBooking(booking: NewBooking, event: CalendarEvent): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = splitAddresses(process.env.BOOKING_NOTIFY_EMAIL);
  if (!apiKey || to.length === 0) return false;

  return send(
    'Aviso de agendamento',
    {
      to,
      reply_to: booking.email,
      subject: `Demo agendada: ${booking.schoolName} — ${formatBrasilia(booking.slotStart)}`,
      html: buildHtml(booking),
      text: buildText(booking),
      attachments: [icsAttachment(event, 'demonstracao-adaptaedu.ics')],
    },
    apiKey,
    `booking-team-${event.uid}`,
  );
}

/** Confirmação para quem agendou, no idioma em que usou o site. */
export async function sendBookingConfirmation(booking: NewBooking, event: CalendarEvent): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;

  const email = buildConfirmationEmail(booking, event);
  const replyTo = resolveGuestReplyTo();
  return send(
    'Confirmação de agendamento',
    {
      to: [booking.email],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: email.subject,
      html: email.html,
      text: email.text,
      attachments: [icsAttachment(event, email.icsFilename)],
    },
    apiKey,
    `booking-guest-${event.uid}`,
  );
}
