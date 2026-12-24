import {
  Agency,
  AgencyClaimRequest,
  AgencyQuickRating,
  NeighborhoodCheckVote,
  NeighborhoodQuickRating,
  NeighborhoodRatingAggregate,
  NeighborhoodSentiment,
  NeighborhoodSummary,
  Property,
  PropertyEngagement,
  PropertyPhoto,
  RatingAggregate,
  RegionSelection,
  ResidentReview,
  ReviewSummary,
  VisitRequest,
} from '../types/rental';
import { DEFAULT_REGION } from '../data/catalog';

const STORAGE_KEYS = {
  reviews: 'vizin_user_reviews_v1',
  saved: 'vizin_saved_properties_v1',
  visits: 'vizin_visit_requests_v1',
  region: 'vizin_selected_region_v1',
  userProperties: 'vizin_user_properties_v1',
  extraPhotos: 'vizin_extra_photos_v1',
  agencyClaims: 'vizin_agency_claims_v1',
  engagement: 'vizin_property_engagement_v1',
  agencyRatings: 'vizin_agency_ratings_v1',
  neighborhoodRatings: 'vizin_neighborhood_ratings_v1',
  neighborhoodChecks: 'vizin_neighborhood_checks_v1',
} as const;

export function loadUserReviews(): ResidentReview[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.reviews);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserReviews(reviews: ResidentReview[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.reviews, JSON.stringify(reviews));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadAgencyQuickRatings(): Record<string, AgencyQuickRating> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.agencyRatings);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveAgencyQuickRatings(
  map: Record<string, AgencyQuickRating>,
): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.agencyRatings, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadNeighborhoodRatings(): Record<string, NeighborhoodQuickRating> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.neighborhoodRatings);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveNeighborhoodRatings(
  map: Record<string, NeighborhoodQuickRating>,
): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.neighborhoodRatings, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadNeighborhoodChecks(): NeighborhoodCheckVote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.neighborhoodChecks);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is NeighborhoodCheckVote =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.neighborhoodName === 'string' &&
        typeof item.city === 'string' &&
        typeof item.isDangerous === 'boolean' &&
        typeof item.isNoisy === 'boolean',
    );
  } catch {
    return [];
  }
}

