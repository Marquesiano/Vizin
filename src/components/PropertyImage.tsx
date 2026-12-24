import { useState } from 'react';
import { Home } from 'lucide-react';

interface PropertyImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

export function PropertyImage({
  src,
  alt,
  fallbackTitle,
  className = '',
}: PropertyImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#e7eeec] to-[#f2f4f6] px-4 text-center text-[#4b5a56] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Home className="h-7 w-7 opacity-60" strokeWidth={1.5} aria-hidden="true" />
        <span className="mt-2 text-xs font-medium line-clamp-2 max-w-[180px]">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
      loading="lazy"
    />
  );
}
