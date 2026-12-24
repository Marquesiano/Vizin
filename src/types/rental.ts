export enum PropertyType {
  APARTMENT = 'Apartamento',
  HOUSE = 'Casa',
  STUDIO = 'Studio',
  KITNET = 'Kitnet',
  PENTHOUSE = 'Cobertura',
}

export enum ResidentStatus {
  CURRENT = 'Morador atual',
  FORMER = 'Ex-morador',
  VISITED = 'Visitou o imóvel',
}

export enum AppTab {
  EXPLORE = 'explorar',
  AGENCIES = 'imobiliarias',
  SAVED = 'salvos',
  NEIGHBORHOODS = 'bairros',
}

export interface Agency {
  id: string;
  name: string;
  creci: string;
  neighborhoods: string[];
  phone: string;
  whatsapp?: string;
  email: string;
  address: string;
  responseTime: string;
  description: string;
  websiteUrl?: string;
  isPartner?: boolean;
}

export interface AgencyReply {
  authorName: string;
  message: string;
  createdAt: string;
}

export type ReputationGateIntent = 'reply' | 'pin' | 'edit' | 'claim';

export interface AgencyClaimRequest {
  id: string;
  agencyId: string;
  agencyName: string;
  contactName: string;
  contactInfo: string;
  intent: ReputationGateIntent;
  createdAt: string;
}

export interface ReviewCategoryScores {
  silence: number;
  light: number;
  maintenance: number;
  location: number;
  agencyService: number;
}

export interface ResidentReview {
  id: string;
  propertyId: string;
  authorName: string;
  status: ResidentStatus;
  stayDuration: string;
  rating: number;
  categories: ReviewCategoryScores;
  pros: string;
  cons: string;
  comment: string;
  createdAt: string;
  isUserCreated?: boolean;
  targetType?: 'property' | 'agency';
  agencyId?: string;
  agencyReply?: AgencyReply;
  pinnedByAgency?: boolean;
}

export interface AgencyQuickRating {
  agencyKey: string;
  agencyName: string;
  rating: number;
  updatedAt: string;
}

export interface NeighborhoodQuickRating {
  neighborhoodKey: string;
  neighborhoodName: string;
  city: string;
  rating?: number;
  danger?: number;
  quiet?: number;
  updatedAt: string;
}

export interface RatingAggregate {
  average: number;
  count: number;
  userRating: number | null;
}

export interface NeighborhoodRatingAggregate extends RatingAggregate {
  dangerAverage: number;
  dangerCount: number;
  userDanger: number | null;
  quietAverage: number;
  quietCount: number;
  userQuiet: number | null;
}

export interface NeighborhoodCheckVote {
  id: string;
  neighborhoodKey: string;
  neighborhoodName: string;
  city: string;
  isDangerous: boolean;
  isNoisy: boolean;
  dangerReason?: string;
  noisyPattern?: string;
  streetName?: string;
  createdAt: string;
}

export type NeighborhoodSentiment = 'good' | 'noisy' | 'bad' | 'mixed' | 'unrated';

export interface NeighborhoodSummary {
  sentiment: NeighborhoodSentiment;
  goodCount: number;
  noisyCount: number;
  badCount: number;
  dangerYes: number;
  dangerNo: number;
  noisyYes: number;
  noisyNo: number;
  totalVotes: number;
  topDangerReason?: string;
  topNoisyPattern?: string;
  streets: string[];
  caption: string;
}

export interface PropertyPhoto {
  url: string;
  caption?: string;
}

export interface Property {
  id: string;
  agencyId: string;
  agencyNameOverride?: string;
  title: string;
  type: PropertyType;
  neighborhood: string;
  city: string;
  streetHint: string;
  rent: number;
  condoFee: number;
  iptu: number;
  areaSqm: number;
  bedrooms: number;
  bathrooms: number;
  parkingSpots: number;
  floor?: number;
  furnished: boolean;
  petFriendly: boolean;
  imageUrl: string;
  imageAlt: string;
  images: PropertyPhoto[];
  sourceUrl?: string;
  sourceLabel?: string;
  contactPhone?: string;
  whatsappUrl?: string;
  isUserCreated?: boolean;
  isLive?: boolean;
  purpose?: 'rent' | 'sale';
  description: string;
  highlights: string[];
  availableSince: string;
  lat: number;
  lng: number;
}

export interface RegionSelection {
  label: string;
  lat: number;
  lng: number;
  radiusKm: number;
}

export interface RegionPreset {
  id: string;
  label: string;
  state: string;
  lat: number;
  lng: number;
}

export interface ReviewSummary {
  count: number;
  average: number;
  categories: ReviewCategoryScores;
}

export interface FilterState {
  search: string;
  purpose: 'todos' | 'rent' | 'sale';
  city: string;
  type: PropertyType | 'todos';
  agencyId: string;
  neighborhood: string;
  maxTotalPrice: number | null;
  minBedrooms: number;
  petOnly: boolean;
  furnishedOnly: boolean;
  onlyWithReviews: boolean;
  onlyFastResponse: boolean;
  sortBy: 'recent' | 'price_asc' | 'price_desc' | 'rating_desc' | 'response_asc';
}

export interface PropertyEngagement {
  views: number;
  noReplyReports: number;
  userReportedNoReply?: boolean;
  likes?: number;
  dislikes?: number;
  userReaction?: 'like' | 'dislike' | null;
}

export interface VisitRequest {
  id: string;
  propertyId: string;
  agencyId: string;
  name: string;
  phone: string;
  preferredPeriod: 'Manhã' | 'Tarde' | 'Sábado';
  message: string;
  createdAt: string;
}
