import { useEffect, useState } from 'react';

export type BrandTickerVariant = 'explore' | 'buy' | 'none';

interface HeaderBrandTickerProps {
  onClick: () => void;
  variant?: BrandTickerVariant;
}

interface TickerItem {
  desktop: string;
  mobile: string;
  desktopLead?: string;
  desktopAccent?: string;
  mobileLead?: string;
  mobileAccent?: string;
  visibleMs: number;
  emphasize: boolean;
}

const EXPLORE_SEQUENCE: TickerItem[] = [
  {
    desktop: 'O condomínio é bom?',
    mobile: 'O condomínio é bom?',
    visibleMs: 2400,
    emphasize: true,
  },
  {
    desktop: 'O bairro é tranquilo?',
    mobile: 'O bairro é tranquilo?',
    visibleMs: 2400,
    emphasize: true,
  },
  {
    desktop: 'O valor compensa?',
    mobile: 'O valor compensa?',
    visibleMs: 2400,
    emphasize: true,
  },
  {
    desktop: 'Vou te contar os detalhes que fazem a diferença!',
    mobile: 'Os detalhes que importam antes de alugar!',
    visibleMs: 5600,
    emphasize: false,
  },
];

const BUY_SEQUENCE: TickerItem[] = [
  {
    desktop: 'Invista no seu futuro!',
    mobile: 'Invista no seu futuro!',
    visibleMs: 2400,
    emphasize: true,
  },
  {
    desktop: 'Saia de vez do aluguel!',
    mobile: 'Saia de vez do aluguel!',
    visibleMs: 2400,
    emphasize: true,
  },
  {
    desktop: 'Um lar seu, para ver a família crescer!',
    mobile: 'Um lar seu, pra família crescer!',
    desktopLead: 'Um lar seu, ',
    desktopAccent: 'para ver a família crescer!',
    mobileLead: 'Um lar seu, ',
    mobileAccent: 'pra família crescer!',
    visibleMs: 6000,
    emphasize: false,
  },
];

const FADE_GAP_MS = 450;

/**
 * Keeps the "Vizin" brand wordmark permanently fixed and cycles tab-specific
 * attention-grabbing phrases followed by a longer closing phrase beside it.
 */
export function HeaderBrandTicker({
  onClick,
  variant = 'explore',
}: HeaderBrandTickerProps) {
  const sequence =
    variant === 'buy'
      ? BUY_SEQUENCE
      : variant === 'explore'
        ? EXPLORE_SEQUENCE
        : null;

  const [step, setStep] = useState<{ index: number; visible: boolean }>({
    index: 0,
    visible: true,
  });

  useEffect(() => {
    setStep({ index: 0, visible: true });
  }, [variant]);

  useEffect(() => {
    if (!sequence) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setStep({ index: sequence.length - 1, visible: true });
      return;
    }

    const safeIndex = step.index < sequence.length ? step.index : 0;
    const currentItem = sequence[safeIndex];
    const delay = step.visible ? currentItem.visibleMs : FADE_GAP_MS;

    const timer = window.setTimeout(() => {
      setStep((prev) => {
        const idx = prev.index < sequence.length ? prev.index : 0;
        return prev.visible
          ? { index: idx, visible: false }
          : { index: (idx + 1) % sequence.length, visible: true };
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [step, sequence]);

  const current =
    sequence && sequence.length > 0
      ? sequence[step.index < sequence.length ? step.index : 0]
      : null;

  return (
    <div className="flex flex-1 min-w-0 items-center gap-2.5 sm:gap-3">
      <button
        type="button"
        onClick={onClick}
        className="font-display text-xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-md active:scale-[0.97] transition-transform cursor-pointer"
      >
        Vizin
      </button>

      {current && (
        <>
          <span
            aria-hidden="true"
            className={`h-4 w-px bg-line-strong/80 shrink-0 transition-opacity duration-500 ${
              step.visible ? 'opacity-100' : 'opacity-25'
            }`}
          />

          <p
            aria-live="off"
            className={`min-w-0 font-display text-[12.5px] sm:text-[14px] leading-[1.2] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              current.emphasize
                ? 'font-bold tracking-[-0.01em] text-accent'
                : 'font-semibold tracking-[-0.01em] text-ink'
            } ${
              step.visible
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-1'
            }`}
          >
            <span className={current.mobile.length <= 36 ? 'sm:hidden whitespace-nowrap' : 'sm:hidden'}>
              {current.mobileAccent ? (
                <>
                  <span>{current.mobileLead}</span>
                  <strong className="font-extrabold text-accent">
                    {current.mobileAccent}
                  </strong>
                </>
              ) : (
                current.mobile
              )}
            </span>
            <span className={current.desktop.length <= 44 ? 'hidden sm:inline whitespace-nowrap' : 'hidden sm:inline'}>
              {current.desktopAccent ? (
                <>
                  <span>{current.desktopLead}</span>
                  <strong className="font-extrabold text-accent">
                    {current.desktopAccent}
                  </strong>
                </>
              ) : (
                current.desktop
              )}
            </span>
          </p>
        </>
      )}
    </div>
  );
}
