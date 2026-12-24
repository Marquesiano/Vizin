import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import { ArrowLeft } from 'lucide-react';
import {
  NeighborhoodCheckVote,
  NeighborhoodQuickRating,
  NeighborhoodSentiment,
  NeighborhoodSummary,
  Property,
  RegionSelection,
  ResidentReview,
} from '../types/rental';
import {
  getAllCityOverviewAreas,
  getNeighborhoodsForCity,
  NeighborhoodPoint,
} from '../data/neighborhoods';
import {
  computeNeighborhoodSummary,
  getNeighborhoodRatingKey,
  normalizeCityName,
} from '../utils/storage';

interface NeighborhoodsMapViewProps {
  isActive: boolean;
  region: RegionSelection;
  properties: Property[];
  fallbackProperties: Property[];
  allReviews: ResidentReview[];
  neighborhoodRatings: Record<string, NeighborhoodQuickRating>;
  neighborhoodChecks: NeighborhoodCheckVote[];
  onSubmitNeighborhoodCheck: (
    neighborhoodName: string,
    city: string,
    isDangerous: boolean,
    isNoisy: boolean,
    details?: {
      dangerReason?: string;
      noisyPattern?: string;
      streetName?: string;
    },
  ) => void;
}

const STREET_FREE_TILES = [
  {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 16,
  },
  {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 12,
  },
] as const;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSentimentStyle(
  sentiment: NeighborhoodSentiment,
  isSelected: boolean,
  isHovered: boolean,
): L.PathOptions {
  if (sentiment === 'good') {
    return {
      color: isSelected ? '#0e4a30' : '#196e49',
      weight: isSelected ? 3 : isHovered ? 2.4 : 1.8,
      opacity: 1,
      fillColor: '#2e9b6b',
      fillOpacity: isSelected ? 0.56 : isHovered ? 0.48 : 0.38,
      lineJoin: 'round',
    };
  }
  if (sentiment === 'noisy') {
    return {
      color: isSelected ? '#6e5000' : '#a67c08',
      weight: isSelected ? 3 : isHovered ? 2.4 : 1.8,
      opacity: 1,
      fillColor: '#e8b62c',
      fillOpacity: isSelected ? 0.58 : isHovered ? 0.48 : 0.38,
      lineJoin: 'round',
    };
  }
  if (sentiment === 'bad') {
    return {
      color: isSelected ? '#6e1916' : '#a12d28',
      weight: isSelected ? 3 : isHovered ? 2.4 : 1.8,
      opacity: 1,
      fillColor: '#d94f4a',
      fillOpacity: isSelected ? 0.56 : isHovered ? 0.48 : 0.38,
      lineJoin: 'round',
    };
  }
  if (sentiment === 'mixed') {
    return {
      color: isSelected ? '#455450' : '#7b8c87',
      weight: isSelected ? 3 : isHovered ? 2.4 : 1.8,
      opacity: 1,
      fillColor: '#f2f6f5',
      fillOpacity: isSelected ? 0.8 : isHovered ? 0.72 : 0.62,
      lineJoin: 'round',
    };
  }
  // Unrated
  return {
    color: isSelected ? '#1a453b' : '#567067',
    weight: isSelected ? 2.8 : isHovered ? 2.2 : 1.4,
    opacity: isSelected ? 0.96 : 0.72,
    fillColor: '#e2eae7',
    fillOpacity: isSelected ? 0.42 : isHovered ? 0.32 : 0.2,
    lineJoin: 'round',
  };
}

interface PlacedRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function rectsOverlap(a: PlacedRect, b: PlacedRect): boolean {
  return !(a.x2 < b.x1 || a.x1 > b.x2 || a.y2 < b.y1 || a.y1 > b.y2);
}

const LABEL_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, -10],
  [0, 10],
  [-16, 0],
  [16, 0],
  [-14, -9],
  [14, -9],
  [-14, 9],
  [14, 9],
  [0, -18],
  [0, 18],
];

