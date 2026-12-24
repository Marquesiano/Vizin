import { memo, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Star,
  Tag,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { Agency, Property, ReviewSummary } from '../types/rental';
import { formatBRL, getTotalMonthly } from '../utils/storage';
import { BestPropertyHighlight } from '../utils/bestHighlight';
import { PropertyImage } from './PropertyImage';
import { AgencyBadgeChips, AgencyBadgeId } from './AgencyBadges';

export interface SaleProjectionSummary {
  pct3y: number;
  gain3y: number;
  pct5y: number;
  gain5y: number;
}

interface PropertyCardProps {
  property: Property;
  agency: Agency;
  summary: ReviewSummary;
  distanceKm?: number;
  rank?: number;
  animationIndex?: number;
  isSaved: boolean;
  isResponding?: boolean;
  badges?: AgencyBadgeId[];
  viewCount?: number;
  dislikedCount?: number;
  likedCount?: number;
  showEngagement?: boolean;
  showBadges?: boolean;
  saleProjection?: SaleProjectionSummary;
  highlightNote?: BestPropertyHighlight;
  onToggleSave: (propertyId: string) => void;
  onOpen: (propertyId: string) => void;
}

const MAX_CARD_SLIDES = 3;

export const PropertyCard = memo(function PropertyCard({
  property,
  rank,
  isSaved,
  isResponding = false,
  badges = [],
  viewCount = 0,
  dislikedCount = 0,
  likedCount = 0,
  showEngagement = true,
  showBadges = true,
  saleProjection,
  highlightNote,
  onToggleSave,
  onOpen,
}: PropertyCardProps) {
  const totalMonthly = getTotalMonthly(property);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const didDragRef = useRef(false);
  const [activeSlide, setActiveSlide] = useState(0);

  const previewPhotos = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ url: string; alt: string }> = [];

    for (const img of property.images) {
      if (!img?.url || seen.has(img.url)) continue;
      seen.add(img.url);
      list.push({
        url: img.url,
        alt: img.caption || property.imageAlt || property.title,
      });
      if (list.length >= MAX_CARD_SLIDES) break;
    }

    if (list.length === 0 && property.imageUrl) {
      list.push({
        url: property.imageUrl,
        alt: property.imageAlt || property.title,
      });
    }

    return list;
  }, [property.images, property.imageUrl, property.imageAlt, property.title]);

  const totalSlides = previewPhotos.length + 1;
  const extraPhotosCount = Math.max(0, property.images.length - previewPhotos.length);
  const hasMultipleSlides = totalSlides > 1;
  const safeSlide = activeSlide >= totalSlides ? 0 : activeSlide;

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (nextIdx !== activeSlide && nextIdx >= 0 && nextIdx < totalSlides) {
      setActiveSlide(nextIdx);
    }
  };

  const scrollToSlide = (index: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(totalSlides - 1, index));
    el.scrollTo({
      left: clamped * el.clientWidth,
      behavior: 'smooth',
    });
    setActiveSlide(clamped);
  };

  const locationLabel =
    property.city && property.city !== property.neighborhood
      ? `${property.neighborhood}, ${property.city}`
      : property.neighborhood;

  return (
    <article
      className={`property-card-perf group flex h-full flex-col bg-surface rounded-2xl border overflow-hidden transition-shadow duration-150 hover:shadow-[0_8px_28px_rgba(17,24,39,0.06)] ${
        highlightNote
          ? highlightNote.mode === 'price'
            ? 'border-accent/45 shadow-[0_4px_18px_rgba(15,92,77,0.08)]'
            : 'border-[#d9820b]/45 shadow-[0_4px_18px_rgba(217,130,11,0.08)]'
          : 'border-line'
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#eef1f3]">
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse') {
              dragStartXRef.current = e.clientX;
              didDragRef.current = false;
            }
          }}
          onPointerMove={(e) => {
            if (
              e.pointerType === 'mouse' &&
              dragStartXRef.current !== null &&
              Math.abs(e.clientX - dragStartXRef.current) > 8
            ) {
              didDragRef.current = true;
            }
          }}
          onPointerUp={() => {
            dragStartXRef.current = null;
          }}
          onPointerCancel={() => {
            dragStartXRef.current = null;
          }}
          className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar touch-pan-x touch-pan-y overscroll-x-contain"
        >
          {previewPhotos.map((photo, idx) => (
            <button
              key={`${photo.url.slice(0, 32)}-${idx}`}
              type="button"
              onClick={() => {
                if (didDragRef.current) {
                  didDragRef.current = false;
                  return;
                }
                onOpen(property.id);
              }}
              className="relative h-full w-full shrink-0 snap-center snap-always text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
              aria-label={`Ver detalhes de ${property.title} (foto ${idx + 1} de ${previewPhotos.length})`}
            >
              <PropertyImage
                src={photo.url}
                alt={photo.alt}
                fallbackTitle={property.title}
                className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
              />
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              if (didDragRef.current) {
                didDragRef.current = false;
                return;
              }
              onOpen(property.id);
            }}
            className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
            aria-label={`Ver mais detalhes de ${property.title}`}
          >
            {previewPhotos[0] && (
              <img
                src={previewPhotos[0].url}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover scale-110 blur-[6px]"
              />
            )}
            <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-2 bg-[#0f5c4d]/82 px-6 text-white">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/18 backdrop-blur-sm border border-white/25">
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-lg font-bold leading-tight">
                Ver mais detalhes
              </span>
              <span className="max-w-[230px] text-xs leading-relaxed text-white/90">
                {extraPhotosCount > 0
                  ? `+${extraPhotosCount} ${extraPhotosCount === 1 ? 'foto' : 'fotos'}, descrição completa e contato`
                  : 'Descrição completa, avaliações e contato'}
              </span>
            </div>
          </button>
        </div>

        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 pr-14">
          {typeof rank === 'number' && (
            <span className="inline-flex h-7 min-w-[30px] items-center justify-center rounded-lg bg-ink/85 backdrop-blur-sm px-2 font-display text-xs font-bold text-white shadow-sm tabular-nums">
              #{rank}
            </span>
          )}
          <span
            className={`inline-flex h-7 items-center justify-center rounded-lg backdrop-blur-sm px-2.5 text-[11px] font-semibold tracking-wide shadow-sm ${
              property.purpose === 'sale'
                ? 'bg-[#9a5006]/90 text-white'
                : 'bg-accent/90 text-white'
            }`}
          >
            {property.purpose === 'sale' ? 'Venda' : 'Aluguel'}
          </span>
          {showBadges && isResponding && (
            <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#f1efe9]/95 backdrop-blur-sm px-2 text-[11px] font-semibold text-accent shadow-sm">
              <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Reputação em crescimento</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(property.id);
          }}
          aria-label={isSaved ? 'Remover dos salvos' : 'Salvar imóvel'}
          aria-pressed={isSaved}
          className="absolute top-2.5 right-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-surface/95 backdrop-blur-sm text-ink shadow-sm transition-transform duration-75 active:scale-90 hover:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Heart
            className={`h-[19px] w-[19px] transition-colors ${
              isSaved ? 'fill-[#0f5c4d] text-[#0f5c4d]' : 'text-ink'
            }`}
            strokeWidth={1.9}
          />
        </button>

        {hasMultipleSlides && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                scrollToSlide(safeSlide === 0 ? totalSlides - 1 : safeSlide - 1);
              }}
              aria-label="Foto anterior"
              className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-surface transition-opacity"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                scrollToSlide(safeSlide === totalSlides - 1 ? 0 : safeSlide + 1);
              }}
              aria-label="Próxima foto"
              className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-surface transition-opacity"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="pointer-events-none absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1.5">
              {Array.from({ length: totalSlides }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollToSlide(idx);
                  }}
                  aria-label={
                    idx === totalSlides - 1
                      ? 'Ir para ver mais detalhes'
                      : `Ir para foto ${idx + 1}`
                  }
                  aria-current={idx === safeSlide ? 'true' : undefined}
                  className={`pointer-events-auto h-1.5 rounded-full shadow-sm transition-all ${
                    idx === safeSlide
                      ? 'w-4 bg-white'
                      : 'w-1.5 bg-white/60 hover:bg-white/85'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpen(property.id)}
        className="flex flex-1 flex-col p-4 pb-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        <p className="truncate text-xs text-ink-muted">{locationLabel}</p>

        {highlightNote && (
          <div
            className={`mt-2.5 rounded-xl border px-3 py-2.5 text-left ${
              highlightNote.mode === 'price'
                ? 'border-accent/25 bg-[#e6f0ec] text-[#0b463b]'
                : 'border-[#d9820b]/30 bg-[#f9f0de] text-[#6e3a06]'
            }`}
          >
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
              {highlightNote.mode === 'price' ? (
                <Tag className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              ) : (
                <Star className="h-3.5 w-3.5 shrink-0 fill-star-fill text-star-fill" aria-hidden="true" />
              )}
              <span>{highlightNote.kicker}</span>
            </p>
            <p
              className={`mt-1 text-[12.5px] font-medium leading-snug ${
                highlightNote.mode === 'price' ? 'text-ink' : 'text-[#4f2c09]'
              }`}
            >
              {highlightNote.description}
            </p>
          </div>
        )}

        {saleProjection && (
          <div className="mt-2.5 rounded-xl border border-accent/20 bg-accent-soft/55 px-3 py-2.5 tabular-nums">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-accent">
              <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Projeção de valorização</span>
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <p className="text-[11px] font-medium text-ink-muted">Em 3 anos</p>
                <p className="font-display text-sm font-bold text-accent leading-tight">
                  +{saleProjection.pct3y}%
                </p>
                {saleProjection.gain3y > 0 && (
                  <p className="text-[11px] font-medium text-ink leading-tight mt-0.5">
                    +{formatBRL(saleProjection.gain3y)}
                  </p>
                )}
              </div>
              <div className="border-l border-accent/20 pl-2.5">
                <p className="text-[11px] font-medium text-ink-muted">Em 5 anos</p>
                <p className="font-display text-sm font-bold text-accent leading-tight">
                  +{saleProjection.pct5y}%
                </p>
                {saleProjection.gain5y > 0 && (
                  <p className="text-[11px] font-medium text-ink leading-tight mt-0.5">
                    +{formatBRL(saleProjection.gain5y)}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {showBadges && !property.agencyNameOverride && badges.length > 0 && (
          <div className="mt-2">
            <AgencyBadgeChips badges={badges} compact />
          </div>
        )}

        {showEngagement && (
          <div className="mt-2.5 space-y-1.5 text-[12px] leading-snug tabular-nums">
            <p className="flex items-center gap-1.5 text-ink-muted">
              <Eye className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-ink">{viewCount}</strong>{' '}
                {viewCount === 1 ? 'pessoa acessou' : 'pessoas acessaram'} esta página
              </span>
            </p>
            <p
              className={`flex items-center gap-1.5 ${
                dislikedCount > 0 ? 'font-medium text-[#9a3e17]' : 'text-ink-subtle'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold">{dislikedCount}</strong>{' '}
                {dislikedCount === 1
                  ? 'pessoa achou que o valor não compensa'
                  : 'pessoas acharam que o valor não compensa'}
              </span>
            </p>
            <p
              className={`flex items-center gap-1.5 ${
                likedCount > 0 ? 'font-medium text-accent' : 'text-ink-subtle'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold">{likedCount}</strong>{' '}
                {likedCount === 1
                  ? 'pessoa achou o valor justo e recomenda'
                  : 'pessoas acharam o valor justo e recomendam'}
              </span>
            </p>
          </div>
        )}

        <h3
          className={`${saleProjection ? 'mt-2.5' : 'mt-1'} font-display text-[17px] font-semibold leading-snug text-ink text-balance`}
        >
          {property.title}
        </h3>

        <p className="mt-1.5 text-[13px] text-ink-muted tabular-nums">
          {property.bedrooms} {property.bedrooms === 1 ? 'quarto' : 'quartos'}
          {property.areaSqm > 0 ? (
            <>
              <span aria-hidden="true"> · </span>
              {property.areaSqm} m²
            </>
          ) : null}
          <span aria-hidden="true"> · </span>
          {property.parkingSpots > 0
            ? `${property.parkingSpots} ${property.parkingSpots === 1 ? 'vaga' : 'vagas'}`
            : 'Sem vaga'}
          {property.furnished ? (
            <>
              <span aria-hidden="true"> · </span>
              Mobiliado
            </>
          ) : null}
        </p>

        <div className="mt-auto pt-3.5 flex items-end justify-between gap-3 border-t border-line/80">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span
                className={`font-display text-lg font-bold tabular-nums ${
                  highlightNote?.mode === 'price' ? 'text-accent' : 'text-ink'
                }`}
              >
                {formatBRL(property.rent)}
              </span>
              {property.purpose !== 'sale' && (
                <span className="text-xs text-ink-muted">/mês</span>
              )}
            </div>
            <p className="text-xs text-ink-subtle tabular-nums mt-0.5">
              {property.purpose === 'sale'
                ? property.condoFee > 0
                  ? `Condomínio ${formatBRL(property.condoFee)}/mês`
                  : 'Valor de venda'
                : property.condoFee > 0 || property.iptu > 0
                  ? `Total ${formatBRL(totalMonthly)} com taxas`
                  : property.isLive
                    ? 'Consulte taxas no anúncio'
                    : `Total ${formatBRL(totalMonthly)}`}
            </p>
          </div>
        </div>
      </button>
    </article>
  );
});
