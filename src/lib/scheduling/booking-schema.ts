import { z } from 'zod';

/**
 * Validação do formulário de agendamento, usada no cliente e no servidor.
 * As mensagens são só para a API; a tela traduz pelo nome do campo.
 */
export const bookingSchema = z.object({
  slotStart: z.iso.datetime({ message: 'Escolha um horário.' }),
  /** Idioma da página onde a pessoa agendou: a equipe responde nele. */
  locale: z.enum(['pt', 'en', 'es']).optional().default('pt'),
  name: z.string().trim().min(2, 'Informe seu nome.').max(120),
  email: z.email('E-mail inválido.').trim().max(160),
  whatsapp: z
    .string()
    .trim()
    .refine((v) => {
      const digits = v.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'WhatsApp com DDD, ex.: (11) 98765-4321.'),
  schoolName: z.string().trim().min(2, 'Informe a escola ou rede.').max(160),
  notes: z.string().trim().max(1000).optional().default(''),
  /** Campo-isca invisível: robôs preenchem, pessoas não. */
  website: z.string().optional().default(''),
});

export type BookingInput = z.input<typeof bookingSchema>;
