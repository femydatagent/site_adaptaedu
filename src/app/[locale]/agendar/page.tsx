import type { Metadata } from 'next';
import Link from 'next/link';
import BookingPage from '@/components/scheduler/booking-page';
import { requirePortuguese } from '@/lib/pt-only';
import { SITE_URL } from '@/lib/facts';

/**
 * Agendamento com endereço próprio (`/agendar`): o mesmo agendador do botão
 * "Agendar demonstração", para links que chegam de fora da home — a
 * calculadora do app, e-mails, WhatsApp.
 */
export const metadata: Metadata = {
  title: 'Agende uma reunião',
  description:
    'Demonstração gratuita de 30 minutos, por videochamada, com o time do Adapta EDU: confira a estimativa de adaptações da sua escola e monte o plano certo.',
  alternates: { canonical: `${SITE_URL}/agendar` },
  robots: { index: true, follow: true },
};

type PtOnlyProps = { params: Promise<{ locale: string }> };

export default async function AgendarPage({ params }: PtOnlyProps) {
  await requirePortuguese(params);
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-white/80 backdrop-blur-lg sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-bold text-lg">
            <img src="/logo-mark.svg" alt="" aria-hidden="true" width={32} height={32} className="w-8 h-8" />
            <span>Adapta<span className="text-orange-500">EDU</span></span>
          </Link>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
            ← Voltar ao site
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <h1 className="text-3xl md:text-4xl font-bold mb-3">Agende uma reunião com a nossa equipe</h1>
        <p className="text-lg text-muted-foreground max-w-2xl mb-8">
          Demonstração gratuita de 30 minutos, por videochamada. Se você chegou da calculadora, traga o
          resultado: montamos o plano certo para a sua escola.
        </p>

        <div className="overflow-hidden rounded-2xl border border-border bg-[#fffbf5] shadow-sm">
          <BookingPage />
        </div>
      </main>

      <footer className="border-t border-border mt-8 py-8 text-center text-sm text-muted-foreground">
        <p>© 2026 AdaptaEDU. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}
