import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import {
  Award,
  Check,
  ChevronDown,
  Heart,
  Home,
  Map as MapIcon,
  MapPin,
  SlidersHorizontal,
  Star,
  Tag,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  X,
} from 'lucide-react';
import { AGENCIES, DEFAULT_REGION, INITIAL_REVIEWS, PROPERTIES } from './data/catalog';
import {
  Agency,
  AgencyClaimRequest,
  AgencyQuickRating,
  AppTab,
  FilterState,
  NeighborhoodCheckVote,
  NeighborhoodQuickRating,
  Property,
  PropertyEngagement,
  PropertyPhoto,
  PropertyType,
  RegionSelection,
  ReputationGateIntent,
  ResidentReview,
  ReviewSummary,
  VisitRequest,
} from './types/rental';
import {
  compressImageFile,
  computeAgencyRatingAggregate,
  computeAgencyStats,
  computeReviewSummary,
  distanceKm,
  formatBRL,
  getAgencyRatingKey,
  getAgencyResponseRank,
  getNeighborhoodRatingKey,
  getTotalMonthly,
  isFastResponseAgency,
  isRespondingAgency,
  loadAgencyClaims,
  loadAgencyQuickRatings,
  loadExtraPhotos,
  loadNeighborhoodChecks,
  loadNeighborhoodRatings,
  loadPropertyEngagement,
  loadRegion,
  loadSavedIds,
  loadUserProperties,
  loadUserReviews,
  loadVisitRequests,
  normalizeCityName,
  saveAgencyClaims,
  saveAgencyQuickRatings,
  saveExtraPhotos,
  saveNeighborhoodChecks,
  saveNeighborhoodRatings,
  savePropertyEngagement,
  saveRegion,
  saveSavedIds,
  saveUserProperties,
  saveUserReviews,
  saveVisitRequests,
} from './utils/storage';
import { PropertyCard } from './components/PropertyCard';
import { FilterSheet } from './components/FilterSheet';
import { PropertyDetailModal } from './components/PropertyDetailModal';
import { ReviewFormModal } from './components/ReviewFormModal';
import { AgenciesView } from './components/AgenciesView';
import { SavedView } from './components/SavedView';
import { NeighborhoodsMapView } from './components/NeighborhoodsMapView';
import { QuickAgencyRatingModal } from './components/QuickAgencyRatingModal';
import { RegionSelectorModal } from './components/RegionSelectorModal';
import { ComingSoonPublishModal } from './components/ComingSoonPublishModal';
import { ReputationGateModal } from './components/ReputationGateModal';
import { SplashScreen } from './components/SplashScreen';
import {
  AgencyBadgeId,
  computeAgencyBadges,
} from './components/AgencyBadges';
import { useAnimatedMount } from './hooks/useAnimatedMount';
import { useLiveViewers } from './hooks/useLiveViewers';
import { buildBestHighlight } from './utils/bestHighlight';
import { HeaderBrandTicker } from './components/HeaderBrandTicker';

const PAGE_SIZE = 12;

