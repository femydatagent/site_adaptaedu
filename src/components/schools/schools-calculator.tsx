import { useTranslations } from 'next-intl';
import FadeIn from '../fade-in';
import { highlightTag } from '../i18n/rich';
import CalculatorFrame from './calculator-frame';

/** Previsão de créditos para o coordenador dimensionar a compra (/escolas#calculadora). */
export default function SchoolsCalculator() {
  const t = useTranslations('schoolsPage.calculator');

  return (
    <section
      id="calculadora"
      aria-labelledby="calculadora-titulo"
      className="py-20 bg-gradient-to-b from-teal-50/50 to-white scroll-mt-24"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeIn>
          <div className="text-center mb-10">
            <h2 id="calculadora-titulo" className="text-3xl sm:text-4xl font-bold text-slate-900 mb-4">
              {t.rich('title', { hl: highlightTag('text-teal-600') })}
            </h2>
            <p className="text-lg text-slate-600">{t('subtitle')}</p>
            <p className="mt-3 text-sm font-medium text-teal-700">{t('rule')}</p>
            {t.has('languageNote') && <p className="mt-2 text-sm text-slate-600">{t('languageNote')}</p>}
          </div>
        </FadeIn>
        <div className="overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-lg shadow-teal-100/50">
          <CalculatorFrame title={t('frameTitle')} />
        </div>
      </div>
    </section>
  );
}