export function saveNeighborhoodChecks(votes: NeighborhoodCheckVote[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.neighborhoodChecks, JSON.stringify(votes));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function pickTopEntry(counts: Map<string, number>): string | undefined {
  let bestKey: string | undefined;
  let bestCount = 0;
  for (const [k, v] of counts.entries()) {
    if (v > bestCount) {
      bestKey = k;
      bestCount = v;
    }
  }
  return bestKey;
}

function formatStreetNote(streets: string[]): string {
  if (streets.length === 0) return '';
  if (streets.length === 1) return `Atenção na ${streets[0]}.`;
  if (streets.length === 2) return `Atenção em: ${streets[0]} e ${streets[1]}.`;
  return `Atenção em: ${streets[0]}, ${streets[1]} e mais ${streets.length - 2}.`;
}

function formatDangerReasonPhrase(reason?: string): string | undefined {
  if (!reason) return undefined;
  return reason.charAt(0).toLowerCase() + reason.slice(1);
}

function formatNoisePatternPhrase(pattern?: string): string | undefined {
  if (!pattern) return undefined;
  const lower = pattern.toLowerCase();
  if (lower.includes('isolados')) return 'casos isolados de barulho';
  if (lower.includes('tempo todo')) return 'barulho o tempo todo';
  if (lower.includes('períodos') || lower.includes('periodos')) return 'barulho só em alguns períodos';
  return `barulho (${lower})`;
}

export function computeNeighborhoodSummary(
  city: string,
  neighborhoodName: string,
  votes: NeighborhoodCheckVote[],
  properties: Property[],
  fallbackProperties: Property[],
  allReviews: ResidentReview[],
  legacyRatings: Record<string, NeighborhoodQuickRating>,
): NeighborhoodSummary {
  const key = getNeighborhoodRatingKey(city, neighborhoodName);
  let dangerYes = 0;
  let dangerNo = 0;
  let noisyYes = 0;
  let noisyNo = 0;
  let goodCount = 0;
  let noisyCount = 0;
  let badCount = 0;
  let totalVotes = 0;

  const dangerReasons = new Map<string, number>();
  const noisyPatterns = new Map<string, number>();
  const streetSeen = new Set<string>();
  const streets: string[] = [];

  for (let i = votes.length - 1; i >= 0; i--) {
    const vote = votes[i];
    const voteKey =
      vote.neighborhoodKey === key
        ? vote.neighborhoodKey
        : getNeighborhoodRatingKey(vote.city || '', vote.neighborhoodName || '');
    if (voteKey !== key) continue;
    totalVotes += 1;

    if (vote.isDangerous) {
      dangerYes += 1;
      badCount += 1;
    } else if (vote.isNoisy) {
      dangerNo += 1;
      noisyCount += 1;
    } else {
      dangerNo += 1;
      goodCount += 1;
    }

    if (vote.isNoisy) noisyYes += 1;
    else noisyNo += 1;

    if (vote.dangerReason?.trim()) {
      const r = vote.dangerReason.trim();
      dangerReasons.set(r, (dangerReasons.get(r) ?? 0) + 1);
    }
    if (vote.noisyPattern?.trim()) {
      const p = vote.noisyPattern.trim();
      noisyPatterns.set(p, (noisyPatterns.get(p) ?? 0) + 1);
    }
    if (vote.streetName?.trim()) {
      const s = vote.streetName.trim();
      const sNorm = s.toLowerCase();
      if (!streetSeen.has(sNorm)) {
        streetSeen.add(sNorm);
        streets.push(s);
      }
    }
  }

  // Incorporate any legacy quick ratings saved earlier
  const legacy = legacyRatings[key];
  if (legacy) {
    if (typeof legacy.danger === 'number' && legacy.danger >= 4) {
      dangerYes += 1;
      badCount += 1;
      totalVotes += 1;
    } else if (typeof legacy.quiet === 'number' && legacy.quiet <= 2) {
      noisyYes += 1;
      noisyCount += 1;
      totalVotes += 1;
    } else if (typeof legacy.rating === 'number') {
      totalVotes += 1;
      if (legacy.rating >= 4) goodCount += 1;
      else if (legacy.rating <= 2) badCount += 1;
      else noisyCount += 1;
    }
  }

  // Incorporate property reviews tied to this neighborhood
  const propById = new Map<string, Property>();
  for (const p of fallbackProperties) propById.set(p.id, p);
  for (const p of properties) propById.set(p.id, p);
  for (const review of allReviews) {
    if (review.targetType === 'agency') continue;
    const property = propById.get(review.propertyId);
    if (!property) continue;
    if (getNeighborhoodRatingKey(property.city, property.neighborhood) !== key) continue;
    totalVotes += 1;
    if (review.rating >= 4) goodCount += 1;
    else if (review.rating <= 2) badCount += 1;
    else noisyCount += 1;
  }

  // Strict majority decides predominant color; ties become light/mixed
  let sentiment: NeighborhoodSentiment = 'unrated';
  if (totalVotes > 0) {
    const maxCount = Math.max(goodCount, noisyCount, badCount);
    const winners: NeighborhoodSentiment[] = [];
    if (maxCount > 0) {
      if (goodCount === maxCount) winners.push('good');
      if (noisyCount === maxCount) winners.push('noisy');
      if (badCount === maxCount) winners.push('bad');
    }
    sentiment = winners.length === 1 ? winners[0] : winners.length > 1 ? 'mixed' : 'unrated';
  }

  const topDangerReason = pickTopEntry(dangerReasons);
  const topNoisyPattern = pickTopEntry(noisyPatterns);
  const dangerPhrase = formatDangerReasonPhrase(topDangerReason);
  const noisePhrase = formatNoisePatternPhrase(topNoisyPattern);
  const streetNote = formatStreetNote(streets);

  let caption = `Ainda não há avaliações registradas sobre o bairro ${neighborhoodName}.`;
  if (sentiment === 'good') {
    const extra = streetNote ? ` ${streetNote}` : '';
    caption = `${neighborhoodName} tem maioria de elogios — descrito como seguro e tranquilo.${extra}`;
  } else if (sentiment === 'noisy') {
    const detail = noisePhrase ? ` (${noisePhrase})` : '';
    const extra = streetNote ? ` ${streetNote}` : '';
    caption = `${neighborhoodName} é visto como seguro, mas com relatos de barulho${detail}.${extra}`;
  } else if (sentiment === 'bad') {
    const parts: string[] = [];
    if (dangerPhrase) parts.push(dangerPhrase);
    if (noisePhrase) parts.push(noisePhrase);
    const extra = streetNote ? ` ${streetNote}` : '';
    if (parts.length > 0) {
      caption = `${neighborhoodName} tem alertas pontuais — relatos citam ${parts.join(' e ')}.${extra}`;
    } else if (dangerYes > 0 && noisyYes > 0) {
      caption = `${neighborhoodName} recebeu alertas de perigo e barulho.${extra}`;
    } else {
      caption = `${neighborhoodName} recebeu maioria de alertas de segurança.${extra}`;
    }
  } else if (sentiment === 'mixed') {
    const parts: string[] = [];
    if (dangerPhrase) parts.push(dangerPhrase);
    if (noisePhrase) parts.push(noisePhrase);
    const detail = parts.length > 0 ? ` — relatos citam ${parts.join(' e ')}` : ' — recebeu avaliações variadas';
    const extra = streetNote ? ` ${streetNote}` : '';
    caption = `${neighborhoodName} divide opiniões${detail}.${extra}`;
  }

  return {
    sentiment,
    goodCount,
    noisyCount,
    badCount,
    dangerYes,
    dangerNo,
    noisyYes,
    noisyNo,
    totalVotes,
    topDangerReason,
    topNoisyPattern,
    streets,
    caption,
  };
}

export function getAgencyRatingKey(
  agencyId: string,
  agencyNameOverride?: string,
): string {
  const override = agencyNameOverride?.trim();
  if (override) {
    return `custom:${override
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')}`;
  }
  return agencyId;
}

export function getNeighborhoodRatingKey(city: string, neighborhood: string): string {
  const cityKey = normalizeCityName(city);
  const nbKey = neighborhood
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\bnossa senhora\b/g, 'n. sra.')
    .replace(/\b1[º°o]\s+de\s+maio\b/g, 'primeiro de maio')
    .replace(/^jardim maluche$/, 'maluche')
    .replace(/^balneario pereque$/, 'pereque');
  return `${cityKey}::${nbKey}`;
}

