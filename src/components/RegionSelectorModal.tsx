import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, X } from 'lucide-react';
import { Agency, Property, RegionPreset, RegionSelection } from '../types/rental';
import { DEFAULT_REGION, REGION_PRESETS } from '../data/catalog';
import { distanceKm, formatBRL, formatDistance, normalizeCityName } from '../utils/storage';
import { useAnimatedMount } from '../hooks/useAnimatedMount';

interface RegionSelectorModalProps {
  isOpen: boolean;
  currentRegion: RegionSelection;
  properties: Property[];
  agencyMap: Map<string, Agency>;
  onApply: (region: RegionSelection) => void;
  onOpenProperty: (propertyId: string) => void;
  onClose: () => void;
}

interface MarkerEntry {
  propertyId: string;
  marker: L.CircleMarker;
  cityKey: string;
  km: number;
  inside: boolean;
  priceLabel: string;
  hasTooltip: boolean;
}

const PRICE_LABEL_MIN_ZOOM = 13;
const MAX_VISIBLE_LABELS = 40;

function formatCompactPrice(value: number): string {
  if (value >= 1_000_000) {
    const millions = (value / 1_000_000).toFixed(1).replace('.', ',');
    return `R$ ${millions} mi`;
  }
  if (value >= 10_000) {
    const thousands = Math.round(value / 1_000);
    return `R$ ${thousands} mil`;
  }
  return `R$ ${Math.round(value).toLocaleString('pt-BR')}`;
}

const INSIDE_STYLE: L.CircleMarkerOptions = {
  radius: 7,
  fillColor: '#0f5c4d',
  fillOpacity: 0.94,
  color: '#ffffff',
  weight: 1.75,
};

const OUTSIDE_STYLE: L.CircleMarkerOptions = {
  radius: 6,
  fillColor: '#8d9692',
  fillOpacity: 0.72,
  color: '#ffffff',
  weight: 1.5,
};

const SELECTED_STYLE: L.CircleMarkerOptions = {
  radius: 10,
  fillColor: '#0f5c4d',
  fillOpacity: 1,
  color: '#ffffff',
  weight: 3,
};