const DEFAULT_FILTERS: FilterState = {
  search: '',
  purpose: 'rent',
  city: 'todas',
  type: 'todos',
  agencyId: 'todas',
  neighborhood: 'todos',
  maxTotalPrice: null,
  minBedrooms: 0,
  petOnly: false,
  furnishedOnly: false,
  onlyWithReviews: false,
  onlyFastResponse: false,
  sortBy: 'recent',
};

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: AppTab.EXPLORE, label: 'Alugar', icon: Home },
  { id: AppTab.AGENCIES, label: 'Comprar', icon: TrendingUp },
  { id: AppTab.SAVED, label: 'Salvos', icon: Heart },
  { id: AppTab.NEIGHBORHOODS, label: 'Bairros', icon: MapIcon },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.EXPLORE);
  const [tabDirection, setTabDirection] = useState<'left' | 'right' | 'none'>('none');
  const [region, setRegion] = useState<RegionSelection>(() => loadRegion());
  const [isRegionModalOpen, setIsRegionModalOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedSaleAgencyId, setSelectedSaleAgencyId] = useState<string | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [renderedPropertyId, setRenderedPropertyId] = useState<string | null>(null);
  const [reviewPropertyId, setReviewPropertyId] = useState<string | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reputationGate, setReputationGate] = useState<{
    isOpen: boolean;
    agency: Agency | null;
    intent: ReputationGateIntent;
    review: ResidentReview | null;
  }>({
    isOpen: false,
    agency: null,
    intent: 'claim',
    review: null,
  });

  const [userProperties, setUserProperties] = useState<Property[]>(() =>
    loadUserProperties(),
  );
  const [extraPhotosMap, setExtraPhotosMap] = useState<Record<string, PropertyPhoto[]>>(
    () => loadExtraPhotos(),
  );
  const [userReviews, setUserReviews] = useState<ResidentReview[]>(() =>
    loadUserReviews(),
  );
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSavedIds());
  const [visitRequests, setVisitRequests] = useState<VisitRequest[]>(() =>
    loadVisitRequests(),
  );
  const [agencyClaims, setAgencyClaims] = useState<AgencyClaimRequest[]>(() =>
    loadAgencyClaims(),
  );
  const [engagementMap, setEngagementMap] = useState<Record<string, PropertyEngagement>>(
    () => loadPropertyEngagement(),
  );
  const [agencyQuickRatings, setAgencyQuickRatings] = useState<
    Record<string, AgencyQuickRating>
  >(() => loadAgencyQuickRatings());
  const [neighborhoodRatings, setNeighborhoodRatings] = useState<
    Record<string, NeighborhoodQuickRating>
  >(() => loadNeighborhoodRatings());
  const [neighborhoodChecks, setNeighborhoodChecks] = useState<
    NeighborhoodCheckVote[]
  >(() => loadNeighborhoodChecks());
  const [agencyPrompt, setAgencyPrompt] = useState<{
    isOpen: boolean;
    promptId: number;
    agencyKey: string;
    agencyId: string;
    agencyName: string;
    initialStep: 'ask' | 'rate';
  } | null>(null);
  const promptSeqRef = useRef(0);
  const [liveAgencies, setLiveAgencies] = useState<Agency[]>([]);
  const [liveProperties, setLiveProperties] = useState<Property[]>([]);
  const [isSyncing, setIsSyncing] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [splashMinElapsed, setSplashMinElapsed] = useState(false);
  const [topTenMode, setTopTenMode] = useState<'all' | 'price' | 'rating'>('all');
  const [isTopTenMenuOpen, setIsTopTenMenuOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [, startTransition] = useTransition();
  const [priceCheckPropertyId, setPriceCheckPropertyId] = useState<string | null>(
    null,
  );
  const [renderedPriceCheckId, setRenderedPriceCheckId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef(0);

  const detailMount = useAnimatedMount(Boolean(selectedPropertyId), 100);
  const topTenMount = useAnimatedMount(isTopTenMenuOpen, 95);
  const priceCheckMount = useAnimatedMount(Boolean(priceCheckPropertyId), 85);

  useEffect(() => {
    if (selectedPropertyId) {
      setRenderedPropertyId(selectedPropertyId);
    }
  }, [selectedPropertyId]);

  useEffect(() => {
    if (priceCheckPropertyId) {
      setRenderedPriceCheckId(priceCheckPropertyId);
    }
  }, [priceCheckPropertyId]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters, region]);

  const handleSelectTopTenMode = (mode: 'all' | 'price' | 'rating') => {
    setIsTopTenMenuOpen(false);
    startTransition(() => {
      setTopTenMode(mode);
      setVisibleCount(PAGE_SIZE);
    });
  };

  const navigateToTab = (nextTab: AppTab) => {
    if (nextTab === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const prevIdx = NAV_ITEMS.findIndex((item) => item.id === activeTab);
    const nextIdx = NAV_ITEMS.findIndex((item) => item.id === nextTab);
    startTransition(() => {
      setTabDirection(nextIdx >= prevIdx ? 'right' : 'left');
      setActiveTab(nextTab);
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const loadLiveListings = async (forceRefresh = false) => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const endpoint = forceRefresh ? '/api/listings?refresh=1' : '/api/listings';
      const response = await fetch(endpoint);
      if (!response.ok) {
        throw new Error('Falha ao buscar anúncios.');
      }
      const data = (await response.json()) as {
        agencies?: Agency[];
        listings?: Property[];
        updatedAt?: string;
      };
      if (Array.isArray(data.listings) && data.listings.length > 0) {
        retryCountRef.current = 0;
        setLiveProperties(data.listings);
        if (Array.isArray(data.agencies) && data.agencies.length > 0) {
          setLiveAgencies(data.agencies);
        }
        if (forceRefresh) {
          setToast(`${data.listings.length} anúncios reais atualizados.`);
        }
      } else {
        throw new Error('Nenhum anúncio retornado pelas imobiliárias.');
      }
    } catch {
      if (retryCountRef.current < 5 && !forceRefresh) {
        retryCountRef.current += 1;
        retryTimerRef.current = window.setTimeout(() => {
          void loadLiveListings(false);
        }, 3000);
      } else {
        setSyncError(
          'Não foi possível conectar aos sites das imobiliárias agora. Exibindo anúncios de demonstração.',
        );
      }
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    void loadLiveListings(false);
    const minTimer = window.setTimeout(() => setSplashMinElapsed(true), 4200);
    const maxTimer = window.setTimeout(() => setShowSplash(false), 7500);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (splashMinElapsed && !isSyncing) {
      setShowSplash(false);
    }
  }, [splashMinElapsed, isSyncing]);

  useEffect(() => {
    saveRegion(region);
  }, [region]);

  useEffect(() => {
    saveUserProperties(userProperties);
  }, [userProperties]);

  useEffect(() => {
    saveExtraPhotos(extraPhotosMap);
  }, [extraPhotosMap]);

  useEffect(() => {
    saveUserReviews(userReviews);
  }, [userReviews]);

  useEffect(() => {
    saveSavedIds(savedIds);
  }, [savedIds]);

  useEffect(() => {
    saveVisitRequests(visitRequests);
  }, [visitRequests]);

  useEffect(() => {
    saveAgencyClaims(agencyClaims);
  }, [agencyClaims]);

  useEffect(() => {
    savePropertyEngagement(engagementMap);
  }, [engagementMap]);

  useEffect(() => {
    saveAgencyQuickRatings(agencyQuickRatings);
  }, [agencyQuickRatings]);

  useEffect(() => {
    saveNeighborhoodRatings(neighborhoodRatings);
  }, [neighborhoodRatings]);

  useEffect(() => {
    saveNeighborhoodChecks(neighborhoodChecks);
  }, [neighborhoodChecks]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (priceCheckPropertyId) {
        // Blocking prompt: user must select one of the options
        return;
      }
      if (agencyPrompt?.isOpen) {
        // Blocking prompt: user must answer Sim or Não
        return;
      }
      if (reputationGate.isOpen) {
        setReputationGate((prev) => ({ ...prev, isOpen: false }));
      } else if (isAddListingOpen) {
        setIsAddListingOpen(false);
      } else if (isReviewModalOpen) {
        setIsReviewModalOpen(false);
      } else if (isRegionModalOpen) {
        setIsRegionModalOpen(false);
      } else if (isFilterOpen) {
        setIsFilterOpen(false);
      } else if (isTopTenMenuOpen) {
        setIsTopTenMenuOpen(false);
      } else if (selectedPropertyId) {
        const closingId = selectedPropertyId;
        setSelectedPropertyId(null);
        setRenderedPriceCheckId(closingId);
        setPriceCheckPropertyId(closingId);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    agencyPrompt,
    reputationGate.isOpen,
    isAddListingOpen,
    isReviewModalOpen,
    isRegionModalOpen,
    isFilterOpen,
    priceCheckPropertyId,
    isTopTenMenuOpen,
    selectedPropertyId,
  ]);

  const activeAgencies = useMemo(
    () => (liveAgencies.length > 0 ? liveAgencies : AGENCIES),
    [liveAgencies],
  );

  const agencyMap = useMemo(
    () => new Map(activeAgencies.map((agency) => [agency.id, agency])),
    [activeAgencies],
  );

  const baseProperties = useMemo(
    () => (liveProperties.length > 0 ? liveProperties : PROPERTIES),
    [liveProperties],
  );

  const allProperties = useMemo(() => {
    const combined = [...userProperties, ...baseProperties];
    return combined.map((property) => {
      const extras = extraPhotosMap[property.id];
      if (!extras || extras.length === 0) return property;
      return {
        ...property,
        images: [...property.images, ...extras],
      };
    });
  }, [userProperties, baseProperties, extraPhotosMap]);

  const allPropertyIds = useMemo(
    () => allProperties.map((p) => p.id),
    [allProperties],
  );
  const liveViewerMap = useLiveViewers(allPropertyIds);

  const cities = useMemo(
    () => Array.from(new Set(allProperties.map((p) => p.city).filter(Boolean))).sort(),
    [allProperties],
  );

  const regionCityKey = useMemo(
    () => normalizeCityName(region.label),
    [region.label],
  );

  const neighborhoods = useMemo(() => {
    const source =
      filters.city !== 'todas'
        ? allProperties.filter((p) => p.city === filters.city)
        : allProperties.filter((p) => normalizeCityName(p.city) === regionCityKey);
    return Array.from(new Set(source.map((p) => p.neighborhood))).sort();
  }, [allProperties, filters.city, regionCityKey]);

  const allReviews = useMemo(
    () => [...userReviews, ...INITIAL_REVIEWS],
    [userReviews],
  );

  const reviewsByProperty = useMemo(() => {
    const map = new Map<string, ResidentReview[]>();
    for (const property of allProperties) {
      map.set(property.id, []);
    }
    for (const review of allReviews) {
      const bucket = map.get(review.propertyId) ?? [];
      bucket.push(review);
      map.set(review.propertyId, bucket);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      map.set(key, list);
    }
    return map;
  }, [allProperties, allReviews]);

  const summaryMap = useMemo(() => {
    const map = new Map<string, ReviewSummary>();
    for (const property of allProperties) {
      const reviewSummary = computeReviewSummary(reviewsByProperty.get(property.id) ?? []);
      const eng = engagementMap[property.id];
      // Concordo (likes) = agrees price is too high (NEGATIVE value)
      // Discordo (dislikes) = disagrees price is too high (POSITIVE value)
      const negativeVotes = eng?.likes ?? 0;
      const positiveVotes = eng?.dislikes ?? 0;
      const totalVotes = positiveVotes + negativeVotes;
      const average =
        totalVotes > 0 ? 1 + (positiveVotes / totalVotes) * 4 : 0;

      map.set(property.id, {
        ...reviewSummary,
        count: totalVotes,
        average,
      });
    }
    return map;
  }, [allProperties, reviewsByProperty, engagementMap]);

  const visibleReviewCount = useMemo(() => {
    let total = 0;
    for (const summary of summaryMap.values()) {
      total += summary.count;
    }
    return total;
  }, [summaryMap]);

  const distanceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const property of allProperties) {
      map.set(
        property.id,
        distanceKm(region.lat, region.lng, property.lat, property.lng),
      );
    }
    return map;
  }, [allProperties, region.lat, region.lng]);

  const agencyMetricsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        responding: boolean;
        fastResponse: boolean;
        responseRank: number;
        badges: AgencyBadgeId[];
      }
    >();
    for (const agency of activeAgencies) {
      const stats = computeAgencyStats(agency, allProperties, allReviews);
      map.set(agency.id, {
        responding: isRespondingAgency(agency, stats),
        fastResponse: isFastResponseAgency(agency, stats),
        responseRank: getAgencyResponseRank(agency, stats),
        badges: computeAgencyBadges(agency, stats),
      });
    }
    return map;
  }, [activeAgencies, allProperties, allReviews]);

  const badgesMap = useMemo(() => {
    const map = new Map<string, AgencyBadgeId[]>();
    for (const [id, metrics] of agencyMetricsMap.entries()) {
      map.set(id, metrics.badges);
    }
    return map;
  }, [agencyMetricsMap]);

  const regionStats = useMemo(() => {
    const agencyIds = new Set<string>();
    let propertyCount = 0;
    for (const property of allProperties) {
      if ((property.purpose ?? 'rent') === 'sale') continue;
      if (filters.city !== 'todas') {
        if (property.city !== filters.city) continue;
      } else {
        if (normalizeCityName(property.city) !== regionCityKey) continue;
        if ((distanceMap.get(property.id) ?? Infinity) > region.radiusKm) continue;
      }
      propertyCount += 1;
      agencyIds.add(property.agencyId);
    }
    return { agencyCount: agencyIds.size, propertyCount };
  }, [allProperties, filters.city, regionCityKey, distanceMap, region.radiusKm]);

  const totalAvailableCount = allProperties.length;
  const displayMoreThanCount =
    totalAvailableCount >= 20
      ? Math.floor((totalAvailableCount - 1) / 10) * 10
      : totalAvailableCount;

  const filteredProperties = useMemo(() => {
    const term = filters.search.trim().toLowerCase();

    const list = allProperties.filter((property) => {
      const agency = agencyMap.get(property.agencyId);
      const summary = summaryMap.get(property.id);
      const metrics = agencyMetricsMap.get(property.agencyId);
      const total = getTotalMonthly(property);
      const dist = distanceMap.get(property.id) ?? Infinity;

      // Aba Alugue exibe exclusivamente imóveis para aluguel
      if ((property.purpose ?? 'rent') === 'sale') return false;

      if (filters.city !== 'todas') {
        if (property.city !== filters.city) return false;
      } else {
        if (normalizeCityName(property.city) !== regionCityKey) return false;
        if (dist > region.radiusKm) return false;
      }
      if (filters.type !== 'todos') {
        const isKitnetTitle = /kitnet|quitinete/i.test(property.title);
        if (filters.type === PropertyType.KITNET) {
          if (property.type !== PropertyType.KITNET && !isKitnetTitle) return false;
        } else if (filters.type === PropertyType.STUDIO) {
          if (property.type !== PropertyType.STUDIO || isKitnetTitle) return false;
        } else if (property.type !== filters.type) {
          return false;
        }
      }
      if (filters.agencyId !== 'todas' && property.agencyId !== filters.agencyId) {
        return false;
      }
      if (
        filters.neighborhood !== 'todos' &&
        property.neighborhood !== filters.neighborhood
      ) {
        return false;
      }
      if (filters.maxTotalPrice !== null && total > filters.maxTotalPrice) return false;
      if (property.bedrooms < filters.minBedrooms) return false;
      if (filters.petOnly && !property.petFriendly) return false;
      if (filters.furnishedOnly && !property.furnished) return false;
      if (filters.onlyWithReviews && (summary?.count ?? 0) === 0) return false;
      if (filters.onlyFastResponse && !metrics?.fastResponse) return false;

      if (term) {
        const haystack = [
          property.title,
          property.neighborhood,
          property.city,
          property.streetHint,
          property.type,
          property.agencyNameOverride ?? '',
          agency?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      if (filters.sortBy === 'response_asc') {
        const rankA = agencyMetricsMap.get(a.agencyId)?.responseRank ?? 99;
        const rankB = agencyMetricsMap.get(b.agencyId)?.responseRank ?? 99;
        if (rankA !== rankB) return rankA - rankB;
        const sumA = summaryMap.get(a.id)?.average ?? 0;
        const sumB = summaryMap.get(b.id)?.average ?? 0;
        if (sumB !== sumA) return sumB - sumA;
        return b.availableSince.localeCompare(a.availableSince);
      }
      if (filters.sortBy === 'price_asc') {
        return getTotalMonthly(a) - getTotalMonthly(b);
      }
      if (filters.sortBy === 'price_desc') {
        return getTotalMonthly(b) - getTotalMonthly(a);
      }
      if (filters.sortBy === 'rating_desc') {
        const sumA = summaryMap.get(a.id);
        const sumB = summaryMap.get(b.id);
        const avgA = sumA?.average ?? 0;
        const avgB = sumB?.average ?? 0;
        if (avgB !== avgA) return avgB - avgA;
        const countDiff = (sumB?.count ?? 0) - (sumA?.count ?? 0);
        if (countDiff !== 0) return countDiff;
        return b.availableSince.localeCompare(a.availableSince);
      }
      return b.availableSince.localeCompare(a.availableSince);
    });

    return list;
  }, [
    allProperties,
    filters,
    agencyMap,
    agencyMetricsMap,
    summaryMap,
    distanceMap,
    region.radiusKm,
    regionCityKey,
  ]);

  const preferenceCounts = useMemo(() => {
    let pet = 0;
    let furnished = 0;
    let reviewed = 0;
    let fastResponse = 0;
    for (const property of allProperties) {
      if ((property.purpose ?? 'rent') === 'sale') continue;
      if (filters.city !== 'todas') {
        if (property.city !== filters.city) continue;
      } else {
        if (normalizeCityName(property.city) !== regionCityKey) continue;
        const dist = distanceMap.get(property.id) ?? Infinity;
        if (dist > region.radiusKm) continue;
      }
      const metrics = agencyMetricsMap.get(property.agencyId);
      if (property.petFriendly) pet += 1;
      if (property.furnished) furnished += 1;
      if ((summaryMap.get(property.id)?.count ?? 0) > 0) reviewed += 1;
      if (metrics?.fastResponse) fastResponse += 1;
    }
    return { pet, furnished, reviewed, fastResponse };
  }, [
    allProperties,
    distanceMap,
    region.radiusKm,
    regionCityKey,
    filters.city,
    summaryMap,
    agencyMetricsMap,
  ]);

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (filters.city !== 'todas') count += 1;
    if (filters.agencyId !== 'todas') count += 1;
    if (filters.neighborhood !== 'todos') count += 1;
    if (filters.maxTotalPrice !== null) count += 1;
    if (filters.minBedrooms > 0) count += 1;
    if (filters.petOnly) count += 1;
    if (filters.furnishedOnly) count += 1;
    if (filters.onlyWithReviews) count += 1;
    if (filters.onlyFastResponse) count += 1;
    if (filters.sortBy !== 'recent') count += 1;
    return count;
  }, [filters]);

  const isCustomRegion =
    region.label !== DEFAULT_REGION.label || region.radiusKm !== DEFAULT_REGION.radiusKm;

  const cityDisplayName = region.label.split(',')[0].trim();

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ id: string; label: string; onRemove: () => void }> = [];
    if (isCustomRegion) {
      chips.push({
        id: 'region',
        label: cityDisplayName,
        onRemove: () => setRegion(DEFAULT_REGION),
      });
    }
    if (filters.city !== 'todas') {
      chips.push({
        id: 'city',
        label: filters.city,
        onRemove: () =>
          setFilters((prev) => ({ ...prev, city: 'todas', neighborhood: 'todos' })),
      });
    }
    if (filters.agencyId !== 'todas') {
      chips.push({
        id: 'agency',
        label: agencyMap.get(filters.agencyId)?.name ?? 'Imobiliária',
        onRemove: () => setFilters((prev) => ({ ...prev, agencyId: 'todas' })),
      });
    }
    if (filters.neighborhood !== 'todos') {
      chips.push({
        id: 'neighborhood',
        label: filters.neighborhood,
        onRemove: () => setFilters((prev) => ({ ...prev, neighborhood: 'todos' })),
      });
    }
    if (filters.type !== 'todos') {
      chips.push({
        id: 'type',
        label: filters.type,
        onRemove: () => setFilters((prev) => ({ ...prev, type: 'todos' })),
      });
    }
    if (filters.maxTotalPrice !== null) {
      chips.push({
        id: 'price',
        label: `Até ${formatBRL(filters.maxTotalPrice)}`,
        onRemove: () => setFilters((prev) => ({ ...prev, maxTotalPrice: null })),
      });
    }
    if (filters.minBedrooms > 0) {
      chips.push({
        id: 'bedrooms',
        label: `${filters.minBedrooms}+ quartos`,
        onRemove: () => setFilters((prev) => ({ ...prev, minBedrooms: 0 })),
      });
    }
    if (filters.petOnly) {
      chips.push({
        id: 'pet',
        label: 'Aceita pets',
        onRemove: () => setFilters((prev) => ({ ...prev, petOnly: false })),
      });
    }
    if (filters.furnishedOnly) {
      chips.push({
        id: 'furnished',
        label: 'Mobiliado',
        onRemove: () => setFilters((prev) => ({ ...prev, furnishedOnly: false })),
      });
    }
    if (filters.onlyWithReviews) {
      chips.push({
        id: 'reviews',
        label: 'Com avaliações',
        onRemove: () => setFilters((prev) => ({ ...prev, onlyWithReviews: false })),
      });
    }
    if (filters.onlyFastResponse) {
      chips.push({
        id: 'fastResponse',
        label: 'Respondem mais rápido',
        onRemove: () => setFilters((prev) => ({ ...prev, onlyFastResponse: false })),
      });
    }
    if (filters.sortBy !== 'recent') {
      const sortLabels: Record<FilterState['sortBy'], string> = {
        recent: 'Mais recentes',
        response_asc: 'Respondem mais rápido',
        rating_desc: 'Melhores avaliações',
        price_asc: 'Menor valor',
        price_desc: 'Maior valor',
      };
      chips.push({
        id: 'sort',
        label: sortLabels[filters.sortBy],
        onRemove: () => setFilters((prev) => ({ ...prev, sortBy: 'recent' })),
      });
    }
    return chips;
  }, [filters, isCustomRegion, region, agencyMap]);

  const hasActiveFilters = activeFilterChips.length > 0;

  const isTop10Mode = topTenMode !== 'all';

  const displayedProperties = useMemo(() => {
    if (topTenMode === 'all') return filteredProperties;
    if (topTenMode === 'price') {
      const ranked = [...filteredProperties].sort((a, b) => {
        const totalA = getTotalMonthly(a);
        const totalB = getTotalMonthly(b);
        if (totalA !== totalB) return totalA - totalB;
        const sumA = summaryMap.get(a.id);
        const sumB = summaryMap.get(b.id);
        return (sumB?.average ?? 0) - (sumA?.average ?? 0);
      });
      return ranked.slice(0, 10);
    }
    const ranked = [...filteredProperties].sort((a, b) => {
      const sumA = summaryMap.get(a.id);
      const sumB = summaryMap.get(b.id);
      const scoreA = (sumA?.average ?? 0) * 100 + (sumA?.count ?? 0) * 20 + a.images.length * 1.5;
      const scoreB = (sumB?.average ?? 0) * 100 + (sumB?.count ?? 0) * 20 + b.images.length * 1.5;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.availableSince.localeCompare(a.availableSince);
    });
    return ranked.slice(0, 10);
  }, [filteredProperties, topTenMode, summaryMap]);

  const hiddenCount = Math.max(0, filteredProperties.length - displayedProperties.length);

  const visibleProperties = useMemo(
    () => displayedProperties.slice(0, visibleCount),
    [displayedProperties, visibleCount],
  );
  const remainingCount = Math.max(0, displayedProperties.length - visibleProperties.length);
  const nextBatchCount = Math.min(PAGE_SIZE, remainingCount);

  const handleToggleSave = useCallback((propertyId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(propertyId);
      if (exists) {
        setToast('Imóvel removido dos salvos.');
        return prev.filter((id) => id !== propertyId);
      }
      setToast('Imóvel salvo na sua lista.');
      return [...prev, propertyId];
    });
  }, []);

  const handleOpenProperty = useCallback(
    (propertyId: string) => {
      setEngagementMap((prev) => {
        const current = prev[propertyId] ?? { views: 0, noReplyReports: 0 };
        return {
          ...prev,
          [propertyId]: {
            ...current,
            views: current.views + 1,
          },
        };
      });
      setSelectedPropertyId(propertyId);

      const prop = allProperties.find((p) => p.id === propertyId);
      if (!prop) return;
      const agency =
        agencyMap.get(prop.agencyId) ??
        AGENCIES.find((a) => a.id === prop.agencyId);
      const agencyName =
        prop.agencyNameOverride?.trim() || agency?.name || 'esta imobiliária';
      const agencyKey = getAgencyRatingKey(prop.agencyId, prop.agencyNameOverride);

      promptSeqRef.current += 1;
      setAgencyPrompt({
        isOpen: true,
        promptId: promptSeqRef.current,
        agencyKey,
        agencyId: prop.agencyId,
        agencyName,
        initialStep: 'ask',
      });
    },
    [allProperties, agencyMap],
  );

  const handleDismissAgencyPrompt = useCallback(() => {
    setAgencyPrompt((prev) => (prev ? { ...prev, isOpen: false } : null));
  }, []);

  const handleRateAgency = useCallback(
    (stars: number) => {
      if (!agencyPrompt || stars < 1 || stars > 5) return;
      const { agencyKey, agencyName } = agencyPrompt;
      setAgencyQuickRatings((prev) => ({
        ...prev,
        [agencyKey]: {
          agencyKey,
          agencyName,
          rating: stars,
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [agencyPrompt],
  );

  const handleRateNeighborhood = useCallback(
    (
      neighborhoodName: string,
      city: string,
      patch: { rating?: number; danger?: number; quiet?: number },
    ) => {
      const key = getNeighborhoodRatingKey(city, neighborhoodName);
      setNeighborhoodRatings((prev) => {
        const existing = prev[key];
        const nextRating =
          patch.rating !== undefined && patch.rating >= 1 && patch.rating <= 5
            ? patch.rating
            : existing?.rating;
        const nextDanger =
          patch.danger !== undefined && patch.danger >= 1 && patch.danger <= 5
            ? patch.danger
            : existing?.danger;
        const nextQuiet =
          patch.quiet !== undefined && patch.quiet >= 1 && patch.quiet <= 5
            ? patch.quiet
            : existing?.quiet;
        return {
          ...prev,
          [key]: {
            neighborhoodKey: key,
            neighborhoodName,
            city,
            rating: nextRating,
            danger: nextDanger,
            quiet: nextQuiet,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [],
  );

  const handleSubmitNeighborhoodCheck = useCallback(
    (
      neighborhoodName: string,
      city: string,
      isDangerous: boolean,
      isNoisy: boolean,
      details?: {
        dangerReason?: string;
        noisyPattern?: string;
        streetName?: string;
      },
    ) => {
      const neighborhoodKey = getNeighborhoodRatingKey(city, neighborhoodName);
      const cleanedStreet = details?.streetName?.trim();
      const vote: NeighborhoodCheckVote = {
        id: `nbcheck-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        neighborhoodKey,
        neighborhoodName,
        city,
        isDangerous,
        isNoisy,
        dangerReason: details?.dangerReason?.trim() || undefined,
        noisyPattern: details?.noisyPattern?.trim() || undefined,
        streetName: cleanedStreet || undefined,
        createdAt: new Date().toISOString(),
      };
      setNeighborhoodChecks((prev) => [...prev, vote]);
    },
    [],
  );

  const handleToggleNoReply = (propertyId: string) => {
    setEngagementMap((prev) => {
      const current = prev[propertyId] ?? {
        views: 0,
        noReplyReports: 0,
        userReportedNoReply: false,
      };
      const nextReported = !current.userReportedNoReply;
      setToast(
        nextReported
          ? 'Registro de falta de retorno adicionado.'
          : 'Registro de falta de retorno removido.',
      );
      return {
        ...prev,
        [propertyId]: {
          ...current,
          userReportedNoReply: nextReported,
          noReplyReports: nextReported
            ? current.noReplyReports + 1
            : Math.max(0, current.noReplyReports - 1),
        },
      };
    });
  };

  const handleCloseProperty = useCallback(() => {
    const closingId = selectedPropertyId;
    setSelectedPropertyId(null);
    setAgencyPrompt((prev) => (prev ? { ...prev, isOpen: false } : null));
    if (closingId) {
      setRenderedPriceCheckId(closingId);
      setPriceCheckPropertyId(closingId);
    }
  }, [selectedPropertyId]);

  const handleSaveAndDismissPriceCheck = (propertyId: string) => {
    setSavedIds((prev) => (prev.includes(propertyId) ? prev : [...prev, propertyId]));
    setPriceCheckPropertyId(null);
    setToast('Imóvel salvo na sua lista.');
  };

  const handleConfirmPriceOpinion = (
    propertyId: string,
    opinion: 'like' | 'dislike',
  ) => {
    setEngagementMap((prev) => {
      const current = prev[propertyId] ?? {
        views: 0,
        noReplyReports: 0,
        likes: 0,
        dislikes: 0,
        userReaction: null,
      };
      const prevReaction = current.userReaction ?? null;
      let likes = current.likes ?? 0;
      let dislikes = current.dislikes ?? 0;

      if (prevReaction !== opinion) {
        if (prevReaction === 'like') likes = Math.max(0, likes - 1);
        if (prevReaction === 'dislike') dislikes = Math.max(0, dislikes - 1);
        if (opinion === 'like') likes += 1;
        else dislikes += 1;
      }

      return {
        ...prev,
        [propertyId]: {
          ...current,
          likes,
          dislikes,
          userReaction: opinion,
        },
      };
    });
    setPriceCheckPropertyId(null);
    setToast('Opinião registrada.');
  };

  const handleOpenReview = (propertyId: string) => {
    setReviewPropertyId(propertyId);
    setIsReviewModalOpen(true);
  };

  const handleSubmitReview = (
    payload: Omit<ResidentReview, 'id' | 'createdAt' | 'isUserCreated'>,
  ) => {
    const today = new Date();
    const isoDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      '0',
    )}-${String(today.getDate()).padStart(2, '0')}`;

    const newReview: ResidentReview = {
      ...payload,
      id: `user-rev-${Date.now()}`,
      createdAt: isoDate,
      isUserCreated: true,
    };

    setUserReviews((prev) => [newReview, ...prev]);
    setIsReviewModalOpen(false);
    setSelectedPropertyId(payload.propertyId);
    setToast('Avaliação publicada no perfil do imóvel.');
  };

  const handleDeleteReview = (reviewId: string) => {
    setUserReviews((prev) => prev.filter((r) => r.id !== reviewId));
    setToast('Avaliação removida.');
  };

  const handleRequestVisit = (request: Omit<VisitRequest, 'id' | 'createdAt'>) => {
    const newRequest: VisitRequest = {
      ...request,
      id: `visit-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setVisitRequests((prev) => [newRequest, ...prev]);
    setToast('Solicitação de visita registrada.');
  };

  const handleFilterByAgency = (agencyId: string) => {
    if (selectedProperty?.purpose === 'sale') {
      setSelectedSaleAgencyId(agencyId);
      navigateToTab(AppTab.AGENCIES);
      return;
    }
    setFilters((prev) => ({ ...prev, agencyId, purpose: 'rent' }));
    navigateToTab(AppTab.EXPLORE);
  };

  const handleOpenReputationGate = (
    agency: Agency,
    intent: ReputationGateIntent,
    review: ResidentReview | null = null,
  ) => {
    setReputationGate({
      isOpen: true,
      agency,
      intent,
      review,
    });
  };

  const handleSubmitAgencyClaim = (
    payload: Omit<AgencyClaimRequest, 'id' | 'createdAt'>,
  ) => {
    const newClaim: AgencyClaimRequest = {
      ...payload,
      id: `claim-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setAgencyClaims((prev) => [newClaim, ...prev]);
    setToast(`Solicitação registrada para ${payload.agencyName}.`);
  };

  const claimedAgencyIds = useMemo(
    () => new Set(agencyClaims.map((claim) => claim.agencyId)),
    [agencyClaims],
  );

  const handleApplyRegion = (nextRegion: RegionSelection) => {
    setRegion(nextRegion);
    setFilters((prev) => ({ ...prev, city: 'todas', neighborhood: 'todos' }));
    setIsRegionModalOpen(false);
    setToast(`Cidade atualizada: ${nextRegion.label.split(',')[0].trim()}`);
  };

  const handleDeleteProperty = (propertyId: string) => {
    setUserProperties((prev) => prev.filter((p) => p.id !== propertyId));
    setSavedIds((prev) => prev.filter((id) => id !== propertyId));
    setExtraPhotosMap((prev) => {
      if (!(propertyId in prev)) return prev;
      const next = { ...prev };
      delete next[propertyId];
      return next;
    });
    setSelectedPropertyId(null);
    setToast('Anúncio removido.');
  };

  const handleAddPhotosToProperty = async (propertyId: string, files: FileList) => {
    setIsUploadingPhotos(true);
    try {
      const selected = Array.from(files).slice(0, 10);
      const uploaded: PropertyPhoto[] = [];
      for (const file of selected) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFile(file);
        uploaded.push({
          url: dataUrl,
          caption: file.name.replace(/\.[^.]+$/, ''),
        });
      }
      if (uploaded.length > 0) {
        setExtraPhotosMap((prev) => ({
          ...prev,
          [propertyId]: [...(prev[propertyId] ?? []), ...uploaded].slice(0, 15),
        }));
        setToast(
          `${uploaded.length} ${
            uploaded.length === 1 ? 'foto adicionada' : 'fotos adicionadas'
          } à galeria.`,
        );
      }
    } catch {
      setToast('Não foi possível adicionar as fotos selecionadas.');
    } finally {
      setIsUploadingPhotos(false);
    }
  };

  const activeDetailId = selectedPropertyId ?? (detailMount.shouldRender ? renderedPropertyId : null);
  const selectedProperty = activeDetailId
    ? allProperties.find((p) => p.id === activeDetailId) ?? null
    : null;
  const selectedAgency = selectedProperty
    ? agencyMap.get(selectedProperty.agencyId) ?? null
    : null;
  const selectedAgencyKey = selectedProperty
    ? getAgencyRatingKey(selectedProperty.agencyId, selectedProperty.agencyNameOverride)
    : null;
  const selectedAgencyRating =
    selectedProperty && selectedAgencyKey
      ? computeAgencyRatingAggregate(
          selectedAgencyKey,
          selectedProperty.agencyId,
          allProperties,
          PROPERTIES,
          allReviews,
          agencyQuickRatings,
        )
      : undefined;
  const promptAgencyRating = agencyPrompt
    ? computeAgencyRatingAggregate(
        agencyPrompt.agencyKey,
        agencyPrompt.agencyId,
        allProperties,
        PROPERTIES,
        allReviews,
        agencyQuickRatings,
      )
    : { average: 0, count: 0, userRating: null };
  const activePriceCheckId =
    priceCheckPropertyId ?? (priceCheckMount.shouldRender ? renderedPriceCheckId : null);
  const priceCheckProperty = activePriceCheckId
    ? allProperties.find((p) => p.id === activePriceCheckId) ?? null
    : null;
  const gateStats = reputationGate.agency
    ? computeAgencyStats(reputationGate.agency, allProperties, allReviews)
    : { propertyCount: 0, reviewCount: 0, avgService: 0, avgOverall: 0 };
  const tabViewAnimationClass =
    tabDirection === 'right'
      ? 'view-enter-right'
      : tabDirection === 'left'
        ? 'view-enter-left'
        : 'view-enter-fade';

  return (
    <div
      className={`min-h-screen bg-canvas text-ink ${
        activeTab === AppTab.NEIGHBORHOODS ? 'pb-16 md:pb-0' : 'pb-24 md:pb-12'
      }`}
    >
      <SplashScreen isVisible={showSplash} onSkip={() => setShowSplash(false)} />
      {/* Desktop Header (3-zone Top Bar Contract) */}
      <header className="sticky top-0 z-30 h-12 md:h-16 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 md:gap-8 px-4 md:px-8">
          <HeaderBrandTicker
            onClick={() => navigateToTab(AppTab.EXPLORE)}
            variant={
              activeTab === AppTab.EXPLORE
                ? 'explore'
                : activeTab === AppTab.AGENCIES
                  ? 'buy'
                  : 'none'
            }
          />

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-ink-muted"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  className={`relative py-1 transition-all duration-75 active:scale-[0.94] whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-ink font-semibold' : 'hover:text-ink'
                  }`}
                >
                  {item.label}
                  {item.id === AppTab.SAVED && savedIds.length > 0 ? (
                    <span className="ml-1 text-xs text-ink-subtle tabular-nums">
                      ({savedIds.length})
                    </span>
                  ) : null}
                  {active && (
                    <span
                      className="nav-indicator-enter absolute left-0 right-0 -bottom-[17px] h-[2px] bg-accent rounded-full"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsRegionModalOpen(true)}
              aria-label={`Trocar cidade (${cityDisplayName})`}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-accent-soft hover:bg-[#cde0d8] px-4 text-sm font-semibold text-accent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{cityDisplayName}</span>
            </button>
          </div>
        </div>
      </header>

      <main
        className={
          activeTab === AppTab.NEIGHBORHOODS
            ? 'w-full px-0 py-0 overflow-x-clip'
            : 'mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10 overflow-x-clip'
        }
      >
        <div
          className={
            activeTab === AppTab.EXPLORE ? `space-y-4 ${tabViewAnimationClass}` : 'hidden'
          }
          aria-hidden={activeTab !== AppTab.EXPLORE}
        >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsRegionModalOpen(true)}
                aria-label={`Abrir mapa de ${cityDisplayName}`}
                className="inline-flex h-9 md:h-10 min-w-0 items-center gap-2 rounded-xl bg-accent-soft/85 hover:bg-accent-soft active:scale-[0.98] px-3 pr-2.5 text-xs md:text-sm font-semibold text-accent transition-all duration-75"
              >
                <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{cityDisplayName}</span>
                <span aria-hidden="true" className="h-3.5 w-px bg-accent/25 shrink-0" />
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent/90 whitespace-nowrap shrink-0">
                  <MapIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  <span>Ver mapa</span>
                </span>
              </button>
            </div>

            {!isSyncing && totalAvailableCount > 0 && (
              <p className="fade-enter text-xs sm:text-sm text-ink-muted leading-snug">
                {totalAvailableCount >= 20 ? (
                  <>
                    São mais de{' '}
                    <span className="font-semibold text-ink tabular-nums">
                      {displayMoreThanCount} imóveis
                    </span>{' '}
                    disponíveis pela região.
                  </>
                ) : (
                  <>
                    {totalAvailableCount === 1 ? 'É ' : 'São '}
                    <span className="font-semibold text-ink tabular-nums">
                      {totalAvailableCount}{' '}
                      {totalAvailableCount === 1 ? 'imóvel disponível' : 'imóveis disponíveis'}
                    </span>{' '}
                    pela região.
                  </>
                )}
              </p>
            )}

            {isSyncing && liveProperties.length === 0 && (
              <div className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-medium text-ink-muted">
                Carregando todos os imóveis das imobiliárias da região...
              </div>
            )}

            {syncError && (
              <div className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-muted flex flex-wrap items-center justify-between gap-2">
                <span>{syncError}</span>
                <button
                  type="button"
                  onClick={() => void loadLiveListings(true)}
                  className="font-semibold text-accent hover:underline whitespace-nowrap"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {activeFilterChips.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`Remover filtro ${chip.label}`}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-accent-soft px-2.5 text-xs font-semibold text-accent hover:bg-[#cde0d8] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span className="whitespace-nowrap">{chip.label}</span>
                    <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setFilters(DEFAULT_FILTERS);
                    setRegion(DEFAULT_REGION);
                    setTopTenMode('all');
                    setIsTopTenMenuOpen(false);
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-ink-muted hover:bg-surface hover:text-ink transition-colors"
                >
                  Limpar tudo
                </button>
              </div>
            )}

            {/* Todos (padrão), Os Melhores Imóveis & Filtros */}
            <div className="pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="group"
                  aria-label="Modo de exibição e filtros dos imóveis"
                  className="flex w-full sm:w-auto items-center gap-1.5 sm:gap-2 py-0.5"
                >
                  {filteredProperties.length > 0 && (
                    <>
                      <button
                        type="button"
                        aria-pressed={isTop10Mode}
                        aria-expanded={isTopTenMenuOpen}
                        aria-haspopup="dialog"
                        onClick={() => setIsTopTenMenuOpen((prev) => !prev)}
                        className={`btn-tactile-sheen btn-tactile-sheen-delay inline-flex h-9 md:h-10 flex-1 min-w-0 sm:flex-none sm:w-[238px] items-center justify-between gap-1 sm:gap-1.5 rounded-xl border px-2.5 sm:px-3.5 md:px-4 text-[11.5px] sm:text-xs md:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                          isTop10Mode
                            ? 'bg-accent border-accent text-white shadow-[0_2px_8px_rgba(15,92,77,0.22)]'
                            : isTopTenMenuOpen
                              ? 'bg-[#efe2c4] border-[#d9820b]/50 text-[#6e3a06] shadow-[0_1px_4px_rgba(31,37,34,0.06)]'
                              : 'bg-[#f6edda] hover:bg-[#efe2c4] border-[#d9820b]/35 text-[#7a4506] shadow-[0_1px_4px_rgba(31,37,34,0.06)]'
                        }`}
                      >
                        <Award
                          className={`h-3.5 w-3.5 md:h-4 md:w-4 shrink-0 transition-colors duration-200 ${
                            isTop10Mode ? 'text-[#f5b942]' : 'text-[#b86d0a]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate text-center flex-1">
                          {topTenMode === 'price'
                            ? 'Melhores Preços'
                            : topTenMode === 'rating'
                              ? 'Melhores Avaliações'
                              : 'Os Melhores Imóveis'}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 shrink-0 opacity-85 transition-transform duration-200 ${
                            isTopTenMenuOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      <button
                        type="button"
                        aria-pressed={topTenMode === 'all'}
                        onClick={() => handleSelectTopTenMode('all')}
                        className={`btn-tactile-sheen inline-flex h-9 md:h-10 w-auto sm:w-[104px] items-center justify-center gap-1 sm:gap-1.5 rounded-xl border px-2.5 sm:px-3.5 md:px-4 text-[11.5px] sm:text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          topTenMode === 'all'
                            ? 'bg-accent border-accent text-white shadow-[0_2px_8px_rgba(15,92,77,0.22)]'
                            : 'bg-surface border-line text-ink-muted hover:bg-canvas/70 hover:text-ink shadow-[0_1px_4px_rgba(31,37,34,0.06)]'
                        }`}
                      >
                        {topTenMode === 'all' && (
                          <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.6]" aria-hidden="true" />
                        )}
                        <span>Todos</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    aria-label="Abrir filtros"
                    className={`btn-filter-tactile flex h-9 md:h-10 items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-2.5 sm:px-3.5 md:px-4 text-[11.5px] sm:text-xs md:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeAdvancedFilterCount > 0 ? 'is-active' : ''
                    }`}
                  >
                    <SlidersHorizontal
                      className="h-3.5 w-3.5 md:h-4 md:w-4 shrink-0 text-accent"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                    <span>Filtros</span>
                    {activeAdvancedFilterCount > 0 ? (
                      <span className="inline-flex h-4.5 min-w-[18px] sm:h-5 sm:min-w-[20px] items-center justify-center rounded-md bg-accent px-1 text-[10px] sm:text-[11px] font-bold text-white tabular-nums leading-none">
                        {activeAdvancedFilterCount}
                      </span>
                    ) : null}
                  </button>
                </div>

                {filteredProperties.length > 0 && (
                  <p className="text-xs font-medium text-ink-muted whitespace-nowrap transition-opacity duration-200">
                    {topTenMode === 'price'
                      ? 'Exibindo os melhores valores da região'
                      : topTenMode === 'rating'
                        ? 'Exibindo os mais bem recomendados da região'
                        : 'Exibindo todos os imóveis'}
                  </p>
                )}
              </div>
            </div>

            {filteredProperties.length === 0 ? (
              <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
                <MapPin className="mx-auto h-7 w-7 text-ink-subtle opacity-60" strokeWidth={1.6} />
                <h2 className="mt-3 font-display text-lg font-semibold text-ink">
                  Nenhum imóvel encontrado em {cityDisplayName}
                </h2>
                <p className="mt-1 text-sm text-ink-muted max-w-md mx-auto">
                  Abra o mapa para ampliar a área de busca, ajustar os filtros ou voltar para Itajaí.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsRegionModalOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-accent hover:bg-accent-hover px-5 text-sm font-semibold text-white transition-colors"
                  >
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                    <span>Ajustar no mapa</span>
                  </button>
                  {region.label !== DEFAULT_REGION.label ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRegion(DEFAULT_REGION);
                        setFilters(DEFAULT_FILTERS);
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface hover:bg-canvas px-5 text-sm font-semibold text-ink transition-colors"
                    >
                      Voltar para Itajaí, SC
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setFilters(DEFAULT_FILTERS)}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-surface hover:bg-canvas px-5 text-sm font-semibold text-ink transition-colors"
                    >
                      Limpar filtros
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div
                  key={topTenMode}
                  className="grid-switch-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6"
                >
                  {visibleProperties.map((property, index) => {
                    const agency = agencyMap.get(property.agencyId);
                    const summary = summaryMap.get(property.id);
                    const metrics = agencyMetricsMap.get(property.agencyId);
                    if (!agency || !summary) return null;
                    const isNewlyLoaded = visibleCount > PAGE_SIZE && index >= visibleCount - PAGE_SIZE;
                    return (
                      <div
                        key={property.id}
                        className={isNewlyLoaded ? 'card-stagger-enter h-full flex flex-col' : 'h-full flex flex-col'}
                        style={
                          isNewlyLoaded
                            ? { animationDelay: `${Math.min(180, (index % PAGE_SIZE) * 20)}ms` }
                            : undefined
                        }
                      >
                        <PropertyCard
                          property={property}
                          agency={agency}
                          summary={summary}
                          distanceKm={distanceMap.get(property.id)}
                          rank={isTop10Mode ? index + 1 : undefined}
                          animationIndex={index}
                          isSaved={savedIds.includes(property.id)}
                          isResponding={metrics?.responding}
                          badges={metrics?.badges ?? []}
                          viewCount={engagementMap[property.id]?.views ?? 0}
                          dislikedCount={engagementMap[property.id]?.likes ?? 0}
                          likedCount={engagementMap[property.id]?.dislikes ?? 0}
                          highlightNote={
                            isTop10Mode
                              ? buildBestHighlight(
                                  property,
                                  filteredProperties,
                                  topTenMode,
                                  summary,
                                  engagementMap[property.id]?.dislikes ?? 0,
                                  index + 1,
                                )
                              : undefined
                          }
                          onToggleSave={handleToggleSave}
                          onOpen={handleOpenProperty}
                        />
                      </div>
                    );
                  })}
                </div>

                {!isTop10Mode && remainingCount > 0 && (
                  <div className="pt-2 text-center space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(() =>
                          setVisibleCount((prev) => prev + PAGE_SIZE),
                        )
                      }
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-accent/30 bg-surface hover:bg-accent hover:text-white hover:border-accent px-8 text-sm font-semibold text-accent shadow-sm transition-all duration-200 ease-out active:scale-[0.98] tabular-nums cursor-pointer"
                    >
                      <span>Ver mais</span>
                      <span className="opacity-80 font-medium">(+{nextBatchCount})</span>
                    </button>
                    <p className="text-xs text-ink-subtle tabular-nums">
                      Mostrando {visibleProperties.length} de {displayedProperties.length} imóveis
                    </p>
                  </div>
                )}

                {isTop10Mode && hiddenCount > 0 && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => handleSelectTopTenMode('all')}
                      className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-2xl border border-line-strong bg-surface hover:bg-canvas px-8 text-sm font-semibold text-ink shadow-sm transition-all duration-200 ease-out active:scale-[0.98] tabular-nums cursor-pointer"
                    >
                      <span>Ver todos os imóveis</span>
                    </button>
                  </div>
                )}
              </div>
            )}
        </div>

        <div
          className={activeTab === AppTab.AGENCIES ? tabViewAnimationClass : 'hidden'}
          aria-hidden={activeTab !== AppTab.AGENCIES}
        >
          <AgenciesView
            agencies={activeAgencies}
            properties={allProperties}
            allReviews={allReviews}
            claimedAgencyIds={claimedAgencyIds}
            selectedAgencyId={selectedSaleAgencyId}
            summaryMap={summaryMap}
            agencyMetricsMap={agencyMetricsMap}
            distanceMap={distanceMap}
            savedIds={savedIds}
            engagementMap={engagementMap}
            onSelectAgency={setSelectedSaleAgencyId}
            onToggleSave={handleToggleSave}
            onOpenProperty={handleOpenProperty}
            onAddListing={() => setIsAddListingOpen(true)}
            onOpenReputationGate={handleOpenReputationGate}
          />
        </div>

        <div
          className={activeTab === AppTab.SAVED ? tabViewAnimationClass : 'hidden'}
          aria-hidden={activeTab !== AppTab.SAVED}
        >
          <SavedView
            properties={allProperties}
            agencyMap={agencyMap}
            summaryMap={summaryMap}
            savedIds={savedIds}
            engagementMap={engagementMap}
            badgesMap={badgesMap}
            onToggleSave={handleToggleSave}
            onOpenProperty={handleOpenProperty}
            onExplore={() => navigateToTab(AppTab.EXPLORE)}
          />
        </div>

        <div
          className={activeTab === AppTab.NEIGHBORHOODS ? 'block' : 'hidden'}
          aria-hidden={activeTab !== AppTab.NEIGHBORHOODS}
        >
          <NeighborhoodsMapView
            isActive={activeTab === AppTab.NEIGHBORHOODS}
            region={region}
            properties={allProperties}
            fallbackProperties={PROPERTIES}
            allReviews={allReviews}
            neighborhoodRatings={neighborhoodRatings}
            neighborhoodChecks={neighborhoodChecks}
            onSubmitNeighborhoodCheck={handleSubmitNeighborhoodCheck}
          />
        </div>
      </main>

      {activeTab !== AppTab.NEIGHBORHOODS && (
        <footer className="hidden md:block border-t border-line bg-surface mt-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-8 py-6 text-xs text-ink-subtle">
            <span>Vizin — Imóveis para alugar em {region.label} e região</span>
            <span>
              {activeAgencies.length} imobiliárias reunidas · Avaliações salvas localmente neste aparelho
            </span>
          </div>
        </footer>
      )}

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Menu inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-line bg-surface/95 backdrop-blur-md pb-safe"
      >
        <div className="grid h-full grid-cols-4 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center transition-transform duration-75 active:scale-[0.92] ${
                  active ? 'text-accent' : 'text-ink-subtle'
                }`}
              >
                {active && (
                  <span
                    className="nav-indicator-enter absolute top-0 left-5 right-5 h-[2.5px] rounded-b-full bg-accent"
                    aria-hidden="true"
                  />
                )}
                <div className="relative">
                  <Icon
                    className={`h-[21px] w-[21px] transition-transform duration-200 ${
                      active ? 'scale-105' : ''
                    } ${active && item.id === AppTab.SAVED ? 'fill-accent' : ''}`}
                    strokeWidth={active ? 2.2 : 1.8}
                    aria-hidden="true"
                  />
                  {item.id === AppTab.SAVED && savedIds.length > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white tabular-nums">
                      {savedIds.length}
                    </span>
                  )}
                </div>
                <span
                  className={`mt-1 text-[11px] tracking-tight ${
                    active ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals & Sheets */}
      <RegionSelectorModal
        isOpen={isRegionModalOpen}
        currentRegion={region}
        properties={allProperties}
        agencyMap={agencyMap}
        onApply={handleApplyRegion}
        onOpenProperty={(id) => {
          setIsRegionModalOpen(false);
          handleOpenProperty(id);
        }}
        onClose={() => setIsRegionModalOpen(false)}
      />

      <ComingSoonPublishModal
        isOpen={isAddListingOpen}
        onClose={() => setIsAddListingOpen(false)}
      />

      <FilterSheet
        isOpen={isFilterOpen}
        filters={filters}
        agencies={activeAgencies}
        cities={cities}
        neighborhoods={neighborhoods}
        preferenceCounts={preferenceCounts}
        resultCount={filteredProperties.length}
        onChange={setFilters}
        onReset={() => setFilters(DEFAULT_FILTERS)}
        onClose={() => setIsFilterOpen(false)}
      />

      {detailMount.shouldRender && selectedProperty && selectedAgency && (
        <PropertyDetailModal
          property={selectedProperty}
          agency={selectedAgency}
          reviews={reviewsByProperty.get(selectedProperty.id) ?? []}
          summary={
            summaryMap.get(selectedProperty.id) ??
            computeReviewSummary([])
          }
          isSaved={savedIds.includes(selectedProperty.id)}
          existingVisits={visitRequests}
          isUploadingPhotos={isUploadingPhotos}
          isClosing={detailMount.isClosing}
          isAgencyClaimed={claimedAgencyIds.has(selectedAgency.id)}
          isResponding={agencyMetricsMap.get(selectedAgency.id)?.responding}
          badges={agencyMetricsMap.get(selectedAgency.id)?.badges ?? []}
          viewCount={engagementMap[selectedProperty.id]?.views ?? 0}
          liveViewerCount={liveViewerMap[selectedProperty.id] ?? 0}
          dislikedCount={engagementMap[selectedProperty.id]?.likes ?? 0}
          likedCount={engagementMap[selectedProperty.id]?.dislikes ?? 0}
          agencyRating={selectedAgencyRating}
          onOpenAgencyRating={(initialStep = 'rate') => {
            if (!selectedAgencyKey) return;
            const agencyName =
              selectedProperty.agencyNameOverride?.trim() || selectedAgency.name;
            promptSeqRef.current += 1;
            setAgencyPrompt({
              isOpen: true,
              promptId: promptSeqRef.current,
              agencyKey: selectedAgencyKey,
              agencyId: selectedProperty.agencyId,
              agencyName,
              initialStep,
            });
          }}
          onClose={handleCloseProperty}
          onToggleSave={handleToggleSave}
          onOpenReview={handleOpenReview}
          onDeleteReview={handleDeleteReview}
          onRequestVisit={handleRequestVisit}
          onFilterByAgency={handleFilterByAgency}
          onAddPhotos={handleAddPhotosToProperty}
          onDeleteProperty={handleDeleteProperty}
          onOpenReputationGate={handleOpenReputationGate}
        />
      )}

      {agencyPrompt && (
        <QuickAgencyRatingModal
          isOpen={agencyPrompt.isOpen}
          promptId={agencyPrompt.promptId}
          agencyName={agencyPrompt.agencyName}
          initialStep={agencyPrompt.initialStep}
          aggregate={promptAgencyRating}
          onRate={handleRateAgency}
          onDismiss={handleDismissAgencyPrompt}
        />
      )}

      <ReputationGateModal
        isOpen={reputationGate.isOpen}
        agency={reputationGate.agency}
        review={reputationGate.review}
        intent={reputationGate.intent}
        propertyCount={gateStats.propertyCount}
        reviewCount={gateStats.reviewCount}
        avgRating={gateStats.avgOverall}
        hasExistingClaim={
          reputationGate.agency ? claimedAgencyIds.has(reputationGate.agency.id) : false
        }
        onSubmitClaim={handleSubmitAgencyClaim}
        onClose={() => setReputationGate((prev) => ({ ...prev, isOpen: false }))}
      />

      <ReviewFormModal
        key={reviewPropertyId ?? 'default'}
        isOpen={isReviewModalOpen}
        properties={allProperties}
        agencies={activeAgencies}
        initialPropertyId={reviewPropertyId}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmit={handleSubmitReview}
      />

      {topTenMount.shouldRender && (
        <div
          className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-[3px] p-0 sm:p-4 ${
            topTenMount.isClosing ? 'fade-exit' : 'fade-enter'
          }`}
          onClick={() => setIsTopTenMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="top-ten-modal-title"
        >
          <div
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-line bg-surface/95 backdrop-blur-md shadow-2xl overflow-hidden pb-safe ${
              topTenMount.isClosing ? 'sheet-exit' : 'sheet-enter'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden pt-3 pb-1 flex justify-center">
              <div className="h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />
            </div>

            <div className="flex items-center justify-between px-5 py-3.5 border-b border-line">
              <div className="flex items-center gap-2 min-w-0">
                <Award className="h-4 w-4 text-[#d9820b] shrink-0" aria-hidden="true" />
                <h2
                  id="top-ten-modal-title"
                  className="font-display text-base font-semibold text-ink whitespace-nowrap"
                >
                  Os Melhores Imóveis
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsTopTenMenuOpen(false)}
                aria-label="Fechar Os Melhores Imóveis"
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handleSelectTopTenMode('price')}
                className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                  topTenMode === 'price'
                    ? 'border-accent bg-accent-soft/80 text-ink shadow-sm'
                    : 'border-line bg-canvas/60 hover:bg-canvas hover:border-line-strong text-ink'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Tag className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink whitespace-nowrap">
                    Melhores Preços
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    Os valores mais baixos e vantajosos da região
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTopTenMode('rating')}
                className={`flex w-full items-center gap-3.5 rounded-2xl border p-4 text-left transition-all duration-200 active:scale-[0.99] ${
                  topTenMode === 'rating'
                    ? 'border-accent bg-accent-soft/80 text-ink shadow-sm'
                    : 'border-line bg-canvas/60 hover:bg-canvas hover:border-line-strong text-ink'
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fef3c7] text-star">
                  <Star className="h-4.5 w-4.5 fill-star-fill text-star-fill" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink whitespace-nowrap">
                    Melhores Avaliações
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-muted">
                    Os mais bem recomendados por quem já morou lá
                  </span>
                </span>
              </button>

              {isTop10Mode && (
                <button
                  type="button"
                  onClick={() => handleSelectTopTenMode('all')}
                  className="w-full min-h-[42px] rounded-xl text-xs font-semibold text-ink-muted hover:text-ink hover:bg-canvas transition-colors whitespace-nowrap"
                >
                  Mostrar todos os imóveis
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {(Boolean(priceCheckPropertyId) || priceCheckMount.shouldRender) &&
        priceCheckProperty && (
          <div
            className={`fixed inset-0 z-[70] flex items-center justify-center bg-canvas/95 backdrop-blur-xl p-5 ${
              !priceCheckPropertyId && priceCheckMount.isClosing ? 'fade-exit' : 'fade-enter'
            }`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="price-check-modal-title"
          >
            <div
              className={`w-full max-w-sm rounded-3xl border border-line bg-surface shadow-[0_20px_50px_rgba(31,37,34,0.14)] p-6 text-center space-y-5 ${
                !priceCheckPropertyId && priceCheckMount.isClosing
                  ? 'sheet-exit'
                  : 'sheet-enter'
              }`}
            >
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-ink-subtle truncate">
                {priceCheckProperty.title}
              </p>
              <h2
                id="price-check-modal-title"
                className="font-display text-lg font-semibold text-ink leading-snug text-balance"
              >
                O valor não bate com o imóvel?
              </h2>
              <p className="text-xs text-ink-muted">
                Sua opinião ajuda quem está procurando aqui.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleConfirmPriceOpinion(priceCheckProperty.id, 'like')}
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-[#9a3e17] px-3 py-2 text-white shadow-sm transition-all duration-75 active:scale-[0.95] hover:brightness-105 whitespace-nowrap"
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <ThumbsDown className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Isso mesmo</span>
                  </span>
                  <span className="text-[11px] opacity-85 font-normal">Não compensa</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleConfirmPriceOpinion(priceCheckProperty.id, 'dislike')
                  }
                  className="flex min-h-[54px] flex-col items-center justify-center rounded-xl bg-accent px-3 py-2 text-white shadow-sm transition-all duration-75 active:scale-[0.95] hover:brightness-105 whitespace-nowrap"
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <ThumbsUp className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>Discordo</span>
                  </span>
                  <span className="text-[11px] opacity-85 font-normal">Vale a pena</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleSaveAndDismissPriceCheck(priceCheckProperty.id)}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl border border-line-strong bg-canvas/70 hover:bg-canvas px-4 text-[13px] font-semibold text-ink transition-all duration-75 active:scale-[0.97]"
              >
                <Heart className="h-4 w-4 shrink-0 text-accent" strokeWidth={2} aria-hidden="true" />
                <span>Eu gostei, vou salvar e volto logo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 z-[80] rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg whitespace-nowrap toast-enter"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