export function computeAgencyRatingAggregate(
  agencyKey: string,
  agencyId: string,
  allProperties: Property[],
  fallbackProperties: Property[],
  allReviews: ResidentReview[],
  quickRatings: Record<string, AgencyQuickRating>,
): RatingAggregate {
  let sum = 0;
  let count = 0;

  if (!agencyKey.startsWith('custom:')) {
    const propertyIds = new Set<string>();
    for (const p of allProperties) {
      if (p.agencyId === agencyId && !p.agencyNameOverride) propertyIds.add(p.id);
    }
    for (const p of fallbackProperties) {
      if (p.agencyId === agencyId && !p.agencyNameOverride) propertyIds.add(p.id);
    }
    for (const review of allReviews) {
      const matchesAgency =
        review.agencyId === agencyId ||
        review.propertyId === `agency:${agencyId}` ||
        propertyIds.has(review.propertyId);
      if (matchesAgency) {
        const score = review.categories?.agencyService || review.rating;
        if (score >= 1 && score <= 5) {
          sum += score;
          count += 1;
        }
      }
    }
  }

  const userEntry = quickRatings[agencyKey];
  const userRating =
    userEntry && userEntry.rating >= 1 && userEntry.rating <= 5
      ? userEntry.rating
      : null;

  if (userRating !== null) {
    sum += userRating;
    count += 1;
  }

  return {
    average: count > 0 ? sum / count : 0,
    count,
    userRating,
  };
}