function findNearestPresetLabel(lat: number, lng: number): string {
  let closest: RegionPreset = REGION_PRESETS[0];
  let minDist = Infinity;
  for (const preset of REGION_PRESETS) {
    const d = distanceKm(lat, lng, preset.lat, preset.lng);
    if (d < minDist) {
      minDist = d;
      closest = preset;
    }
  }
  if (minDist <= 12) return closest.label;
  if (minDist <= 40) return closest.label;
  return `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
}

function getCityOnly(label: string): string {
  return label.split(',')[0].trim();
}

export function RegionSelectorModal({
  isOpen,
  currentRegion,
  properties,
  agencyMap,
  onApply,
  onOpenProperty,
  onClose,
}: RegionSelectorModalProps) {
  const { shouldRender, isClosing } = useAnimatedMount(isOpen, 100);
  const [draft, setDraft] = useState<RegionSelection>(currentRegion);
  const [previewPropertyId, setPreviewPropertyId] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const propertyLayerRef = useRef<L.LayerGroup | null>(null);
  const markerEntriesRef = useRef<Map<string, MarkerEntry>>(new Map());
  const reverseAbortRef = useRef<AbortController | null>(null);
  const wasOpenRef = useRef(false);
  const fitTimerRef = useRef<number | null>(null);
  const isDraggingSliderRef = useRef(false);
  const skipFitBoundsRef = useRef(false);
  const lastMarkerClickAtRef = useRef(0);

  const selectPropertyOnMap = (propertyId: string) => {
    lastMarkerClickAtRef.current = Date.now();
    setPreviewPropertyId(propertyId);
  };

  const attachTooltipClick = (entry: MarkerEntry, propertyId: string) => {
    const el = entry.marker.getTooltip()?.getElement();
    if (!el || el.dataset.vizinBound === propertyId) return;
    el.dataset.vizinBound = propertyId;
    const handlePointer = (ev: Event) => {
      ev.stopPropagation();
    };
    const handleClick = (ev: Event) => {
      ev.preventDefault();
      ev.stopPropagation();
      selectPropertyOnMap(propertyId);
    };
    el.addEventListener('pointerdown', handlePointer);
    el.addEventListener('mousedown', handlePointer);
    el.addEventListener('touchstart', handlePointer, { passive: true });
    el.addEventListener('click', handleClick);
  };

  const syncVisiblePriceLabels = () => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = map.getZoom();

    if (zoom < PRICE_LABEL_MIN_ZOOM) {
      for (const entry of markerEntriesRef.current.values()) {
        if (entry.hasTooltip) {
          entry.marker.unbindTooltip();
          entry.hasTooltip = false;
        }
      }
      return;
    }

    const bounds = map.getBounds().pad(0.05);
    const candidates: MarkerEntry[] = [];
    for (const entry of markerEntriesRef.current.values()) {
      if (bounds.contains(entry.marker.getLatLng())) {
        candidates.push(entry);
      } else if (entry.hasTooltip) {
        entry.marker.unbindTooltip();
        entry.hasTooltip = false;
      }
    }

    // Prioritize current city markers first so labels stay relevant
    candidates.sort((a, b) => Number(b.inside) - Number(a.inside));

    const occupied = new Set<string>();
    let shown = 0;

    for (const entry of candidates) {
      const pt = map.latLngToContainerPoint(entry.marker.getLatLng());
      const cellKey = `${Math.round(pt.x / 60)}:${Math.round(pt.y / 22)}`;
      const canShow = shown < MAX_VISIBLE_LABELS && !occupied.has(cellKey);

      if (canShow) {
        occupied.add(cellKey);
        shown += 1;
        const nextClass = entry.inside
          ? 'vizin-map-price-label'
          : 'vizin-map-price-label-outside';
        if (!entry.hasTooltip) {
          entry.marker.bindTooltip(entry.priceLabel, {
            permanent: true,
            interactive: true,
            direction: 'top',
            offset: [0, -7],
            className: nextClass,
          });
          entry.hasTooltip = true;
        } else {
          const tooltip = entry.marker.getTooltip();
          if (tooltip && tooltip.options.className !== nextClass) {
            entry.marker.unbindTooltip();
            entry.marker.bindTooltip(entry.priceLabel, {
              permanent: true,
              interactive: true,
              direction: 'top',
              offset: [0, -7],
              className: nextClass,
            });
          }
        }
        attachTooltipClick(entry, entry.propertyId);
      } else if (entry.hasTooltip) {
        entry.marker.unbindTooltip();
        entry.hasTooltip = false;
      }
    }
  };

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraft(currentRegion);
      setPreviewPropertyId(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, currentRegion]);

  const draftCityKey = useMemo(() => normalizeCityName(draft.label), [draft.label]);

  // Precompute distances from current draft center (only recalculates when lat/lng changes, NOT on radius slider drag)
  const distancesFromCenter = useMemo(() => {
    const map = new Map<string, number>();
    for (const property of properties) {
      map.set(property.id, distanceKm(draft.lat, draft.lng, property.lat, property.lng));
    }
    return map;
  }, [properties, draft.lat, draft.lng]);

  const insideCount = useMemo(() => {
    let count = 0;
    for (const property of properties) {
      if (normalizeCityName(property.city) !== draftCityKey) continue;
      const km = distancesFromCenter.get(property.id) ?? Infinity;
      if (km <= draft.radiusKm) count += 1;
    }
    return count;
  }, [properties, draftCityKey, distancesFromCenter, draft.radiusKm]);

  const reverseGeocodeLabel = async (lat: number, lng: number) => {
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;

    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=10&accept-language=pt-BR`;
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      const addr = data?.address;
      const city =
        addr?.city ||
        addr?.town ||
        addr?.municipality ||
        addr?.village ||
        addr?.county;
      if (city) {
        setDraft((prev) => ({ ...prev, label: String(city) }));
      }
    } catch {
      // Nearest preset fallback is already applied immediately
    }
  };

  const moveCenter = (lat: number, lng: number, labelOverride?: string) => {
    const immediateLabel = labelOverride ?? findNearestPresetLabel(lat, lng);
    setDraft((prev) => ({ ...prev, lat, lng, label: immediateLabel }));
    if (!labelOverride) {
      void reverseGeocodeLabel(lat, lng);
    }
  };

  const scheduleFitBounds = (animate = true) => {
    const map = mapRef.current;
    const circle = circleRef.current;
    if (!map || !circle) return;
    if (fitTimerRef.current !== null) {
      window.clearTimeout(fitTimerRef.current);
    }
    fitTimerRef.current = window.setTimeout(() => {
      try {
        map.fitBounds(circle.getBounds(), {
          padding: [20, 20],
          maxZoom: 14,
          animate,
          duration: animate ? 0.18 : 0,
        });
      } catch {
        // Ignore if modal closed mid-animation
      }
    }, 50);
  };

  // Initialize lightweight canvas-backed Leaflet map
  useEffect(() => {
    if (!shouldRender || !mapContainerRef.current) return;

    const canvasRenderer = L.canvas({ padding: 0.5, tolerance: 14 });

    const map = L.map(mapContainerRef.current, {
      center: [currentRegion.lat, currentRegion.lng],
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: true,
      preferCanvas: true,
      renderer: canvasRenderer,
      fadeAnimation: false,
      markerZoomAnimation: false,
      inertiaDeceleration: 3000,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
      updateWhenIdle: false,
      updateWhenZooming: false,
      keepBuffer: 2,
      crossOrigin: true,
    }).addTo(map);

    const circle = L.circle([currentRegion.lat, currentRegion.lng], {
      radius: currentRegion.radiusKm * 1000,
      color: '#0f5c4d',
      weight: 2,
      opacity: 0.85,
      fillColor: '#0f5c4d',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(map);

    const centerIcon = L.divIcon({
      className: 'vizin-center-pin',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:#0f5c4d;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,92,77,0.45);cursor:grab;"></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const centerMarker = L.marker([currentRegion.lat, currentRegion.lng], {
      icon: centerIcon,
      draggable: true,
      zIndexOffset: 500,
    }).addTo(map);

    centerMarker.on('dragend', () => {
      const pos = centerMarker.getLatLng();
      moveCenter(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (Date.now() - lastMarkerClickAtRef.current < 160) return;
      setPreviewPropertyId(null);
      if (map.getZoom() >= PRICE_LABEL_MIN_ZOOM) {
        skipFitBoundsRef.current = true;
      }
      moveCenter(e.latlng.lat, e.latlng.lng);
      syncVisiblePriceLabels();
    });

    map.on('zoomend moveend', () => {
      syncVisiblePriceLabels();
    });

    const propertyLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    circleRef.current = circle;
    centerMarkerRef.current = centerMarker;
    propertyLayerRef.current = propertyLayer;

    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      map.fitBounds(circle.getBounds(), { padding: [20, 20], maxZoom: 14, animate: false });
      syncVisiblePriceLabels();
    }, 50);

    return () => {
      window.clearTimeout(timer);
      if (fitTimerRef.current !== null) {
        window.clearTimeout(fitTimerRef.current);
        fitTimerRef.current = null;
      }
      reverseAbortRef.current?.abort();
      markerEntriesRef.current.clear();
      map.remove();
      mapRef.current = null;
      circleRef.current = null;
      centerMarkerRef.current = null;
      propertyLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldRender]);

  // Build canvas circleMarkers once per property list / mount
  useEffect(() => {
    const layer = propertyLayerRef.current;
    if (!layer) return;

    layer.clearLayers();
    markerEntriesRef.current.clear();

    for (const property of properties) {
      const cityKey = normalizeCityName(property.city);
      const km = distancesFromCenter.get(property.id) ?? Infinity;
      const inside = cityKey === draftCityKey && km <= draft.radiusKm;
      const marker = L.circleMarker([property.lat, property.lng], {
        ...(inside ? INSIDE_STYLE : OUTSIDE_STYLE),
        interactive: true,
        bubblingMouseEvents: false,
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        selectPropertyOnMap(property.id);
      });

      marker.addTo(layer);
      markerEntriesRef.current.set(property.id, {
        propertyId: property.id,
        marker,
        cityKey,
        km,
        inside,
        priceLabel: formatCompactPrice(property.rent),
        hasTooltip: false,
      });
    }
    syncVisiblePriceLabels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldRender, properties]);

  // Update center marker, circle, and marker colors cheaply (zero DOM teardown!)
  useEffect(() => {
    const map = mapRef.current;
    const circle = circleRef.current;
    const centerMarker = centerMarkerRef.current;
    if (!map || !circle || !centerMarker) return;

    const latLng: L.LatLngExpression = [draft.lat, draft.lng];
    centerMarker.setLatLng(latLng);
    circle.setLatLng(latLng);
    circle.setRadius(draft.radiusKm * 1000);

    // Update marker fill styles only when inside/outside state actually flips
    for (const [id, entry] of markerEntriesRef.current.entries()) {
      const km = distancesFromCenter.get(id) ?? Infinity;
      const inside = entry.cityKey === draftCityKey && km <= draft.radiusKm;
      entry.km = km;
      if (inside !== entry.inside) {
        entry.inside = inside;
        if (id !== previewPropertyId) {
          entry.marker.setStyle(inside ? INSIDE_STYLE : OUTSIDE_STYLE);
        }
      }
    }

    syncVisiblePriceLabels();

    if (skipFitBoundsRef.current) {
      skipFitBoundsRef.current = false;
    } else if (!isDraggingSliderRef.current) {
      scheduleFitBounds(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.lat, draft.lng, draft.radiusKm, draftCityKey, distancesFromCenter]);

  // Highlight selected property marker without refitting map bounds
  useEffect(() => {
    for (const [id, entry] of markerEntriesRef.current.entries()) {
      const isSelected = id === previewPropertyId;
      entry.marker.setStyle(
        isSelected ? SELECTED_STYLE : entry.inside ? INSIDE_STYLE : OUTSIDE_STYLE,
      );
      if (isSelected) {
        entry.marker.bringToFront();
      }
    }
  }, [previewPropertyId]);

  if (!shouldRender) return null;

  const previewProperty = previewPropertyId
    ? properties.find((p) => p.id === previewPropertyId) ?? null
    : null;
  const previewKm = previewProperty
    ? distancesFromCenter.get(previewProperty.id) ?? 0
    : 0;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 backdrop-blur-[2px] ${
        isClosing ? 'fade-exit' : 'fade-enter'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="region-modal-title"
    >
      <div
        className={`flex h-[100dvh] max-h-[100dvh] md:h-[88dvh] md:max-h-[820px] w-full max-w-2xl flex-col md:rounded-2xl bg-surface shadow-2xl overflow-hidden ${
          isClosing ? 'detail-exit' : 'detail-enter'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="md:hidden pt-1.5 pb-0.5 flex justify-center shrink-0">
          <div className="h-1 w-9 rounded-full bg-line-strong" aria-hidden="true" />
        </div>

        {/* Ultra-compact Header (city name + close) */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-line shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
            <h2
              id="region-modal-title"
              className="font-display text-sm sm:text-base font-semibold text-ink truncate"
            >
              {getCityOnly(draft.label)}
            </h2>
            <span className="text-xs font-medium text-ink-subtle truncate">
              · Mapa · toque em um imóvel
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar mapa"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-canvas hover:text-ink transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Maximized Interactive Canvas Map */}
        <div className="relative flex-1 min-h-[280px] w-full isolate overflow-hidden bg-[#e9edf0]">
          <div ref={mapContainerRef} className="h-full w-full" />

          {previewProperty && (
            <div className="absolute bottom-3 left-3 right-3 z-[400]">
              <div
                role="button"
                tabIndex={0}
                onClick={() => onOpenProperty(previewProperty.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenProperty(previewProperty.id);
                  }
                }}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 shadow-lg cursor-pointer hover:border-accent/40 active:scale-[0.99] transition-all"
              >
                <div className="min-w-0">
                  <p className="text-xs text-ink-subtle truncate">
                    {agencyMap.get(previewProperty.agencyId)?.name} ·{' '}
                    {previewProperty.neighborhood} · {formatDistance(previewKm)}
                  </p>
                  <p className="text-sm font-semibold text-ink truncate">
                    {previewProperty.title}
                  </p>
                  <p className="text-xs font-medium text-accent tabular-nums">
                    {formatBRL(previewProperty.rent)}
                    {previewProperty.purpose !== 'sale' ? '/mês' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenProperty(previewProperty.id);
                    }}
                    className="min-h-[38px] rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
                  >
                    Abrir
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewPropertyId(null);
                    }}
                    aria-label="Fechar prévia"
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-subtle hover:bg-canvas"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Compact Footer */}
        <div className="relative z-[500] px-4 py-2.5 border-t border-line bg-surface space-y-2 shrink-0 pb-safe shadow-[0_-4px_14px_rgba(17,24,39,0.06)]">
          <div className="flex items-center gap-3">
            <label
              htmlFor="radius-slider"
              className="text-xs font-semibold text-ink whitespace-nowrap shrink-0"
            >
              Área
            </label>
            <input
              id="radius-slider"
              type="range"
              min={1}
              max={60}
              step={1}
              value={draft.radiusKm}
              onPointerDown={() => {
                isDraggingSliderRef.current = true;
              }}
              onPointerUp={() => {
                isDraggingSliderRef.current = false;
                scheduleFitBounds(true);
              }}
              onTouchEnd={() => {
                isDraggingSliderRef.current = false;
                scheduleFitBounds(true);
              }}
              onChange={(e) => {
                const nextRadius = Number(e.target.value);
                if (Number.isFinite(nextRadius)) {
                  setDraft((prev) => ({ ...prev, radiusKm: nextRadius }));
                }
              }}
              className="flex-1 h-6 rounded-lg appearance-none bg-transparent accent-[#0f5c4d] cursor-pointer touch-pan-x pointer-events-auto"
            />
            <span className="font-display text-xs font-semibold text-ink-muted tabular-nums whitespace-nowrap shrink-0 min-w-[68px] text-right">
              {insideCount} {insideCount === 1 ? 'imóvel' : 'imóveis'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {getCityOnly(draft.label) !== getCityOnly(DEFAULT_REGION.label) ? (
              <button
                type="button"
                onClick={() => setDraft(DEFAULT_REGION)}
                className="min-h-[42px] px-3.5 rounded-xl border border-line text-xs font-semibold text-ink-muted hover:bg-canvas hover:text-ink transition-colors whitespace-nowrap shrink-0"
              >
                {getCityOnly(DEFAULT_REGION.label)}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-3.5 rounded-xl border border-line text-xs font-semibold text-ink-muted hover:bg-canvas hover:text-ink transition-colors whitespace-nowrap shrink-0"
              >
                Cancelar
              </button>
            )}
            <button
              type="button"
              onClick={() => onApply(draft)}
              className="flex-1 min-h-[42px] rounded-xl bg-accent hover:bg-accent-hover active:scale-[0.98] px-4 text-sm font-semibold text-white transition-all duration-75 whitespace-nowrap"
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
