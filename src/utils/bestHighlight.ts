import { Property, PropertyType, ReviewSummary } from '../types/rental';
import { formatBRL, formatRating, getTotalMonthly } from './storage';

export interface BestPropertyHighlight {
  mode: 'price' | 'rating';
  kicker: string;
  description: string;
}

function getPropertyNoun(property: Property): string {
  switch (property.type) {
    case PropertyType.HOUSE:
      return 'Uma casa';
    case PropertyType.STUDIO:
      return 'Um studio';
    case PropertyType.KITNET:
      return 'Uma kitnet';
    case PropertyType.PENTHOUSE:
      return 'Uma cobertura';
    default:
      return 'Um apartamento';
  }
}

function pickLocationPhrase(property: Property): string {
  const lowerHighlights = property.highlights.map((h) => h.toLowerCase()).join(' ');
  if (lowerHighlights.includes('praia') || lowerHighlights.includes('mar')) {
    return 'perto da praia';
  }
  if (lowerHighlights.includes('centro') || lowerHighlights.includes('perto de tudo')) {
    return 'localização central prática';
  }
  if (lowerHighlights.includes('univali') || lowerHighlights.includes('br-101')) {
    return 'fácil acesso e ótimo ponto';
  }
  if (lowerHighlights.includes('silenc') || lowerHighlights.includes('calma') || lowerHighlights.includes('arboriz')) {
    return 'rua tranquila e bem localizada';
  }
  if (property.neighborhood) {
    return `ótima localização no ${property.neighborhood}`;
  }
  return 'ótima localização';
}

export function buildBestHighlight(
  property: Property,
  pool: Property[],
  mode: 'price' | 'rating',
  summary: ReviewSummary | undefined,
  likedCount: number,
  rank: number,
): BestPropertyHighlight {
  const noun = getPropertyNoun(property);
  const priceText = formatBRL(property.rent);
  const locationPhrase = pickLocationPhrase(property);

  const samePurposePool = pool.filter((p) => (p.purpose ?? 'rent') === (property.purpose ?? 'rent'));
  const referencePool = samePurposePool.length >= 2 ? samePurposePool : pool;

  const avgTotal =
    referencePool.length > 0
      ? referencePool.reduce((acc, p) => acc + getTotalMonthly(p), 0) / referencePool.length
      : getTotalMonthly(property);
  const currentTotal = getTotalMonthly(property);
  const diff = Math.round(avgTotal - currentTotal);
  const pctBelow = avgTotal > 0 ? Math.round((diff / avgTotal) * 100) : 0;

  if (mode === 'price') {
    const extras: string[] = [];
    if (property.purpose !== 'sale' && property.condoFee === 0 && !property.isLive) {
      extras.push('sem condomínio');
    } else if (property.furnished) {
      extras.push('já mobiliado');
    } else if (property.areaSqm >= 80) {
      extras.push(`${property.areaSqm} m² de espaço`);
    }

    const kicker =
      pctBelow >= 8
        ? `${pctBelow}% abaixo da média`
        : rank <= 3
          ? 'Um dos melhores valores'
          : 'Bom custo-benefício';

    const valueClause =
      pctBelow >= 12
        ? 'valor bem abaixo da média da região'
        : pctBelow >= 4
          ? 'valor competitivo para a região'
          : 'preço entre os menores disponíveis';

    const extraText = extras.length > 0 ? `, ${extras[0]}` : '';

    return {
      mode: 'price',
      kicker,
      description: `${noun} de ${priceText}${extraText} — ${valueClause} e ${locationPhrase}.`,
    };
  }

  // Rating mode ("Melhores Avaliações")
  const hasRealReviews = (summary?.count ?? 0) > 0 && (summary?.average ?? 0) > 0;
  const ratingStr = hasRealReviews ? formatRating(summary!.average) : '';

  if (likedCount > 0) {
    return {
      mode: 'rating',
      kicker: hasRealReviews ? `Nota ${ratingStr} · Recomendado` : 'Bem recomendado',
      description: `${noun} de ${priceText} com ${locationPhrase} — ${likedCount} ${
        likedCount === 1 ? 'pessoa já recomendou' : 'pessoas já recomendaram'
      } o custo-benefício.`,
    };
  }

  if (hasRealReviews) {
    return {
      mode: 'rating',
      kicker: `Nota ${ratingStr} · Destaque`,
      description: `${noun} bem avaliado (${ratingStr}/5) com ${locationPhrase} e bom retorno de quem acompanha o anúncio.`,
    };
  }

  const standoutHighlight = property.highlights[0]?.toLowerCase();
  const detailText = standoutHighlight
    ? `com destaque para ${standoutHighlight}`
    : `com ${property.areaSqm > 0 ? `${property.areaSqm} m²` : 'boa planta'}`;

  return {
    mode: 'rating',
    kicker: rank <= 3 ? 'Destaque da região' : 'Ótima opção',
    description: `${noun} de ${priceText} ${detailText} e ${locationPhrase} — vale conferir antes que saia do ar.`,
  };
}