export function computeNeighborhoodRatingAggregate(
  city: string,
  neighborhood: string,
  allProperties: Property[],
  fallbackProperties: Property[],
  allReviews: ResidentReview[],
  quickRatings: Record<string, NeighborhoodQuickRating>,
): NeighborhoodRatingAggregate {
  const key = getNeighborhoodRatingKey(city, neighborhood);
  const propById = new Map<string, Property>();
  for (const p of fallbackProperties) propById.set(p.id, p);
  for (const p of allProperties) propById.set(p.id, p);

  let sum = 0;
  let count = 0;
  let quietSum = 0;
  let quietCount = 0;
  let dangerSum = 0;
  let dangerCount = 0;

  for (const review of allReviews) {
    if (review.targetType === 'agency') continue;
    const property = propById.get(review.propertyId);
    if (!property) continue;
    if (getNeighborhoodRatingKey(property.city, property.neighborhood) === key) {
      if (review.rating >= 1 && review.rating <= 5) {
        sum += review.rating;
        count += 1;
      }
      const silence = review.categories?.silence;
      if (typeof silence === 'number' && silence >= 1 && silence <= 5) {
        quietSum += silence;
        quietCount += 1;
      }
    }
  }

  const userEntry = quickRatings[key];
  const userRating =
    userEntry && typeof userEntry.rating === 'number' && userEntry.rating >= 1 && userEntry.rating <= 5
      ? userEntry.rating
      : null;
  const userQuiet =
    userEntry && typeof userEntry.quiet === 'number' && userEntry.quiet >= 1 && userEntry.quiet <= 5
      ? userEntry.quiet
      : null;
  const userDanger =
    userEntry && typeof userEntry.danger === 'number' && userEntry.danger >= 1 && userEntry.danger <= 5
      ? userEntry.danger
      : null;

  if (userRating !== null) {
    sum += userRating;
    count += 1;
  }
  if (userQuiet !== null) {
    quietSum += userQuiet;
    quietCount += 1;
  }
  if (userDanger !== null) {
    dangerSum += userDanger;
    dangerCount += 1;
  }

  return {
    average: count > 0 ? sum / count : 0,
    count,
    userRating,
    quietAverage: quietCount > 0 ? quietSum / quietCount : 0,
    quietCount,
    userQuiet,
    dangerAverage: dangerCount > 0 ? dangerSum / dangerCount : 0,
    dangerCount,
    userDanger,
  };
}

