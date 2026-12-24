import { Heart, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Agency, Property, PropertyEngagement, ReviewSummary } from '../types/rental';
import { formatBRL, getTotalMonthly } from '../utils/storage';
import { PropertyCard } from './PropertyCard';
import { AgencyBadgeId } from './AgencyBadges';

interface SavedViewProps {
  properties: Property[];
  agencyMap: Map<string, Agency>;
  summaryMap: Map<string, ReviewSummary>;
  savedIds: string[];
  engagementMap: Record<string, PropertyEngagement>;
  badgesMap?: Map<string, AgencyBadgeId[]>;
  onToggleSave: (propertyId: string) => void;
  onOpenProperty: (propertyId: string) => void;
  onExplore: () => void;
}

export function SavedView({
  properties,
  agencyMap,
  summaryMap,
  savedIds,
  engagementMap,
  badgesMap,
  onToggleSave,
  onOpenProperty,
  onExplore,
}: SavedViewProps) {
  const savedProperties = properties.filter((p) => savedIds.includes(p.id));

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold text-ink text-balance">
          Imóveis salvos
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-muted">
          Guarde seus favoritos para comparar o valor total mensal e as avaliações de moradores lado a lado.
        </p>
      </div>

      {savedProperties.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <Heart className="mx-auto h-7 w-7 text-ink-subtle opacity-60" strokeWidth={1.6} />
          <h2 className="mt-3 font-display text-lg font-semibold text-ink">
            Nenhum imóvel salvo ainda
          </h2>
          <p className="mt-1 text-sm text-ink-muted max-w-sm mx-auto">
            Toque no coração em qualquer imóvel para guardá-lo aqui e comparar com calma antes de agendar visitas.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent hover:bg-accent-hover px-5 text-sm font-semibold text-white transition-colors"
          >
            Explorar imóveis
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {savedProperties.map((property) => {
              const agency = agencyMap.get(property.agencyId);
              const summary = summaryMap.get(property.id);
              if (!agency || !summary) return null;
              return (
                <PropertyCard
                  key={property.id}
                  property={property}
                  agency={agency}
                  summary={summary}
                  isSaved
                  badges={badgesMap?.get(property.agencyId) ?? []}
                  viewCount={engagementMap[property.id]?.views ?? 0}
                  dislikedCount={engagementMap[property.id]?.likes ?? 0}
                  likedCount={engagementMap[property.id]?.dislikes ?? 0}
                  onToggleSave={onToggleSave}
                  onOpen={onOpenProperty}
                />
              );
            })}
          </div>

          {savedProperties.length >= 2 && (
            <div className="rounded-2xl border border-line bg-surface overflow-hidden">
              <div className="px-5 py-4 border-b border-line">
                <h2 className="font-display text-base font-semibold text-ink">
                  Comparativo rápido
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-ink-subtle">
                      <th className="py-3 px-5 font-medium">Imóvel</th>
                      <th className="py-3 px-4 font-medium">Imobiliária</th>
                      <th className="py-3 px-4 font-medium text-right">Aluguel</th>
                      <th className="py-3 px-4 font-medium text-right">Total mensal</th>
                      <th className="py-3 px-4 font-medium text-right">Área</th>
                      <th className="py-3 px-5 font-medium text-right">Opiniões</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {savedProperties.map((property) => {
                      const agency = agencyMap.get(property.agencyId);
                      const dislikedCount = engagementMap[property.id]?.likes ?? 0;
                      const likedCount = engagementMap[property.id]?.dislikes ?? 0;
                      return (
                        <tr key={property.id} className="hover:bg-canvas/70 transition-colors">
                          <td className="py-3.5 px-5">
                            <button
                              type="button"
                              onClick={() => onOpenProperty(property.id)}
                              className="font-medium text-ink hover:text-accent text-left"
                            >
                              {property.neighborhood} · {property.type}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 text-ink-muted">{agency?.name}</td>
                          <td className="py-3.5 px-4 text-right text-ink-muted">
                            {formatBRL(property.rent)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-ink">
                            {formatBRL(getTotalMonthly(property))}
                          </td>
                          <td className="py-3.5 px-4 text-right text-ink-muted">
                            {property.areaSqm} m²
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            {likedCount > 0 || dislikedCount > 0 ? (
                              <span className="inline-flex items-center gap-2.5 text-xs font-semibold">
                                <span className="inline-flex items-center gap-1 text-accent">
                                  <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                                  {likedCount}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[#9a3e17]">
                                  <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  {dislikedCount}
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-ink-subtle">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
