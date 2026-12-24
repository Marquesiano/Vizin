interface LiveViewersBadgeProps {
  count: number;
  variant?: 'overlay' | 'banner';
  purpose?: 'rent' | 'sale';
}

export function LiveEyesIcon({
  className = 'h-4 w-6',
  strokeColor = 'rgba(31, 37, 34, 0.25)',
  pupilColor = '#1f2522',
}: {
  className?: string;
  strokeColor?: string;
  pupilColor?: string;
}) {
  return (
    <svg
      viewBox="0 0 28 16"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      <g className="live-eyes-blink">
        <ellipse cx="7.5" cy="8" rx="6" ry="7" fill="#ffffff" stroke={strokeColor} strokeWidth="1" />
        <g className="live-eyes-pupil">
          <circle cx="8.6" cy="8.2" r="3" fill={pupilColor} />
          <circle cx="9.6" cy="7" r="1" fill="#ffffff" opacity="0.95" />
        </g>
      </g>
      <g className="live-eyes-blink">
        <ellipse cx="20.5" cy="8" rx="6" ry="7" fill="#ffffff" stroke={strokeColor} strokeWidth="1" />
        <g className="live-eyes-pupil">
          <circle cx="21.6" cy="8.2" r="3" fill={pupilColor} />
          <circle cx="22.6" cy="7" r="1" fill="#ffffff" opacity="0.95" />
        </g>
      </g>
    </svg>
  );
}

export function LiveViewersBadge({
  count,
  variant = 'overlay',
  purpose = 'rent',
}: LiveViewersBadgeProps) {
  if (count <= 0) return null;

  if (variant === 'banner') {
    const actionWord = purpose === 'sale' ? 'ser vendido' : 'alugar';
    return (
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl border border-[#d9820b]/35 bg-[#f9f1e2] px-4 py-3 text-[#6e3a06]"
      >
        <LiveEyesIcon
          className="h-5 w-8"
          strokeColor="rgba(154, 80, 6, 0.35)"
          pupilColor="#1f2522"
        />
        <div className="min-w-0">
          <p className="text-[13px] font-semibold leading-snug tabular-nums">
            <strong className="font-bold">{count}</strong>{' '}
            {count === 1
              ? 'pessoa está vendo este imóvel agora'
              : 'pessoas estão vendo este imóvel agora'}
          </p>
          <p className="text-[11px] leading-snug text-[#8a4d10] mt-0.5">
            Fique atento — com mais gente interessada, ele pode {actionWord} rápido.
          </p>
        </div>
      </div>
    );
  }

  return (
    <span
      className="pointer-events-none inline-flex h-7 items-center gap-1.5 rounded-lg bg-ink/82 backdrop-blur-sm px-2 text-[11px] font-semibold text-white shadow-sm tabular-nums"
      title={`${count} ${count === 1 ? 'pessoa vendo agora' : 'pessoas vendo agora'} — você pode perder este imóvel se demorar`}
    >
      <LiveEyesIcon className="h-[13px] w-[22px]" />
      <span>
        {count} vendo agora
      </span>
    </span>
  );
}
