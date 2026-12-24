import { Award, MessageCircle, ShieldCheck, Sparkles, Star, X } from 'lucide-react';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface ComingSoonPublishModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ComingSoonPublishModal({
  isOpen,
  onClose,
}: ComingSoonPublishModalProps) {
  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 200);
  if (!shouldRender) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="coming-soon-publish-title"
    >
      <div
        className={`w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-line bg-surface shadow-2xl overflow-hidden ${
          isClosing ? 'sheet-exit' : 'sheet-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        <div className="relative bg-accent px-6 py-7 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/15 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide text-white/95">
            <Sparkles className="h-3.5 w-3.5 text-[#fbbf24]" aria-hidden="true" />
            <span>Em breve no Vizin</span>
          </div>

          <h2
            id="coming-soon-publish-title"
            className="mt-3 font-display text-2xl font-bold leading-tight text-balance"
          >
            Destaque seus imóveis onde moradores realmente confiam
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/85">
            Em breve abriremos a publicação direta para imobiliárias e proprietários da região.
          </p>
        </div>

        <div className="px-6 py-6 space-y-5">
          <ul className="space-y-4">
            <li className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Dispute os rankings Top 10
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  Seus imóveis podem aparecer no Top 10 de preços ou de avaliações em Aluguel e Venda.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fef3c7] text-star">
                <Star className="h-4 w-4 fill-star-fill text-star-fill" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Reputação que vende e aluga mais rápido
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  Avaliações reais de quem já morou ou visitou aumentam a confiança e o interesse no anúncio.
                </p>
              </div>
            </li>

            <li className="flex items-start gap-3.5">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Contato direto com sua equipe
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">
                  Telefone, WhatsApp e link original do anúncio ficam sempre em destaque para gerar visitas qualificadas.
                </p>
              </div>
            </li>
          </ul>

          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas/70 px-4 py-3 text-xs text-ink-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>
              Publicação temporariamente fechada enquanto preparamos o painel de parceiros.
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex w-full min-h-[48px] items-center justify-center rounded-xl bg-ink hover:bg-ink/90 text-sm font-semibold text-white transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
