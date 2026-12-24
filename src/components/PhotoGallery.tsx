import { useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
} from 'lucide-react';
import { PropertyPhoto } from '../types/rental';
import { PropertyImage } from './PropertyImage';

interface PhotoGalleryProps {
  title: string;
  photos: PropertyPhoto[];
}

export function PhotoGallery({
  title,
  photos,
}: PhotoGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = activeIndex >= photos.length ? 0 : activeIndex;
  const current = photos[safeIndex];
  const hasMultiple = photos.length > 1;

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % photos.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = endX - touchStartX.current;
    if (Math.abs(diff) > 45) {
      if (diff < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  if (!current) return null;

  return (
    <div className="space-y-2.5">
      <div
        className="relative aspect-[4/3] w-full bg-[#eef1f3] lg:rounded-br-2xl overflow-hidden group"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          aria-label="Ampliar foto"
          className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <PropertyImage
            src={current.url}
            alt={current.caption || title}
            fallbackTitle={title}
            className="h-full w-full"
          />
        </button>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Foto anterior"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Próxima foto"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white transition-colors"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="rounded-lg bg-black/65 backdrop-blur-sm px-2.5 py-1 text-xs font-medium text-white tabular-nums">
            {safeIndex + 1} / {photos.length}
          </span>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-lg bg-black/65 backdrop-blur-sm px-2.5 text-xs font-medium text-white hover:bg-black/80 transition-colors"
          >
            <Expand className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ver tela cheia</span>
          </button>
        </div>
      </div>

      <div className="px-5 md:px-7 flex items-center justify-between gap-3">
        {hasMultiple ? (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 flex-1">
            {photos.map((photo, idx) => (
              <button
                key={`${photo.url.slice(0, 24)}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Ver foto ${idx + 1}`}
                className={`h-14 w-[72px] shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                  idx === safeIndex
                    ? 'border-accent opacity-100'
                    : 'border-transparent opacity-65 hover:opacity-100'
                }`}
              >
                <PropertyImage
                  src={photo.url}
                  alt={photo.caption || `Foto ${idx + 1} de ${title}`}
                  fallbackTitle={`${idx + 1}`}
                  className="h-full w-full"
                />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-ink-subtle truncate">
            {current.caption || 'Foto do imóvel'}
          </p>
        )}
      </div>

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[80] flex flex-col bg-black/95 text-white fade-enter"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Galeria em tela cheia"
        >
          <div className="flex h-14 items-center justify-between px-4 shrink-0">
            <span className="text-sm font-medium tabular-nums">
              {safeIndex + 1} / {photos.length}
            </span>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Fechar galeria"
              className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/10 transition-colors"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center px-4 pb-6 min-h-0"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <img
              src={current.url}
              alt={current.caption || title}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full object-contain rounded-lg"
            />
            {hasMultiple && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Foto anterior"
                  className="absolute left-3 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Próxima foto"
                  className="absolute right-3 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </div>
          {current.caption && (
            <p className="pb-6 px-6 text-center text-sm text-white/80 shrink-0">
              {current.caption}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
