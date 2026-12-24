interface SplashScreenProps {
  isVisible: boolean;
  onSkip?: () => void;
}

export function SplashScreen({ isVisible, onSkip }: SplashScreenProps) {
  return (
    <div
      aria-hidden={!isVisible}
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center bg-canvas px-8 text-center transition-opacity duration-700 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="w-full max-w-2xl space-y-5">
        <div className="splash-breath">
          <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-accent">
            Vizin
          </span>
        </div>

        {/* Animated neighborhood illustration */}
        <div className="splash-float mx-auto flex justify-center">
          <svg
            viewBox="0 0 260 128"
            className="h-28 w-56 sm:h-32 sm:w-64 overflow-visible"
            role="img"
            aria-label="Ilustração animada de imóveis iluminando as janelas e estrelas de avaliação"
          >
            {/* Soft sun halo */}
            <circle cx="204" cy="34" r="18" fill="#e8a83c" opacity="0.22" />
            <circle cx="204" cy="34" r="11" fill="#d9820b" opacity="0.5" />

            {/* Drifting clouds */}
            <g className="splash-cloud-slow" fill="#f1efe9">
              <rect x="26" y="20" width="38" height="10" rx="5" />
              <rect x="34" y="14" width="22" height="10" rx="5" />
            </g>
            <g className="splash-cloud-alt" fill="#f1efe9">
              <rect x="164" y="42" width="34" height="9" rx="4.5" />
              <rect x="172" y="37" width="18" height="8" rx="4" />
            </g>

            {/* Left tall apartment building */}
            <rect x="44" y="44" width="38" height="62" rx="4" fill="#d9e5df" stroke="#0f5c4d" strokeWidth="1.5" />
            <rect x="52" y="54" width="8" height="9" rx="1.5" className="splash-window" />
            <rect x="66" y="54" width="8" height="9" rx="1.5" className="splash-window splash-window-d2" />
            <rect x="52" y="69" width="8" height="9" rx="1.5" className="splash-window splash-window-d3" />
            <rect x="66" y="69" width="8" height="9" rx="1.5" className="splash-window splash-window-d1" />
            <rect x="52" y="84" width="8" height="9" rx="1.5" className="splash-window splash-window-d4" />
            <rect x="66" y="84" width="8" height="9" rx="1.5" className="splash-window splash-window-d5" />

            {/* Right mid building */}
            <rect x="178" y="56" width="38" height="50" rx="4" fill="#d9e5df" stroke="#0f5c4d" strokeWidth="1.5" />
            <rect x="186" y="65" width="8" height="8" rx="1.5" className="splash-window splash-window-d4" />
            <rect x="200" y="65" width="8" height="8" rx="1.5" className="splash-window splash-window-d1" />
            <rect x="186" y="79" width="8" height="8" rx="1.5" className="splash-window splash-window-d2" />
            <rect x="200" y="79" width="8" height="8" rx="1.5" className="splash-window splash-window-d5" />
            <rect x="193" y="93" width="8" height="13" rx="1.5" fill="#0f5c4d" opacity="0.65" />

            {/* Center cozy house */}
            <path d="M98 76 L130 52 L162 76 Z" fill="#0f5c4d" />
            <rect x="104" y="74" width="52" height="32" rx="2.5" fill="#f1efe9" stroke="#0f5c4d" strokeWidth="1.5" />
            <rect x="124" y="86" width="12" height="20" rx="2" fill="#0f5c4d" opacity="0.85" />
            <rect x="110" y="82" width="9" height="9" rx="1.5" className="splash-window splash-window-d1" />
            <rect x="141" y="82" width="9" height="9" rx="1.5" className="splash-window splash-window-d3" />

            {/* Little trees */}
            <line x1="90" y1="106" x2="90" y2="95" stroke="#0f5c4d" strokeWidth="2" strokeLinecap="round" />
            <circle cx="90" cy="91" r="7" fill="#0f5c4d" opacity="0.72" />
            <line x1="170" y1="106" x2="170" y2="96" stroke="#0f5c4d" strokeWidth="2" strokeLinecap="round" />
            <circle cx="170" cy="92" r="6" fill="#0f5c4d" opacity="0.65" />

            {/* Pulsing sonar ring behind center pin */}
            <circle cx="130" cy="40" r="7" fill="none" stroke="#d9820b" strokeWidth="1.8" className="splash-pulse-ring" />

            {/* Bouncing location pin above center house */}
            <g className="splash-pin-bounce">
              <path
                d="M130 14 C122.8 14 117 19.8 117 27 C117 36.2 130 46 130 46 C130 46 143 36.2 143 27 C143 19.8 137.2 14 130 14 Z"
                fill="#0f5c4d"
              />
              <circle cx="130" cy="26.5" r="4.5" fill="#f1efe9" />
            </g>

            {/* Popping amber review stars */}
            <g className="splash-star splash-star-d1" transform="translate(88, 34)">
              <path
                d="M6 0 L7.8 4 L12 4.4 L8.8 7.2 L9.7 11.4 L6 9.2 L2.3 11.4 L3.2 7.2 L0 4.4 L4.2 4 Z"
                fill="#d9820b"
              />
            </g>
            <g className="splash-star splash-star-d2" transform="translate(154, 22)">
              <path
                d="M5 0 L6.5 3.3 L10 3.7 L7.3 6 L8.1 9.5 L5 7.7 L1.9 9.5 L2.7 6 L0 3.7 L3.5 3.3 Z"
                fill="#d9820b"
              />
            </g>
            <g className="splash-star splash-star-d3" transform="translate(220, 68)">
              <path
                d="M4.5 0 L5.8 3 L9 3.3 L6.6 5.4 L7.3 8.6 L4.5 6.9 L1.7 8.6 L2.4 5.4 L0 3.3 L3.2 3 Z"
                fill="#d9820b"
              />
            </g>

            {/* Ground line */}
            <line x1="22" y1="106" x2="238" y2="106" stroke="#beb8ac" strokeWidth="2" strokeLinecap="round" />
            <rect x="34" y="105" width="192" height="2" rx="1" fill="#0f5c4d" opacity="0.22" />
          </svg>
        </div>

        <div className="space-y-3 px-1">
          <h1 className="font-display text-[26px] sm:text-[34px] font-bold leading-[1.15] tracking-[-0.02em] text-ink">
            Alugue um imóvel{' '}
            <span className="text-accent">que faça sentido</span>
          </h1>
          <p className="mx-auto max-w-xl text-[15px] sm:text-[17px] font-medium leading-snug text-ink-muted">
            Saiba se o imóvel é silencioso, bem recomendado e mais detalhes
          </p>
        </div>

        <div className="mx-auto h-[3px] w-44 overflow-hidden rounded-full bg-line">
          <div className="splash-beam h-full w-1/2 rounded-full bg-accent" />
        </div>

        {onSkip && isVisible && (
          <button
            type="button"
            onClick={onSkip}
            className="mx-auto mt-1 inline-flex items-center rounded-full px-4 py-1.5 text-xs font-medium text-ink-subtle hover:text-ink transition-colors"
          >
            Entrar agora
          </button>
        )}
      </div>
    </div>
  );
}
