'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { bookingSchema, type BookingInput } from '@/lib/scheduling/booking-schema';
import type { Locale } from '@/i18n/routing';

export type BookingResult = { id: string; slotStart: string; slotEnd: string };

type Props = {
  slotStart: string;
  onBack: () => void;
  onBooked: (result: BookingResult, schoolName: string) => void;
  /** O horário foi tomado por outra pessoa: volta para a escolha e recarrega. */
  onSlotTaken: (code: SlotTakenCode) => void;
};

export type SlotTakenCode = 'slot_taken' | 'slot_unavailable';

type Field = 'name' | 'email' | 'whatsapp' | 'schoolName' | 'notes';
type FieldErrors = Partial<Record<Field, true>>;
type ErrorCode = 'validation' | 'rate_limited' | 'not_configured' | 'network' | 'generic';

const FIELDS: Array<{ name: Exclude<Field, 'notes'>; type: string; autoComplete: string }> = [
  { name: 'name', type: 'text', autoComplete: 'name' },
  { name: 'email', type: 'email', autoComplete: 'email' },
  { name: 'whatsapp', type: 'tel', autoComplete: 'tel' },
  { name: 'schoolName', type: 'text', autoComplete: 'organization' },
];

const KNOWN_FORM_ERRORS: readonly string[] = ['validation', 'rate_limited', 'not_configured'];
const FIELD_NAMES: readonly string[] = ['name', 'email', 'whatsapp', 'schoolName', 'notes'];

function readForm(form: HTMLFormElement, slotStart: string, locale: Locale): BookingInput {
  const data = new FormData(form);
  const value = (key: string) => String(data.get(key) ?? '');
  return {
    slotStart,
    locale,
    name: value('name'),
    email: value('email'),
    whatsapp: value('whatsapp'),
    schoolName: value('schoolName'),
    notes: value('notes'),
    website: value('website'),
  };
}

/** Só importa QUAIS campos falharam: o texto vem da tradução do campo. */
function toFieldErrors(fields: Iterable<string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const field of fields) {
    if (FIELD_NAMES.includes(field)) errors[field as Field] = true;
  }
  return errors;
}

export function BookingForm({ slotStart, onBack, onBooked, onSlotTaken }: Props) {
  const t = useTranslations('scheduler');
  const locale = useLocale() as Locale;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<ErrorCode | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = readForm(event.currentTarget, slotStart, locale);

    const parsed = bookingSchema.safeParse(input);
    if (!parsed.success) {
      setErrors(toFieldErrors(parsed.error.issues.map((issue) => String(issue.path[0]))));
      setFormError(null);
      return;
    }

    setErrors({});
    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/agendamento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(15000),
      });
      const body = await res.json().catch(() => ({}));

      if (res.ok) {
        onBooked(body as BookingResult, parsed.data.schoolName);
        return;
      }
      if (body.code === 'slot_taken' || body.code === 'slot_unavailable') {
        onSlotTaken(body.code);
        return;
      }
      if (body.fieldErrors) setErrors(toFieldErrors(Object.keys(body.fieldErrors)));
      setFormError(KNOWN_FORM_ERRORS.includes(body.code) ? (body.code as ErrorCode) : 'generic');
    } catch {
      setFormError('network');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4" aria-busy={isSubmitting}>
      {FIELDS.map((field) => {
        const hasError = Boolean(errors[field.name]);
        const errorId = `booking-${field.name}-error`;
        const placeholder = t(`fields.${field.name}.placeholder`);
        return (
          <div key={field.name} className="flex flex-col gap-1.5">
            <Label htmlFor={`booking-${field.name}`} className="text-stone-800">
              {t(`fields.${field.name}.label`)}
            </Label>
            <Input
              id={`booking-${field.name}`}
              name={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              placeholder={placeholder || undefined}
              aria-invalid={hasError}
              aria-describedby={hasError ? errorId : undefined}
              className="h-11 bg-white"
              required
            />
            {hasError && (
              <p id={errorId} className="text-sm text-red-700">
                {t(`fields.${field.name}.error`)}
              </p>
            )}
          </div>
        );
      })}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="booking-notes" className="text-stone-800">
          {t('fields.notes.label')} <span className="font-normal text-stone-500">{t('optional')}</span>
        </Label>
        <Textarea
          id="booking-notes"
          name="notes"
          rows={3}
          maxLength={1000}
          placeholder={t('fields.notes.placeholder')}
          aria-invalid={Boolean(errors.notes)}
          className="bg-white"
        />
        {errors.notes && <p className="text-sm text-red-700">{t('fields.notes.error')}</p>}
      </div>

      {/* Campo-isca para robôs: fora da tela e fora da ordem de foco. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="booking-website">Website</label>
        <input id="booking-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {formError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {t(`errors.${formError}`)}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 h-11 text-sm font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60 disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 h-11 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-amber-400/60 disabled:opacity-70"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? t('submitting') : t('submit')}
        </button>
      </div>
    </form>
  );
}