function estimateLabelBox(name: string, compact: boolean): { w: number; h: number } {
  const charW = compact ? 4.35 : 4.9;
  const maxW = compact ? 58 : 70;
  const singleW = name.length * charW + 4;
  if (singleW <= maxW) {
    return { w: Math.max(24, singleW), h: compact ? 10 : 12 };
  }
  const words = name.split(/\s+/);
  let lines = 1;
  let lineW = 0;
  let maxLineW = 0;
  for (const word of words) {
    const ww = word.length * charW;
    if (lineW === 0) {
      lineW = ww;
    } else if (lineW + charW + ww <= maxW) {
      lineW += charW + ww;
    } else {
      maxLineW = Math.max(maxLineW, lineW);
      lines += 1;
      lineW = ww;
    }
  }
  maxLineW = Math.max(maxLineW, lineW);
  const cappedLines = Math.min(lines, 3);
  return {
    w: Math.max(28, Math.min(maxW + 6, maxLineW + 4)),
    h: cappedLines * (compact ? 9 : 10.5) + 1,
  };
}

interface NeighborhoodRecord {
  point: NeighborhoodPoint;
  marker: L.Marker;
  polygon: L.Polygon | null;
  signature: string;
}

const DANGER_REASONS = [
  'Muito furto',
  'Muito morador de rua',
  'Pessoas estranhas indo e vindo',
  'Alaga facilmente',
] as const;

const NOISE_PATTERNS = [
  'São casos isolados',
  'É barulho o tempo todo',
  'Só em alguns períodos',
] as const;

type PromptStep = 'know' | 'danger' | 'dangerReason' | 'noisy' | 'noisyPattern' | 'street';

interface ActivePromptState {
  neighborhoodId: string;
  neighborhoodName: string;
  city: string;
  step: PromptStep;
  isDangerous: boolean | null;
  isNoisy: boolean | null;
  dangerReason?: string;
  noisyPattern?: string;
}

