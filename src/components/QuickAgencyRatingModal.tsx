import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Check, Star } from 'lucide-react';
import { RatingAggregate } from '../types/rental';
import { formatRating } from '../utils/storage';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface QuickAgencyRatingModalProps {
  isOpen: boolean;
  promptId: number;
  agencyName: string;
  initialStep: 'ask' | 'rate';
  aggregate: RatingAggregate;
  onRate: (stars: number) => void;
  onDismiss: () => void;
}

const STAR_LABELS: Record<number, string> = {
  1: 'Péssimo',
  2: 'Ruim',
  3: 'Regular',
  4: 'Bom',
  5: 'Excelente',
};

export function QuickAgencyRatingModal({
  isOpen,
  promptId,
  agencyName,
  initialStep,
  aggregate,
  onRate,
  onDismiss,
}: QuickAgencyRatingModalProps) {
  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 140);
  const [step, setStep] = useState<'ask' | 'rate' | 'done'>(initialStep);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [chosenStar, setChosenStar] = useState<number>(aggregate.userRating ?? 0);
  const wasOpenRef = useRef(false);
  const prevAgencyRef = useRef(agencyName);
  const prevPromptIdRef = useRef(promptId);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    const agencyChanged = isOpen && prevAgencyRef.current !== agencyName;
    const promptChanged = isOpen && prevPromptIdRef.current !== promptId;
    if (justOpened || agencyChanged || promptChanged) {
      setStep(initialStep);
      setHoveredStar(0);
      setChosenStar(aggregate.userRating ?? 0);
    }
    wasOpenRef.current = isOpen;
    prevAgencyRef.current = agencyName;
    prevPromptIdRef.current = promptId;
  }, [isOpen, promptId, agencyName, initialStep, aggregate.userRating]);

  useEffect(() => {
    if (step !== 'done' || !isOpen) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, 1350);
    return () => window.clearTimeout(timer);
  }, [step, isOpen, onDismiss]);

  if (!shouldRender || typeof document === 'undefined') return null;

  const activeStar = hoveredStar || chosenStar;

  const handleSelectStar = (value: number) => {
    setChosenStar(value);
    onRate(value);
    setStep('done');
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="quick-agency-rating-title"
    >
      <div
        className={`relative w-full max-w-sm rounded-2xl border border-line bg-surface shadow-[0_22px_54px_rgba(31,37,34,0.28)] px-6 py-6 text-center ${
          isClosing ? 'sheet-exit' : 'sheet-enter'
        }`}
      >

        {step === 'ask' && (
          <div className="space-y-5 fade-enter">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </div>

            <div className="space-y-1.5 px-2">
              <h2
                id="quick-agency-rating-title"
                className="font-display text-lg font-bold text-ink leading-snug text-balance"
              >
                Já conhece a {agencyName}?
              </h2>
              <p className="text-xs text-ink-muted">
                Sua opinião rápida ajuda outras pessoas a escolher melhor.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onDismiss}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-line-strong bg-canvas/70 hover:bg-canvas px-4 text-sm font-semibold text-ink transition-all duration-100 active:scale-[0.97] cursor-pointer"
              >
                Não
              </button>
              <button
                type="button"
                onClick={() => setStep('rate')}
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-accent hover:bg-accent-hover px-4 text-sm font-semibold text-white shadow-sm transition-all duration-100 active:scale-[0.97] cursor-pointer"
              >
                Sim
              </button>
            </div>
          </div>
        )}

        {step === 'rate' && (
          <div className="space-y-5 fade-enter">
            <div className="space-y-1 px-4">
              <p className="text-xs font-medium text-ink-subtle truncate">
                {agencyName}
              </p>
              <h2
                id="quick-agency-rating-title"
                className="font-display text-lg font-bold text-ink leading-snug text-balance"
              >
                Quantas estrelas você diria que eles merecem?
              </h2>
            </div>

            <div className="space-y-2.5">
              <div
                className="flex items-center justify-center gap-1.5"
                role="group"
                aria-label={`Dar nota de 1 a 5 estrelas para ${agencyName}`}
                onMouseLeave={() => setHoveredStar(0)}
              >
                {[1, 2, 3, 4, 5].map((value) => {
                  const filled = value <= activeStar;
                  return (
                    <button
                      key={value}
                      type="button"
                      onMouseEnter={() => setHoveredStar(value)}
                      onFocus={() => setHoveredStar(value)}
                      onBlur={() => setHoveredStar(0)}
                      onClick={() => handleSelectStar(value)}
                      aria-label={`${value} ${value === 1 ? 'estrela' : 'estrelas'} - ${STAR_LABELS[value]}`}
                      className="flex h-12 w-12 items-center justify-center rounded-xl bg-canvas/60 hover:bg-canvas border border-line hover:border-star-fill/50 transition-all duration-100 active:scale-90 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <Star
                        className={`h-7 w-7 transition-colors ${
                          filled
                            ? 'fill-star-fill text-star-fill'
                            : 'text-ink-subtle/50'
                        }`}
                        strokeWidth={1.7}
                      />
                    </button>
                  );
                })}
              </div>

              <p className="min-h-[18px] text-xs font-semibold text-accent">
                {activeStar > 0 ? STAR_LABELS[activeStar] : 'Toque em uma estrela'}
              </p>
            </div>
          </div>
        )}

        {step === 'done' && (
          <div className="space-y-3.5 py-2 fade-enter">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-accent text-white">
              <Check className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2
                id="quick-agency-rating-title"
                className="font-display text-base font-bold text-ink"
              >
                Obrigado pela avaliação!
              </h2>
              <p className="text-xs text-ink-muted tabular-nums">
                Você deu <strong className="text-ink">{chosenStar}</strong>{' '}
                {chosenStar === 1 ? 'estrela' : 'estrelas'} para {agencyName}.
              </p>
              {aggregate.count > 0 && (
                <p className="inline-flex items-center justify-center gap-1 pt-1 text-xs font-semibold text-ink tabular-nums">
                  <Star
                    className="h-3.5 w-3.5 fill-star-fill text-star-fill"
                    aria-hidden="true"
                  />
                  <span>{formatRating(aggregate.average)}</span>
                  <span className="font-normal text-ink-subtle">
                    · {aggregate.count}{' '}
                    {aggregate.count === 1 ? 'avaliação' : 'avaliações'}
                  </span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
