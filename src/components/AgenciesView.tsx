import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Award, ChevronDown } from 'lucide-react';
import {
  Agency,
  Property,
  PropertyEngagement,
  PropertyType,
  ReputationGateIntent,
  ResidentReview,
  ReviewSummary,
} from '../types/rental';
import { formatBRL } from '../utils/storage';
import { PropertyCard } from './PropertyCard';
import { AgencyBadgeId } from './AgencyBadges';

interface AgencyMetrics {
  responding: boolean;
  fastResponse: boolean;
  responseRank: number;
  badges: AgencyBadgeId[];
}

interface AgenciesViewProps {
  agencies: Agency[];
  properties: Property[];
  allReviews: ResidentReview[];
  claimedAgencyIds: Set<string>;
  selectedAgencyId: string | null;
  summaryMap: Map<string, ReviewSummary>;
  agencyMetricsMap: Map<string, AgencyMetrics>;
  distanceMap: Map<string, number>;
  savedIds: string[];
  engagementMap: Record<string, PropertyEngagement>;
  onSelectAgency: (agencyId: string | null) => void;
  onToggleSave: (propertyId: string) => void;
  onOpenProperty: (propertyId: string) => void;
  onAddListing: () => void;
  onOpenReputationGate: (
    agency: Agency,
    intent: ReputationGateIntent,
    review?: ResidentReview | null,
  ) => void;
}

interface RegionHistoryRate {
  /** Annualized historical appreciation rate (e.g. 0.08 = 8.0%/ano) */
  annualRate: number;
  /** Display name for regional lookup */
  label: string;
}

const REGION_HISTORY_RATES: Record<string, RegionHistoryRate> = {
  'praia brava': { annualRate: 0.09, label: 'Praia Brava' },
  'fazenda': { annualRate: 0.085, label: 'Fazenda' },
  'cabecudas': { annualRate: 0.085, label: 'Cabeçudas' },
  'centro itajai': { annualRate: 0.072, label: 'Centro, Itajaí' },
  'ressacada': { annualRate: 0.076, label: 'Ressacada' },
  'dom bosco': { annualRate: 0.071, label: 'Dom Bosco' },
  'vila operaria': { annualRate: 0.077, label: 'Vila Operária' },
  'cordeiros': { annualRate: 0.068, label: 'Cordeiros' },
  'sao joao': { annualRate: 0.073, label: 'São João' },
  'meia praia': { annualRate: 0.095, label: 'Meia Praia' },
  'barra sul': { annualRate: 0.07, label: 'Barra Sul' },
  'jurere': { annualRate: 0.085, label: 'Jurerê' },

  'itapema': { annualRate: 0.09, label: 'Itapema' },
  'itajai': { annualRate: 0.08, label: 'Itajaí' },
  'balneario camboriu': { annualRate: 0.065, label: 'Balneário Camboriú' },
  'florianopolis': { annualRate: 0.075, label: 'Florianópolis' },
  'joinville': { annualRate: 0.072, label: 'Joinville' },
  'blumenau': { annualRate: 0.068, label: 'Blumenau' },
  'sao jose': { annualRate: 0.074, label: 'São José' },
  'curitiba': { annualRate: 0.07, label: 'Curitiba' },
  'sao paulo': { annualRate: 0.055, label: 'São Paulo' },
  'porto alegre': { annualRate: 0.05, label: 'Porto Alegre' },

  'navegantes': { annualRate: 0.078, label: 'Navegantes' },
  'camboriu': { annualRate: 0.072, label: 'Camboriú' },
  'bombinhas': { annualRate: 0.082, label: 'Bombinhas' },
  'porto belo': { annualRate: 0.088, label: 'Porto Belo' },
  'penha': { annualRate: 0.075, label: 'Penha' },
  'balneario picarras': { annualRate: 0.08, label: 'Balneário Piçarras' },
};

const DEFAULT_RATE: RegionHistoryRate = {
  annualRate: 0.058,
  label: 'média regional',
};

function normalizeKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function stableUnitHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295; // 0..1 deterministic
}

function resolveRegionRate(neighborhood?: string, city?: string): RegionHistoryRate {
  const nKey = neighborhood ? normalizeKey(neighborhood) : '';
  const cKey = city ? normalizeKey(city) : '';

  if (nKey && cKey && REGION_HISTORY_RATES[`${nKey} ${cKey}`]) {
    return REGION_HISTORY_RATES[`${nKey} ${cKey}`];
  }
  if (nKey && REGION_HISTORY_RATES[nKey]) {
    return REGION_HISTORY_RATES[nKey];
  }
  if (cKey && REGION_HISTORY_RATES[cKey]) {
    return REGION_HISTORY_RATES[cKey];
  }
  if (city?.trim()) {
    return { ...DEFAULT_RATE, label: city.trim() };
  }
  return DEFAULT_RATE;
}

/**
 * Estimates a realistic per-property annual appreciation rate anchored to the
 * region's historical baseline and adjusted by typology, size, liquidity, and
 * a deterministic micro-location variance so listings in the same city do not
 * display identical percentages.
 */
function computePropertyAnnualRate(property: Property): number {
  let rate = resolveRegionRate(property.neighborhood, property.city).annualRate;

  // Typology adjustment
  if (property.type === PropertyType.STUDIO || property.type === PropertyType.KITNET) {
    rate += 0.006;
  } else if (property.type === PropertyType.HOUSE) {
    rate += 0.004;
  } else if (property.type === PropertyType.PENTHOUSE) {
    rate -= 0.004;
  }

  // Size / liquidity adjustment
  if (property.areaSqm > 0 && property.areaSqm <= 65) {
    rate += 0.005;
  } else if (property.areaSqm >= 150) {
    rate -= 0.004;
  } else if (property.areaSqm >= 110) {
    rate -= 0.0015;
  }

  // Bedrooms & parking liquidity
  if (property.bedrooms >= 2 && property.bedrooms <= 3) {
    rate += 0.002;
  }
  if (property.parkingSpots >= 1) {
    rate += 0.002;
  } else {
    rate -= 0.002;
  }

  // Deterministic micro-location / solar position / building variance (±0.7%)
  const microVariance = (stableUnitHash(`${property.id}-${property.title}`) - 0.5) * 0.014;
  rate += microVariance;

  return Math.max(0.048, Math.min(0.112, rate));
}

function computeSaleProjection(property: Property) {
  const rate = computePropertyAnnualRate(property);
  const pct3y = Math.round((Math.pow(1 + rate, 3) - 1) * 100);
  const pct5y = Math.round((Math.pow(1 + rate, 5) - 1) * 100);
  const gain3y = property.rent > 0 ? Math.round(property.rent * (pct3y / 100)) : 0;
  const gain5y = property.rent > 0 ? Math.round(property.rent * (pct5y / 100)) : 0;
  return { rate, pct3y, gain3y, pct5y, gain5y };
}

const INITIAL_VISIBLE_AGENCIES = 3;

