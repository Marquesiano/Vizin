import { useState } from 'react';
import { Award, Handshake, KeyRound, Sparkles, Zap } from 'lucide-react';
import { Agency } from '../types/rental';
import { isFastResponseAgency } from '../utils/storage';

export type AgencyBadgeId =
  | 'fast_reply'
  | 'good_deals'
  | 'fast_rent'
  | 'good_reputation';

export interface AgencyBadgeDef {
  id: AgencyBadgeId;
  label: string;
  description: string;
  icon: typeof Zap;
  chipClass: string;
  iconClass: string;
  activeClass: string;
}

export const AGENCY_BADGE_DEFS: AgencyBadgeDef[] = [
  {
    id: 'fast_reply',
    label: 'Responde Rápido',
    description: 'Retorna pelo WhatsApp ou em até 4 horas.',
    icon: Zap,
    chipClass:
      'bg-[#e4f3ed] text-[#0c5646] border-[#9fd0c0] shadow-[0_1px_2px_rgba(12,86,70,0.08)]',
    iconClass: 'text-[#0c5646]',
    activeClass: 'ring-2 ring-[#0c5646]/25 border-[#0c5646]/50',
  },
  {
    id: 'good_deals',
    label: 'Boas Negociações',
    description: 'Condições transparentes e boa avaliação em negociações.',
    icon: Handshake,
    chipClass:
      'bg-[#eaf0fb] text-[#1e4682] border-[#b7cbe9] shadow-[0_1px_2px_rgba(30,70,130,0.08)]',
    iconClass: 'text-[#1e4682]',
    activeClass: 'ring-2 ring-[#1e4682]/25 border-[#1e4682]/50',
  },
  {
    id: 'fast_rent',
    label: 'Aluga Rápido',
    description: 'Carteira ativa com alta procura e agilidade na locação.',
    icon: KeyRound,
    chipClass:
      'bg-[#fbf1e3] text-[#8d4c05] border-[#e6c896] shadow-[0_1px_2px_rgba(141,76,5,0.08)]',
    iconClass: 'text-[#b46409]',
    activeClass: 'ring-2 ring-[#8d4c05]/25 border-[#8d4c05]/50',
  },
  {
    id: 'good_reputation',
    label: 'Excelente Reputação',
    description: 'Nota média 4,0 ou maior nas avaliações de moradores.',
    icon: Award,
    chipClass:
      'bg-[#f2ecf9] text-[#552d85] border-[#cdbce3] shadow-[0_1px_2px_rgba(85,45,133,0.08)]',
    iconClass: 'text-[#6d3ca6]',
    activeClass: 'ring-2 ring-[#552d85]/25 border-[#552d85]/50',
  },
];

export const AGENCY_BADGE_MAP: Record<AgencyBadgeId, AgencyBadgeDef> =
  AGENCY_BADGE_DEFS.reduce(
    (acc, def) => {
      acc[def.id] = def;
      return acc;
    },
    {} as Record<AgencyBadgeId, AgencyBadgeDef>,
  );

export function computeAgencyBadges(
  agency: Agency,
  stats: {
    propertyCount: number;
    rentCount?: number;
    reviewCount: number;
    avgService: number;
    avgOverall: number;
    hasTransparentFees?: boolean;
  },
): AgencyBadgeId[] {
  const badges: AgencyBadgeId[] = [];

  if (isFastResponseAgency(agency, stats)) {
    badges.push('fast_reply');
  }

  if (
    (stats.reviewCount > 0 && stats.avgService >= 4.0) ||
    Boolean(agency.isPartner) ||
    Boolean(stats.hasTransparentFees && agency.whatsapp)
  ) {
    badges.push('good_deals');
  }

  if (
    (stats.rentCount ?? 0) >= 2 ||
    (stats.propertyCount >= 3 && Boolean(agency.whatsapp))
  ) {
    badges.push('fast_rent');
  }

  if (stats.reviewCount > 0 && stats.avgOverall >= 4.0) {
    badges.push('good_reputation');
  }

  return badges;
}

export function AgencyBadgeChips({
  badges,
  compact = false,
}: {
  badges: AgencyBadgeId[];
  compact?: boolean;
}) {
  if (badges.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {badges.map((id) => {
        const def = AGENCY_BADGE_MAP[id];
        if (!def) return null;
        const Icon = def.icon;
        return (
          <span
            key={id}
            className={`inline-flex items-center gap-1 rounded-md border font-semibold whitespace-nowrap leading-none ${
              def.chipClass
            } ${compact ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1 text-[11px]'}`}
          >
            <Icon
              className={`${def.iconClass} shrink-0 ${compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}`}
              strokeWidth={2.2}
              aria-hidden="true"
            />
            <span>{def.label}</span>
          </span>
        );
      })}
    </div>
  );
}

export function BadgesShowcaseStrip() {
  const [selectedId, setSelectedId] = useState<AgencyBadgeId | null>(null);

  return (
    <div className="space-y-1.5 -mt-1">
      <p className="inline-flex items-center gap-1 font-display text-[11px] font-bold tracking-tight text-ink pl-0.5">
        <Sparkles className="h-3 w-3 text-[#d9820b] shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>Super Selos</span>
      </p>
      <div className="flex flex-col items-start gap-1">
        {AGENCY_BADGE_DEFS.map((def) => {
          const Icon = def.icon;
          const isSelected = selectedId === def.id;
          return (
            <div key={def.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() =>
                  setSelectedId((prev) => (prev === def.id ? null : def.id))
                }
                aria-pressed={isSelected}
                className={`inline-flex h-[24px] items-center gap-1 rounded-md border px-2 text-[10.5px] font-medium whitespace-nowrap transition-all active:scale-[0.97] ${
                  isSelected
                    ? `${def.chipClass} shadow-none`
                    : 'border-line/90 bg-surface/75 text-ink-muted hover:border-line-strong hover:text-ink hover:bg-surface'
                }`}
              >
                <Icon
                  className={`h-2.5 w-2.5 shrink-0 ${def.iconClass} ${
                    isSelected ? 'opacity-100' : 'opacity-80'
                  }`}
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
                <span>{def.label}</span>
              </button>
              {isSelected && (
                <p className="view-enter-fade text-[11px] text-ink-muted pl-0.5 leading-snug">
                  {def.description}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
