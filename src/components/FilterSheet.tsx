import { X } from 'lucide-react';
import { Agency, FilterState, PropertyType } from '../types/rental';
import { formatBRL } from '../utils/storage';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface FilterSheetProps {
  isOpen: boolean;
  filters: FilterState;
  agencies: Agency[];
  cities: string[];
  neighborhoods: string[];
  preferenceCounts: {
    pet: number;
    furnished: number;
    reviewed: number;
    fastResponse: number;
  };
  resultCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  onClose: () => void;
}

const BEDROOM_OPTIONS = [0, 1, 2, 3];
const RENT_PRICE_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: 'Qualquer', value: null },
  { label: 'Até R$ 3.500', value: 3500 },
  { label: 'Até R$ 5.000', value: 5000 },
  { label: 'Até R$ 7.000', value: 7000 },
  { label: 'Até R$ 9.000', value: 9000 },
];

export function FilterSheet({
  isOpen,
  filters,
  agencies,
  cities,
  neighborhoods,
  preferenceCounts,
  resultCount,
  onChange,
  onReset,
  onClose,
}: FilterSheetProps) {
  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 200);
  if (!shouldRender) return null;

  const setField = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const priceOptions = RENT_PRICE_OPTIONS;
  const hasAnyPreference =
    preferenceCounts.pet > 0 ||
    preferenceCounts.furnished > 0 ||
    preferenceCounts.reviewed > 0 ||
    preferenceCounts.fastResponse > 0 ||
    filters.petOnly ||
    filters.furnishedOnly ||
    filters.onlyWithReviews ||
    filters.onlyFastResponse ||
    true;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/45 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-sheet-title"
    >
      <div
        className={`flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl md:rounded-2xl bg-surface shadow-2xl overflow-hidden ${
          isClosing ? 'sheet-exit' : 'sheet-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
          <h2 id="filter-sheet-title" className="font-display text-lg font-semibold text-ink">
            Filtrar imóveis
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar filtros"
            className="flex h-11 w-11 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* Preferências no topo — apenas opções reais presentes nos anúncios */}
          {hasAnyPreference && (
            <div className="rounded-xl border border-line bg-canvas/55 px-4 py-3 space-y-1">
              <span className="block text-sm font-semibold text-ink pb-1">
                Preferências
              </span>
              {(preferenceCounts.pet > 0 || filters.petOnly) && (
                <label className="flex items-center justify-between gap-3 min-h-[42px] py-1 cursor-pointer">
                  <span className="min-w-0 truncate whitespace-nowrap text-sm text-ink">
                    Aceita pets{' '}
                    <span className="text-xs text-ink-subtle tabular-nums">
                      ({preferenceCounts.pet})
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={filters.petOnly}
                    onChange={(e) => setField('petOnly', e.target.checked)}
                    className="h-5 w-5 shrink-0 rounded border-line-strong text-accent accent-[#0f5c4d]"
                  />
                </label>
              )}
              {(preferenceCounts.furnished > 0 || filters.furnishedOnly) && (
                <label className="flex items-center justify-between gap-3 min-h-[42px] py-1 cursor-pointer">
                  <span className="min-w-0 truncate whitespace-nowrap text-sm text-ink">
                    Somente mobiliados{' '}
                    <span className="text-xs text-ink-subtle tabular-nums">
                      ({preferenceCounts.furnished})
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={filters.furnishedOnly}
                    onChange={(e) => setField('furnishedOnly', e.target.checked)}
                    className="h-5 w-5 shrink-0 rounded border-line-strong text-accent accent-[#0f5c4d]"
                  />
                </label>
              )}
              {(preferenceCounts.reviewed > 0 || filters.onlyWithReviews) && (
                <label className="flex items-center justify-between gap-3 min-h-[42px] py-1 cursor-pointer">
                  <span className="min-w-0 truncate whitespace-nowrap text-sm text-ink">
                    Com avaliações{' '}
                    <span className="text-xs text-ink-subtle tabular-nums">
                      ({preferenceCounts.reviewed})
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={filters.onlyWithReviews}
                    onChange={(e) => setField('onlyWithReviews', e.target.checked)}
                    className="h-5 w-5 shrink-0 rounded border-line-strong text-accent accent-[#0f5c4d]"
                  />
                </label>
              )}
              <label className="flex items-center justify-between gap-3 min-h-[42px] py-1 cursor-pointer border-t border-line/70 pt-2">
                <span className="min-w-0 truncate whitespace-nowrap text-sm text-ink">
                  Respondem mais rápido{' '}
                  <span className="text-xs text-ink-subtle tabular-nums">
                    ({preferenceCounts.fastResponse})
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={filters.onlyFastResponse}
                  onChange={(e) => setField('onlyFastResponse', e.target.checked)}
                  className="h-5 w-5 shrink-0 rounded border-line-strong text-accent accent-[#0f5c4d]"
                />
              </label>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              Ordenar por
            </label>
            <select
              value={filters.sortBy}
              onChange={(e) => setField('sortBy', e.target.value as FilterState['sortBy'])}
              className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="recent">Mais recentes</option>
              <option value="response_asc">Respondem mais rápido</option>
              <option value="rating_desc">Melhor avaliação de moradores</option>
              <option value="price_asc">Menor valor</option>
              <option value="price_desc">Maior valor</option>
            </select>
          </div>

          {/* Cidade */}
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              Cidade
            </label>
            <select
              value={filters.city}
              onChange={(e) =>
                onChange({
                  ...filters,
                  city: e.target.value,
                  neighborhood: 'todos',
                })
              }
              className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="todas">Todas as cidades</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              Bairro
            </label>
            <select
              value={filters.neighborhood}
              onChange={(e) => setField('neighborhood', e.target.value)}
              className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="todos">Todos os bairros</option>
              {neighborhoods.map((neighborhood) => (
                <option key={neighborhood} value={neighborhood}>
                  {neighborhood}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              Imobiliária
            </label>
            <select
              value={filters.agencyId}
              onChange={(e) => setField('agencyId', e.target.value)}
              className="w-full h-11 rounded-xl border border-line-strong bg-surface px-3.5 text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            >
              <option value="todas">Todas as imobiliárias da região</option>
              {agencies.map((agency) => (
                <option key={agency.id} value={agency.id}>
                  {agency.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink mb-2">
              Tipo de imóvel
            </span>
            <div className="flex flex-wrap gap-2">
              {(['todos', ...Object.values(PropertyType)] as const).map((typeOption) => {
                const active = filters.type === typeOption;
                return (
                  <button
                    key={typeOption}
                    type="button"
                    onClick={() => setField('type', typeOption)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-accent text-white'
                        : 'bg-canvas text-ink-muted hover:text-ink border border-line'
                    }`}
                  >
                    {typeOption === 'todos' ? 'Todos' : typeOption}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink mb-2">
              Valor total mensal (aluguel + taxas)
            </span>
            <div className="flex flex-wrap gap-2">
              {priceOptions.map((option) => {
                const active = filters.maxTotalPrice === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setField('maxTotalPrice', option.value)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-accent text-white'
                        : 'bg-canvas text-ink-muted hover:text-ink border border-line'
                    }`}
                  >
                    {option.value ? `Até ${formatBRL(option.value)}` : option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-sm font-semibold text-ink mb-2">
              Quartos
            </span>
            <div className="grid grid-cols-4 gap-2">
              {BEDROOM_OPTIONS.map((count) => {
                const active = filters.minBedrooms === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setField('minBedrooms', count)}
                    className={`min-h-[44px] rounded-lg text-sm font-medium tabular-nums whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-accent text-white'
                        : 'bg-canvas text-ink-muted hover:text-ink border border-line'
                    }`}
                  >
                    {count === 0 ? 'Todos' : `${count}+`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 px-5 py-4 border-t border-line bg-surface pb-safe">
          <button
            type="button"
            onClick={onReset}
            className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-ink-muted hover:text-ink hover:bg-canvas transition-colors whitespace-nowrap shrink-0"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-accent hover:bg-accent-hover text-white text-sm font-semibold whitespace-nowrap transition-colors tabular-nums"
          >
            Ver {resultCount} {resultCount === 1 ? 'imóvel' : 'imóveis'}
          </button>
        </div>
      </div>
    </div>
  );
}