export function loadSavedIds(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.saved);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedIds(ids: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadVisitRequests(): VisitRequest[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.visits);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVisitRequests(requests: VisitRequest[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.visits, JSON.stringify(requests));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadAgencyClaims(): AgencyClaimRequest[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.agencyClaims);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAgencyClaims(claims: AgencyClaimRequest[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.agencyClaims, JSON.stringify(claims));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadPropertyEngagement(): Record<string, PropertyEngagement> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.engagement);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function savePropertyEngagement(
  map: Record<string, PropertyEngagement>,
): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.engagement, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatRating(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export function formatDatePT(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('pt-BR', {
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function getTotalMonthly(property: Property): number {
  if (property.purpose === 'sale') return property.rent;
  return property.rent + property.condoFee + property.iptu;
}

export function normalizeCityName(name: string): string {
  return name
    .split(',')[0]
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function computeReviewSummary(reviews: ResidentReview[]): ReviewSummary {
  if (reviews.length === 0) {
    return {
      count: 0,
      average: 0,
      categories: {
        silence: 0,
        light: 0,
        maintenance: 0,
        location: 0,
        agencyService: 0,
      },
    };
  }

  const count = reviews.length;
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / count;
  const categories = {
    silence: reviews.reduce((sum, r) => sum + r.categories.silence, 0) / count,
    light: reviews.reduce((sum, r) => sum + r.categories.light, 0) / count,
    maintenance: reviews.reduce((sum, r) => sum + r.categories.maintenance, 0) / count,
    location: reviews.reduce((sum, r) => sum + r.categories.location, 0) / count,
    agencyService: reviews.reduce((sum, r) => sum + r.categories.agencyService, 0) / count,
  };

  return { count, average, categories };
}

export function computeAgencyStats(
  agency: Agency,
  properties: Property[],
  allReviews: ResidentReview[],
) {
  const agencyProperties = properties.filter((p) => p.agencyId === agency.id);
  const propertyIds = new Set(agencyProperties.map((p) => p.id));
  const agencyReviews = allReviews.filter((r) => propertyIds.has(r.propertyId));
  const avgService =
    agencyReviews.length > 0
      ? agencyReviews.reduce((sum, r) => sum + r.categories.agencyService, 0) /
        agencyReviews.length
      : 0;
  const avgOverall =
    agencyReviews.length > 0
      ? agencyReviews.reduce((sum, r) => sum + r.rating, 0) / agencyReviews.length
      : 0;

  const rentCount = agencyProperties.filter(
    (p) => (p.purpose ?? 'rent') !== 'sale',
  ).length;
  const hasTransparentFees = agencyProperties.some(
    (p) => p.condoFee > 0 || p.iptu > 0,
  );

  return {
    propertyCount: agencyProperties.length,
    rentCount,
    reviewCount: agencyReviews.length,
    avgService,
    avgOverall,
    hasTransparentFees,
    hasOfficialReply: agencyReviews.some((r) => Boolean(r.agencyReply)),
  };
}

export function parseAgencyResponseHours(responseTime: string): number | null {
  const lower = responseTime.toLowerCase();
  const hourMatch = lower.match(/(\d+)\s*h/);
  if (hourMatch) {
    const hours = Number(hourMatch[1]);
    return Number.isFinite(hours) ? hours : null;
  }
  if (lower.includes('mesmo dia')) return 8;
  if (lower.includes('whatsapp')) return 4;
  return null;
}

export function isFastResponseAgency(
  agency: Agency,
  stats: { reviewCount: number; avgService: number },
): boolean {
  const hours = parseAgencyResponseHours(agency.responseTime);
  if (hours !== null && hours <= 4) return true;
  if (agency.whatsapp) return true;
  return stats.reviewCount > 0 && stats.avgService >= 4;
}

export function getAgencyResponseRank(
  agency: Agency,
  stats: { reviewCount: number; avgService: number },
): number {
  const parsedHours = parseAgencyResponseHours(agency.responseTime);
  let score = parsedHours ?? (agency.whatsapp ? 5 : 10);
  if (agency.isPartner) score -= 1.5;
  if (stats.reviewCount > 0) {
    score += (5 - stats.avgService) * 1.2;
  }
  return score;
}

export function isRespondingAgency(
  agency: Agency,
  stats: { hasOfficialReply: boolean },
): boolean {
  return Boolean(agency.isPartner || stats.hasOfficialReply);
}

export function loadRegion(): RegionSelection {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.region);
    if (!raw) return DEFAULT_REGION;
    const parsed = JSON.parse(raw) as Partial<RegionSelection>;
    if (
      typeof parsed.label === 'string' &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      typeof parsed.radiusKm === 'number' &&
      Number.isFinite(parsed.lat) &&
      Number.isFinite(parsed.lng) &&
      parsed.radiusKm >= 1 &&
      parsed.radiusKm <= 100
    ) {
      return {
        label: parsed.label,
        lat: parsed.lat,
        lng: parsed.lng,
        radiusKm: parsed.radiusKm,
      };
    }
    return DEFAULT_REGION;
  } catch {
    return DEFAULT_REGION;
  }
}

export function saveRegion(region: RegionSelection): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.region, JSON.stringify(region));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function distanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function loadUserProperties(): Property[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.userProperties);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveUserProperties(properties: Property[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.userProperties, JSON.stringify(properties));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadExtraPhotos(): Record<string, PropertyPhoto[]> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.extraPhotos);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveExtraPhotos(map: Record<string, PropertyPhoto[]>): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.extraPhotos, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function compressImageFile(file: File, maxDimension = 1280, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Imagem inválida'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Não foi possível abrir a imagem'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