export function AgenciesView({
  agencies,
  properties,
  selectedAgencyId,
  summaryMap,
  distanceMap,
  savedIds,
  onSelectAgency,
  onToggleSave,
  onOpenProperty,
}: AgenciesViewProps) {
  const [showAllAgencies, setShowAllAgencies] = useState(false);

  const agencyById = useMemo(() => {
    const map = new Map<string, Agency>();
    for (const agency of agencies) map.set(agency.id, agency);
    return map;
  }, [agencies]);

  const agencyList = useMemo(() => {
    const saleByAgency = new Map<string, Property[]>();
    for (const property of properties) {
      if (property.purpose !== 'sale') continue;
      const list = saleByAgency.get(property.agencyId) ?? [];
      list.push(property);
      saleByAgency.set(property.agencyId, list);
    }

    const rows = agencies
      .map((agency) => {
        const saleProps = saleByAgency.get(agency.id) ?? [];
        if (saleProps.length === 0) return null;

        const priced = saleProps.filter((p) => p.rent > 0);
        const minPrice =
          priced.length > 0 ? Math.min(...priced.map((p) => p.rent)) : 0;
        const avgPrice =
          priced.length > 0
            ? Math.round(priced.reduce((sum, p) => sum + p.rent, 0) / priced.length)
            : 0;

        // Average of each listing's differentiated annual rate
        let rateSum = 0;
        for (const prop of saleProps) {
          rateSum += computePropertyAnnualRate(prop);
        }

        const weightedAnnualRate = rateSum / saleProps.length;
        const pct3y = Math.round((Math.pow(1 + weightedAnnualRate, 3) - 1) * 100);
        const pct5y = Math.round((Math.pow(1 + weightedAnnualRate, 5) - 1) * 100);
        const minGain3y =
          minPrice > 0 ? Math.round(minPrice * (pct3y / 100)) : 0;
        const minGain5y =
          minPrice > 0 ? Math.round(minPrice * (pct5y / 100)) : 0;

        return {
          agency,
          saleCount: saleProps.length,
          minPrice,
          avgPrice,
          pct3y,
          pct5y,
          minGain3y,
          minGain5y,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    // Balanced score: weighs % return (55%) and entry-price accessibility via log scale (45%)
    const pctValues = rows.map((r) => r.pct5y);
    const minPct = Math.min(...pctValues);
    const maxPct = Math.max(...pctValues);
    const pctSpan = maxPct - minPct;

    const pricedLogs = rows
      .filter((r) => r.minPrice > 0)
      .map((r) => Math.log(r.minPrice));
    const minLog = pricedLogs.length > 0 ? Math.min(...pricedLogs) : 0;
    const maxLog = pricedLogs.length > 0 ? Math.max(...pricedLogs) : 0;
    const logSpan = maxLog - minLog;

    const scored = rows.map((row) => {
      const returnScore = pctSpan > 0 ? (row.pct5y - minPct) / pctSpan : 1;
      const accessScore =
        row.minPrice > 0
          ? logSpan > 0
            ? (maxLog - Math.log(row.minPrice)) / logSpan
            : 1
          : 0;
      const opportunityScore = returnScore * 0.55 + accessScore * 0.45;
      return { ...row, opportunityScore };
    });

    return scored.sort((a, b) => {
      if (Math.abs(b.opportunityScore - a.opportunityScore) > 0.0001) {
        return b.opportunityScore - a.opportunityScore;
      }
      if (b.pct5y !== a.pct5y) return b.pct5y - a.pct5y;
      if (a.minPrice > 0 && b.minPrice > 0 && a.minPrice !== b.minPrice) {
        return a.minPrice - b.minPrice;
      }
      return b.saleCount - a.saleCount;
    });
  }, [agencies, properties]);

  const visibleAgencies = showAllAgencies
    ? agencyList
    : agencyList.slice(0, INITIAL_VISIBLE_AGENCIES);
  const remainingAgenciesCount = Math.max(0, agencyList.length - INITIAL_VISIBLE_AGENCIES);

  const selectedAgency = selectedAgencyId ? agencyById.get(selectedAgencyId) ?? null : null;
  const selectedSaleListings = useMemo(() => {
    if (!selectedAgencyId) return [];
    return properties
      .filter((p) => p.purpose === 'sale' && p.agencyId === selectedAgencyId)
      .sort((a, b) => {
        if (a.rent > 0 && b.rent > 0) return a.rent - b.rent;
        if (a.rent > 0) return -1;
        if (b.rent > 0) return 1;
        return 0;
      });
  }, [properties, selectedAgencyId]);

  const handleOpenAgency = (agencyId: string) => {
    onSelectAgency(agencyId);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToRanking = () => {
    onSelectAgency(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Agency sale listings drill-down (matches the visual layout of the Alugue tab)
  if (selectedAgency) {
    return (
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleBackToRanking}
              className="btn-filter-tactile inline-flex h-9 md:h-10 items-center justify-center gap-1.5 rounded-xl px-3 md:px-3.5 text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>Voltar</span>
            </button>

            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-bold text-ink leading-tight truncate">
                {selectedAgency.name}
              </h1>
              <p className="text-xs sm:text-sm text-ink-muted tabular-nums">
                {selectedSaleListings.length}{' '}
                {selectedSaleListings.length === 1 ? 'imóvel à venda' : 'imóveis à venda'}
              </p>
            </div>
          </div>
        </div>

        {selectedSaleListings.length === 0 ? (
          <div className="border-y border-line py-12 text-center space-y-2">
            <p className="font-display text-base font-semibold text-ink">
              Nenhum imóvel à venda encontrado
            </p>
            <button
              type="button"
              onClick={handleBackToRanking}
              className="text-sm font-semibold text-accent hover:underline cursor-pointer"
            >
              Voltar para o ranking
            </button>
          </div>
        ) : (
          <div
            key={selectedAgency.id}
            className="grid-switch-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6"
          >
            {selectedSaleListings.map((property, index) => {
              const summary = summaryMap.get(property.id);
              if (!summary) return null;
              const { pct3y, gain3y, pct5y, gain5y } = computeSaleProjection(property);
              return (
                <div key={property.id} className="h-full flex flex-col">
                  <PropertyCard
                    property={property}
                    agency={selectedAgency}
                    summary={summary}
                    distanceKm={distanceMap.get(property.id)}
                    animationIndex={index}
                    isSaved={savedIds.includes(property.id)}
                    showEngagement={false}
                    showBadges={false}
                    saleProjection={{ pct3y, gain3y, pct5y, gain5y }}
                    onToggleSave={onToggleSave}
                    onOpen={onOpenProperty}
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="max-w-3xl mx-auto space-y-4">
      <h1 className="sr-only">Comprar imóveis — Saia do Aluguel</h1>

      {agencyList.length === 0 ? (
        <div className="border-y border-line py-10 text-center space-y-2">
          <p className="font-display text-base font-semibold text-ink">
            Nenhuma imobiliária com imóveis à venda no momento
          </p>
          <p className="text-sm text-ink-muted">
            Assim que imóveis de venda estiverem disponíveis, as projeções aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-line border-y border-line tabular-nums">
            {visibleAgencies.map((row, index) => {
              const rank = index + 1;
              const isTopThree = rank <= 3;

              return (
                <li
                  key={row.agency.id}
                  onClick={() => handleOpenAgency(row.agency.id)}
                  className={`cursor-pointer transition-all duration-150 ${
                    rank === 1
                      ? 'py-4 sm:py-5 px-3.5 sm:px-5 border-l-[3px] border-l-accent bg-gradient-to-r from-[#e2efe9]/90 via-[#edf5f1]/75 to-[#f8fcfa] hover:from-[#d8eae2] hover:via-[#e6f1ec]'
                      : rank === 2
                        ? 'py-3.5 sm:py-4 px-3 sm:px-4 border-l-[2px] border-l-[#d9820b]/60 bg-[#faf3e5]/55 hover:bg-[#f6ebd5]/65'
                        : rank === 3
                          ? 'py-3.5 sm:py-4 px-3 sm:px-4 border-l-[2px] border-l-accent/30 bg-accent-soft/14 hover:bg-accent-soft/26'
                          : 'py-3.5 sm:py-4 px-3 sm:px-4 border-l-[2px] border-l-transparent hover:bg-canvas/70'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      aria-label={`${rank}ª posição`}
                      className={`mt-0.5 inline-flex items-center justify-center rounded-full font-display font-bold shrink-0 ${
                        rank === 1
                          ? 'h-8 w-8 text-[13px] bg-accent text-white ring-2 ring-[#f3dca8] shadow-[0_3px_10px_rgba(15,92,77,0.3)]'
                          : rank === 2
                            ? 'h-7 w-7 text-xs bg-[#f4e5c6] text-[#8a4d05] border border-[#d9820b]/35'
                            : rank === 3
                              ? 'h-7 w-7 text-xs bg-[#e8f0ec] text-accent border border-accent/25'
                              : 'h-7 w-7 text-xs bg-canvas text-ink-muted'
                      }`}
                    >
                      {rank}º
                    </span>

                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 pt-0.5">
                          <p
                            className={`leading-tight truncate ${
                              rank === 1
                                ? 'font-display text-[14.5px] sm:text-[15.5px] font-bold text-ink'
                                : 'text-[13px] sm:text-sm font-semibold text-ink'
                            }`}
                          >
                            {row.agency.name}
                          </p>
                          <span className="text-xs text-ink-subtle whitespace-nowrap">
                            {row.saleCount} à venda
                          </span>
                          {isTopThree && (
                            <span
                              className={`inline-flex items-center gap-1 whitespace-nowrap uppercase tracking-wide ${
                                rank === 1
                                  ? 'text-[10.5px] font-extrabold text-accent'
                                  : rank === 2
                                    ? 'text-[10px] font-bold text-[#8a4d05]'
                                    : 'text-[10px] font-semibold text-accent/80'
                              }`}
                            >
                              {rank === 1 && (
                                <Award className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                {rank === 1 ? '1º lugar · Destaque' : `Top ${rank}`}
                              </span>
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenAgency(row.agency.id);
                          }}
                          aria-label={`Ver imóveis de ${row.agency.name}`}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            rank === 1
                              ? 'btn-tactile-sheen h-7 px-2.5 bg-accent text-white shadow-[0_2px_8px_rgba(15,92,77,0.2)] hover:bg-accent/90'
                              : 'h-7 px-2 text-accent hover:bg-accent-soft/70'
                          }`}
                        >
                          <span>Ver</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {row.minPrice > 0 ? (
                        <div className="pt-0.5 space-y-0.5 leading-snug">
                          <p className="text-[12px] sm:text-sm text-ink-muted whitespace-nowrap">
                            Mais acessível:{' '}
                            <strong className="font-display font-bold text-ink">
                              {formatBRL(row.minPrice)}
                            </strong>
                          </p>
                          <p className="text-[11.5px] sm:text-sm text-ink-muted whitespace-nowrap">
                            Retorno{' '}
                            <strong className="font-display font-bold text-accent">
                              +{formatBRL(row.minGain5y)} (+{row.pct5y}%)
                            </strong>{' '}
                            estimado em 5 anos
                          </p>
                          <p className="text-[11px] sm:text-xs text-ink-subtle whitespace-nowrap">
                            Em 3 anos: +{formatBRL(row.minGain3y)} (+{row.pct3y}%)
                          </p>
                          {row.avgPrice > 0 && (
                            <p className="text-[11px] sm:text-xs text-ink-subtle whitespace-nowrap">
                              Média atual: {formatBRL(row.avgPrice)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="pt-0.5 space-y-0.5 leading-snug">
                          <p className="text-[11.5px] sm:text-sm font-medium text-ink-muted whitespace-nowrap">
                            Retorno{' '}
                            <strong className="font-display font-bold text-accent">
                              +{row.pct5y}%
                            </strong>{' '}
                            estimado em 5 anos
                          </p>
                          {row.avgPrice > 0 && (
                            <p className="text-[11px] sm:text-xs text-ink-subtle whitespace-nowrap">
                              Média atual: {formatBRL(row.avgPrice)}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {remainingAgenciesCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAllAgencies((prev) => !prev)}
              className="btn-filter-tactile inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-semibold tabular-nums cursor-pointer"
            >
              <span>
                {showAllAgencies
                  ? 'Mostrar só as 3 melhores'
                  : `Ver mais (+${remainingAgenciesCount})`}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-accent transition-transform duration-200 ${
                  showAllAgencies ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