export function NeighborhoodsMapView({
  isActive,
  region,
  properties,
  fallbackProperties,
  allReviews,
  neighborhoodRatings,
  neighborhoodChecks,
  onSubmitNeighborhoodCheck,
}: NeighborhoodsMapViewProps) {
  const [hasActivated, setHasActivated] = useState(isActive);
  // null = overview map showing only clickable city names (no neighborhood divisions)
  const [focusedCityLabel, setFocusedCityLabel] = useState<string | null>(null);
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<ActivePromptState | null>(null);
  const [streetDraft, setStreetDraft] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const citiesLayerRef = useRef<L.LayerGroup | null>(null);
  const polygonsLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const nbRecordsRef = useRef<Map<string, NeighborhoodRecord>>(new Map());
  const lastFeatureClickAtRef = useRef(0);

  // Track which neighborhoods have already been asked so leaving the tab or switching cities asks the next one
  const askedKeysRef = useRef<Set<string>>(new Set());

  const cityAreas = useMemo(() => getAllCityOverviewAreas(), []);

  useEffect(() => {
    if (isActive && !hasActivated) {
      setHasActivated(true);
    }
  }, [isActive, hasActivated]);

  const focusedCityKey = focusedCityLabel ? normalizeCityName(focusedCityLabel) : null;
  const focusedCenter = useMemo(() => {
    if (!focusedCityKey) return { lat: region.lat, lng: region.lng };
    const area = cityAreas.find((c) => c.cityKey === focusedCityKey);
    return area ? { lat: area.lat, lng: area.lng } : { lat: region.lat, lng: region.lng };
  }, [focusedCityKey, cityAreas, region.lat, region.lng]);

  const focusedNeighborhoods = useMemo(() => {
    if (!focusedCityLabel) return [];
    return getNeighborhoodsForCity(focusedCityLabel, properties, focusedCenter);
  }, [focusedCityLabel, properties, focusedCenter]);

  const summaryMap = useMemo(() => {
    const map = new Map<string, NeighborhoodSummary>();
    for (const nb of focusedNeighborhoods) {
      map.set(
        nb.id,
        computeNeighborhoodSummary(
          nb.city,
          nb.name,
          neighborhoodChecks,
          properties,
          fallbackProperties,
          allReviews,
          neighborhoodRatings,
        ),
      );
    }
    return map;
  }, [
    focusedNeighborhoods,
    neighborhoodChecks,
    properties,
    fallbackProperties,
    allReviews,
    neighborhoodRatings,
  ]);

  const selectedNeighborhood = selectedNeighborhoodId
    ? focusedNeighborhoods.find((n) => n.id === selectedNeighborhoodId) ?? null
    : null;
  const selectedSummary = selectedNeighborhoodId
    ? summaryMap.get(selectedNeighborhoodId) ?? null
    : null;

  const summaryMapRef = useRef(summaryMap);
  summaryMapRef.current = summaryMap;
  const selectedIdRef = useRef(selectedNeighborhoodId);
  selectedIdRef.current = selectedNeighborhoodId;
  const hoveredIdRef = useRef(hoveredId);
  hoveredIdRef.current = hoveredId;

  // Pick 1 unasked neighborhood from the given city (cycles smoothly once all are asked)
  const triggerPromptForCity = useCallback(
    (cityLabel: string) => {
      const displayCity = cityLabel.split(',')[0].trim() || cityLabel;
      const cKey = normalizeCityName(displayCity);
      const area = cityAreas.find((c) => c.cityKey === cKey);
      const nbs = getNeighborhoodsForCity(
        displayCity,
        properties,
        area ? { lat: area.lat, lng: area.lng } : { lat: region.lat, lng: region.lng },
      );
      if (nbs.length === 0) return;

      // Prefer core neighborhoods first, skipping any already asked until all are covered
      let unasked = nbs.filter(
        (nb) => !askedKeysRef.current.has(getNeighborhoodRatingKey(nb.city, nb.name)),
      );
      if (unasked.length === 0) {
        // Reset asked set for this city so the user can keep cycling cleanly
        for (const nb of nbs) {
          askedKeysRef.current.delete(getNeighborhoodRatingKey(nb.city, nb.name));
        }
        unasked = nbs;
      }

      const pool = unasked.filter((nb) => nb.priority <= 2);
      const candidates = pool.length > 0 ? pool : unasked;
      const picked = candidates[Math.floor(Math.random() * candidates.length)];
      if (!picked) return;

      askedKeysRef.current.add(getNeighborhoodRatingKey(picked.city, picked.name));
      setStreetDraft('');
      setPrompt({
        neighborhoodId: picked.id,
        neighborhoodName: picked.name,
        city: picked.city,
        step: 'know',
        isDangerous: null,
        isNoisy: null,
      });
    },
    [cityAreas, properties, region.lat, region.lng],
  );

  const syncNeighborhoodVisuals = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const size = map.getSize();
    if (size.x === 0 || size.y === 0) return;

    const currentSummaries = summaryMapRef.current;
    const currentSelected = selectedIdRef.current;
    const currentHovered = hoveredIdRef.current;
    const records = Array.from(nbRecordsRef.current.values());
    const zoom = map.getZoom();

    records.sort((a, b) => {
      const aSel = a.point.id === currentSelected ? 1 : 0;
      const bSel = b.point.id === currentSelected ? 1 : 0;
      if (aSel !== bSel) return bSel - aSel;

      const aHov = a.point.id === currentHovered ? 1 : 0;
      const bHov = b.point.id === currentHovered ? 1 : 0;
      if (aHov !== bHov) return bHov - aHov;

      const aRated = (currentSummaries.get(a.point.id)?.sentiment ?? 'unrated') !== 'unrated' ? 1 : 0;
      const bRated = (currentSummaries.get(b.point.id)?.sentiment ?? 'unrated') !== 'unrated' ? 1 : 0;
      if (aRated !== bRated) return bRated - aRated;

      if (a.point.priority !== b.point.priority) {
        return a.point.priority - b.point.priority;
      }
      return (b.point.area ?? 0) - (a.point.area ?? 0);
    });

    const placed: PlacedRect[] = [];
    const pad = 0.5;
    const compact = zoom <= 12;

    for (const rec of records) {
      const isSelected = rec.point.id === currentSelected;
      const isHovered = rec.point.id === currentHovered;
      const summary = currentSummaries.get(rec.point.id);
      const sentiment: NeighborhoodSentiment = summary?.sentiment ?? 'unrated';

      if (rec.polygon) {
        rec.polygon.setStyle(getSentimentStyle(sentiment, isSelected, isHovered));
        if (isSelected || isHovered) {
          rec.polygon.bringToFront();
        }
      }

      const pt = map.latLngToContainerPoint([rec.point.lat, rec.point.lng]);
      const name = rec.point.name;
      const { w: approxWidth, h: approxHeight } = estimateLabelBox(name, compact && !isSelected && !isHovered);

      let mode: 'name' | 'dot' = 'dot';
      let chosenDx = 0;
      let chosenDy = 0;

      if (isSelected || isHovered) {
        mode = 'name';
        placed.push({
          x1: pt.x - approxWidth / 2 - pad,
          y1: pt.y - approxHeight / 2 - pad,
          x2: pt.x + approxWidth / 2 + pad,
          y2: pt.y + approxHeight / 2 + pad,
        });
      } else {
        for (const [dx, dy] of LABEL_OFFSETS) {
          const rect: PlacedRect = {
            x1: pt.x + dx - approxWidth / 2 - pad,
            y1: pt.y + dy - approxHeight / 2 - pad,
            x2: pt.x + dx + approxWidth / 2 + pad,
            y2: pt.y + dy + approxHeight / 2 + pad,
          };
          if (!placed.some((p) => rectsOverlap(p, rect))) {
            mode = 'name';
            chosenDx = dx;
            chosenDy = dy;
            placed.push(rect);
            break;
          }
        }
      }

      const sig = `${mode}|${sentiment}|${isSelected ? 1 : 0}|${isHovered ? 1 : 0}|${compact ? 1 : 0}|${chosenDx},${chosenDy}|${name}`;
      if (rec.signature !== sig) {
        rec.signature = sig;
        const safeName = escapeHtml(name);
        const isDarkFill = sentiment === 'good' || sentiment === 'bad';
        const offsetStyle =
          chosenDx !== 0 || chosenDy !== 0
            ? ` style="transform:translate(calc(-50% + ${chosenDx}px),calc(-50% + ${chosenDy}px))"`
            : '';
        const html =
          mode === 'dot'
            ? `<button type="button" class="vizin-nb-dot-btn" title="${safeName}" aria-label="${safeName}"><span class="vizin-nb-dot-status is-${sentiment}"></span></button>`
            : `<button type="button" class="vizin-nb-inline-btn" title="${safeName}" aria-label="${safeName}"><span class="vizin-nb-inline-clean${compact && !isSelected && !isHovered ? ' is-compact' : ''}${isDarkFill ? ' is-on-dark' : ''}${isSelected ? ' is-selected' : ''}${isHovered ? ' is-hovered' : ''}"${offsetStyle}>${safeName}</span></button>`;

        rec.marker.setIcon(
          L.divIcon({
            className: 'vizin-neighborhood-pin',
            html,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        );
      }

      rec.marker.setZIndexOffset(
        isSelected ? 1400 : isHovered ? 1200 : mode === 'name' ? 500 - rec.point.priority * 20 : 60,
      );
    }
  }, []);

  const fitOverview = useCallback(
    (animate: boolean) => {
      const map = mapRef.current;
      if (!map || cityAreas.length === 0) return;
      const size = map.getSize();
      if (size.x === 0 || size.y === 0) return;
      // Frame the main coastal/valley cluster nicely (include all 13 cities)
      const bounds = L.latLngBounds(
        cityAreas.map((c) => [c.lat, c.lng] as L.LatLngTuple),
      );
      map.fitBounds(bounds, {
        padding: [48, 48],
        maxZoom: 11,
        animate,
        duration: animate ? 0.35 : 0,
      });
    },
    [cityAreas],
  );

  const fitCity = useCallback((points: NeighborhoodPoint[], animate: boolean) => {
    const map = mapRef.current;
    if (!map || points.length === 0) return;
    const size = map.getSize();
    if (size.x === 0 || size.y === 0) return;
    const core = points.filter((p) => p.priority <= 2);
    const target = core.length >= 3 ? core : points;
    const coords: L.LatLngTuple[] = [];
    for (const p of target) {
      if (p.ring && p.ring.length >= 3) {
        for (const r of p.ring) coords.push([r[0], r[1]]);
      } else {
        coords.push([p.lat, p.lng]);
      }
    }
    if (coords.length === 0) return;
    map.fitBounds(L.latLngBounds(coords), {
      padding: [24, 24],
      maxZoom: 14,
      animate,
      duration: animate ? 0.35 : 0,
    });
  }, []);

  const handleSelectCity = useCallback(
    (cityName: string) => {
      lastFeatureClickAtRef.current = Date.now();
      setSelectedNeighborhoodId(null);
      setHoveredId(null);
      setFocusedCityLabel(cityName);
      triggerPromptForCity(cityName);
    },
    [triggerPromptForCity],
  );

  const handleBackToCities = () => {
    setSelectedNeighborhoodId(null);
    setHoveredId(null);
    setFocusedCityLabel(null);
  };

  // Initialize Leaflet map with street-free neutral light gray basemap
  useEffect(() => {
    if (!hasActivated || !mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [region.lat, region.lng],
      zoom: 10,
      minZoom: 8,
      maxZoom: 16,
      zoomControl: true,
      scrollWheelZoom: true,
      attributionControl: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
      inertiaDeceleration: 3000,
    });

    let activeLayerIndex = 0;
    let activeTileLayer: L.TileLayer | null = null;
    let errorCount = 0;

    const attachTiles = (index: number) => {
      const cfg = STREET_FREE_TILES[index];
      if (!cfg) return;
      if (activeTileLayer) map.removeLayer(activeTileLayer);
      errorCount = 0;
      const next = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
        maxNativeZoom: cfg.maxZoom,
        keepBuffer: 3,
      });
      next.on('tileerror', () => {
        errorCount += 1;
        if (errorCount >= 4 && activeLayerIndex + 1 < STREET_FREE_TILES.length) {
          activeLayerIndex += 1;
          attachTiles(activeLayerIndex);
        }
      });
      next.addTo(map);
      next.bringToBack();
      activeTileLayer = next;
    };

    attachTiles(0);

    const citiesLayer = L.layerGroup().addTo(map);
    const polygonsLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    map.on('click', () => {
      if (Date.now() - lastFeatureClickAtRef.current < 180) return;
      setSelectedNeighborhoodId(null);
    });

    map.on('zoomend moveend', () => {
      syncNeighborhoodVisuals();
    });

    mapRef.current = map;
    citiesLayerRef.current = citiesLayer;
    polygonsLayerRef.current = polygonsLayer;
    markersLayerRef.current = markersLayer;

    const containerEl = mapContainerRef.current;
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      syncNeighborhoodVisuals();
    });
    resizeObserver.observe(containerEl);

    return () => {
      resizeObserver.disconnect();
      nbRecordsRef.current.clear();
      map.remove();
      mapRef.current = null;
      citiesLayerRef.current = null;
      polygonsLayerRef.current = null;
      markersLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActivated]);

  // Render EITHER clickable city names (overview, NO neighborhood divisions) OR selected city's neighborhood divisions
  useEffect(() => {
    const map = mapRef.current;
    const citiesLayer = citiesLayerRef.current;
    const polygonsLayer = polygonsLayerRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !citiesLayer || !polygonsLayer || !markersLayer || !hasActivated) return;

    citiesLayer.clearLayers();
    polygonsLayer.clearLayers();
    markersLayer.clearLayers();
    nbRecordsRef.current.clear();

    if (!focusedCityLabel) {
      // Overview mode: subtle city footprint + clickable city names only (no neighborhood divisions)
      for (const city of cityAreas) {
        for (const ring of city.rings) {
          const poly = L.polygon(ring, {
            color: 'transparent',
            weight: 0,
            fillColor: '#0f5c4d',
            fillOpacity: 0.09,
          });
          poly.on('click', (ev) => {
            L.DomEvent.stopPropagation(ev);
            handleSelectCity(city.name);
          });
          poly.addTo(citiesLayer);
        }

        const safeCity = escapeHtml(city.name);
        const cityMarker = L.marker([city.lat, city.lng], {
          icon: L.divIcon({
            className: 'vizin-city-pin',
            html: `<button type="button" class="vizin-city-btn" title="Ver bairros de ${safeCity}" aria-label="Ver bairros de ${safeCity}">${safeCity}</button>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          keyboard: false,
          zIndexOffset: 300,
        });
        cityMarker.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          handleSelectCity(city.name);
        });
        cityMarker.addTo(citiesLayer);
      }

      if (isActive) {
        const raf = window.requestAnimationFrame(() => {
          map.invalidateSize({ animate: false });
          fitOverview(false);
        });
        return () => window.cancelAnimationFrame(raf);
      }
      return;
    }

    // Focused city mode: draw larger polygons first so smaller overlapping neighborhoods remain clickable on top
    const sortedForDraw = [...focusedNeighborhoods].sort(
      (a, b) => (b.area ?? 0) - (a.area ?? 0),
    );
    for (const point of sortedForDraw) {
      let polygon: L.Polygon | null = null;
      if (point.ring && point.ring.length >= 3) {
        polygon = L.polygon(point.ring, getSentimentStyle('unrated', false, false));
        polygon.on('mouseover', () => setHoveredId(point.id));
        polygon.on('mouseout', () =>
          setHoveredId((prev) => (prev === point.id ? null : prev)),
        );
        polygon.on('click', (ev) => {
          L.DomEvent.stopPropagation(ev);
          lastFeatureClickAtRef.current = Date.now();
          setSelectedNeighborhoodId((prev) => (prev === point.id ? null : point.id));
        });
        polygon.addTo(polygonsLayer);
      }

      const marker = L.marker([point.lat, point.lng], {
        icon: L.divIcon({
          className: 'vizin-neighborhood-pin',
          html: '',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        keyboard: false,
      });
      marker.on('mouseover', () => setHoveredId(point.id));
      marker.on('mouseout', () =>
        setHoveredId((prev) => (prev === point.id ? null : prev)),
      );
      marker.on('click', (ev) => {
        L.DomEvent.stopPropagation(ev);
        lastFeatureClickAtRef.current = Date.now();
        setSelectedNeighborhoodId((prev) => (prev === point.id ? null : point.id));
      });
      marker.addTo(markersLayer);

      nbRecordsRef.current.set(point.id, {
        point,
        marker,
        polygon,
        signature: '',
      });
    }

    syncNeighborhoodVisuals();

    const raf = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
      fitCity(focusedNeighborhoods, true);
      window.setTimeout(() => syncNeighborhoodVisuals(), 380);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [
    focusedCityLabel,
    focusedNeighborhoods,
    cityAreas,
    hasActivated,
    isActive,
    handleSelectCity,
    fitOverview,
    fitCity,
    syncNeighborhoodVisuals,
  ]);

  // Ensure proper sizing & overview fit whenever tab becomes visible
  useEffect(() => {
    if (!isActive || !mapRef.current) return;
    const timer = window.setTimeout(() => {
      const map = mapRef.current;
      if (!map) return;
      map.invalidateSize({ animate: false });
      if (!focusedCityLabel) {
        fitOverview(false);
      } else {
        syncNeighborhoodVisuals();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [isActive, focusedCityLabel, fitOverview, syncNeighborhoodVisuals]);

  useEffect(() => {
    syncNeighborhoodVisuals();
  }, [summaryMap, selectedNeighborhoodId, hoveredId, syncNeighborhoodVisuals]);

  // Rapid dynamic prompt handlers (1-tap advance, closes immediately on completion)
  const finalizePrompt = (
    current: ActivePromptState,
    isDangerous: boolean,
    isNoisy: boolean,
    dangerReason?: string,
    noisyPattern?: string,
    streetName?: string,
  ) => {
    onSubmitNeighborhoodCheck(current.neighborhoodName, current.city, isDangerous, isNoisy, {
      dangerReason,
      noisyPattern,
      streetName: streetName?.trim() || undefined,
    });
    setSelectedNeighborhoodId(current.neighborhoodId);
    setStreetDraft('');
    setPrompt(null);
  };

  const handleKnowAnswer = (knows: boolean) => {
    if (!prompt) return;
    if (!knows) {
      setStreetDraft('');
      setPrompt(null);
      return;
    }
    setPrompt({ ...prompt, step: 'danger' });
  };

  const handleDangerAnswer = (isDangerous: boolean) => {
    if (!prompt) return;
    if (isDangerous) {
      setPrompt({ ...prompt, isDangerous: true, step: 'dangerReason' });
    } else {
      setPrompt({ ...prompt, isDangerous: false, dangerReason: undefined, step: 'noisy' });
    }
  };

  const handleDangerReason = (reason: string) => {
    if (!prompt) return;
    setPrompt({ ...prompt, isDangerous: true, dangerReason: reason, step: 'noisy' });
  };

  const handleNoisyAnswer = (isNoisy: boolean) => {
    if (!prompt || prompt.isDangerous === null) return;
    if (isNoisy) {
      setPrompt({ ...prompt, isNoisy: true, step: 'noisyPattern' });
      return;
    }
    if (prompt.isDangerous) {
      setPrompt({ ...prompt, isNoisy: false, noisyPattern: undefined, step: 'street' });
      return;
    }
    // Neither dangerous nor noisy: save immediately with zero extra steps
    finalizePrompt(prompt, false, false);
  };

  const handleNoisyPattern = (pattern: string) => {
    if (!prompt || prompt.isDangerous === null) return;
    setPrompt({ ...prompt, isNoisy: true, noisyPattern: pattern, step: 'street' });
  };

  const handleFinishStreet = () => {
    if (!prompt || prompt.isDangerous === null || prompt.isNoisy === null) return;
    const cleaned = streetDraft.trim();
    if (!cleaned) return;
    finalizePrompt(
      prompt,
      prompt.isDangerous,
      prompt.isNoisy,
      prompt.dangerReason,
      prompt.noisyPattern,
      cleaned,
    );
  };

  return (
    <section
      className="relative w-full"
      aria-label="Mapa de bairros e avaliações"
    >
      <div className="relative h-[calc(100dvh-112px)] md:h-[calc(100dvh-64px)] min-h-[480px] w-full isolate overflow-hidden bg-[#dde5e7] vizin-clean-atlas">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Minimal Back button only when zoomed into a city */}
        {focusedCityLabel && (
          <button
            type="button"
            onClick={handleBackToCities}
            aria-label="Voltar para todas as cidades"
            className="absolute top-3 left-14 z-[400] inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface/95 backdrop-blur-sm px-3.5 text-xs font-semibold text-ink shadow-sm hover:bg-surface active:scale-95 transition-all cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Cidades</span>
          </button>
        )}

        {/* Bottom Caption: ONLY appears when a neighborhood is clicked or right after voting */}
        {focusedCityLabel && selectedNeighborhood && selectedSummary && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-4 left-4 right-4 z-[420] flex justify-center"
          >
            <p className="max-w-xl rounded-xl border border-line/80 bg-surface/95 backdrop-blur-md px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-ink shadow-md">
              <span
                className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${
                  selectedSummary.sentiment === 'good'
                    ? 'bg-[#2e9b6b]'
                    : selectedSummary.sentiment === 'noisy'
                      ? 'bg-[#e8b62c]'
                      : selectedSummary.sentiment === 'bad'
                        ? 'bg-[#d94f4a]'
                        : selectedSummary.sentiment === 'mixed'
                          ? 'bg-[#e6ecea] border border-[#7b8c87]'
                          : 'bg-[#cbd5d2]'
                }`}
                aria-hidden="true"
              />
              {selectedSummary.caption}
            </p>
          </div>
        )}

        {/* Rapid Mandatory Neighborhood Evaluation Prompt (portaled above bottom nav & map stacking context) */}
        {prompt &&
          isActive &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4 fade-enter"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="nb-rapid-prompt-title"
            >
              <div className="w-full max-w-sm rounded-2xl border border-line bg-surface shadow-[0_22px_54px_rgba(24,32,29,0.28)] px-6 py-6 text-center space-y-4 sheet-enter">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-ink-subtle">
                    {prompt.city}
                    {prompt.step !== 'know' ? ` · ${prompt.neighborhoodName}` : ''}
                  </p>
                  <h2
                    id="nb-rapid-prompt-title"
                    className="font-display text-lg font-bold text-ink leading-snug text-balance"
                  >
                    {prompt.step === 'know'
                      ? `Você conhece o bairro ${prompt.neighborhoodName}?`
                      : prompt.step === 'danger'
                        ? 'O bairro é perigoso?'
                        : prompt.step === 'dangerReason'
                          ? 'Qual o principal motivo?'
                          : prompt.step === 'noisy'
                            ? 'É barulhento?'
                            : prompt.step === 'noisyPattern'
                              ? 'Como é o barulho?'
                              : 'Qual rua precisa de atenção?'}
                  </h2>
                  {prompt.step === 'street' && (
                    <p className="text-xs text-ink-muted leading-relaxed pt-1">
                      Escreva o nome da rua para que ela receba atenção e melhorias — assim não generalizamos o bairro inteiro e ajudamos quem procura morar por perto.
                    </p>
                  )}
                </div>

                {prompt.step === 'know' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleKnowAnswer(false)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-line-strong bg-white hover:bg-canvas px-4 text-sm font-bold text-ink shadow-xs transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKnowAnswer(true)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-accent hover:bg-accent-hover px-4 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Sim
                    </button>
                  </div>
                )}

                {prompt.step === 'danger' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDangerAnswer(false)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#2e9b6b] hover:bg-[#248058] px-4 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDangerAnswer(true)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#d94f4a] hover:bg-[#be3f3a] px-4 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Sim
                    </button>
                  </div>
                )}

                {prompt.step === 'dangerReason' && (
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {DANGER_REASONS.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => handleDangerReason(reason)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line-strong bg-white hover:bg-[#fdecec] hover:border-[#d94f4a]/50 px-4 text-sm font-semibold text-ink transition-all active:scale-[0.98] cursor-pointer"
                      >
                        {reason}?
                      </button>
                    ))}
                  </div>
                )}

                {prompt.step === 'noisy' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleNoisyAnswer(false)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#2e9b6b] hover:bg-[#248058] px-4 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Não
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNoisyAnswer(true)}
                      className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#e8b62c] hover:bg-[#cfa01e] px-4 text-sm font-bold text-[#1f2522] shadow-sm transition-all active:scale-[0.97] cursor-pointer"
                    >
                      Sim
                    </button>
                  </div>
                )}

                {prompt.step === 'noisyPattern' && (
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {NOISE_PATTERNS.map((pattern) => (
                      <button
                        key={pattern}
                        type="button"
                        onClick={() => handleNoisyPattern(pattern)}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line-strong bg-white hover:bg-[#fef6dc] hover:border-[#d9a81f]/60 px-4 text-sm font-semibold text-ink transition-all active:scale-[0.98] cursor-pointer"
                      >
                        {pattern}?
                      </button>
                    ))}
                  </div>
                )}

                {prompt.step === 'street' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleFinishStreet();
                    }}
                    className="space-y-3 pt-1"
                  >
                    <input
                      type="text"
                      required
                      autoFocus
                      value={streetDraft}
                      onChange={(e) => setStreetDraft(e.target.value)}
                      placeholder="Ex.: Rua XV de Novembro"
                      className="w-full min-h-[46px] rounded-xl border border-line-strong bg-white px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                    />
                    <button
                      type="submit"
                      disabled={!streetDraft.trim()}
                      className="inline-flex w-full min-h-[46px] items-center justify-center rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-45 disabled:hover:bg-accent disabled:cursor-not-allowed px-4 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                    >
                      Salvar
                    </button>
                  </form>
                )}
              </div>
            </div>,
            document.body,
          )}
      </div>
    </section>
  );
}
