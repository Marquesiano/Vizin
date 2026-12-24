import { useEffect, useMemo, useRef, useState } from 'react';

const UPDATE_INTERVAL_MS = 18000;

type ScheduleBand = 'day' | 'evening' | 'late' | 'midnight' | 'overnight';

interface BandConfig {
  band: ScheduleBand;
  activeRatio: number;
  minCount: number;
  maxCount: number;
  ensureAtLeastOne: boolean;
}

function getScheduleConfig(now: Date = new Date()): BandConfig {
  const minutes = now.getHours() * 60 + now.getMinutes();

  // 01:30 – 06:59: 0 for all listings
  if (minutes >= 90 && minutes < 420) {
    return {
      band: 'overnight',
      activeRatio: 0,
      minCount: 0,
      maxCount: 0,
      ensureAtLeastOne: false,
    };
  }

  // 00:00 – 01:29: 1 viewer in ~1 out of every 6–7 listings
  if (minutes < 90) {
    return {
      band: 'midnight',
      activeRatio: 1 / 6.5,
      minCount: 1,
      maxCount: 1,
      ensureAtLeastOne: false,
    };
  }

  // 23:00 – 23:59: only 1 viewer in a few listings
  if (minutes >= 1380) {
    return {
      band: 'late',
      activeRatio: 0.35,
      minCount: 1,
      maxCount: 1,
      ensureAtLeastOne: false,
    };
  }

  // 21:00 – 22:59: 1 to 2 viewers per listing
  if (minutes >= 1260) {
    return {
      band: 'evening',
      activeRatio: 0.72,
      minCount: 1,
      maxCount: 2,
      ensureAtLeastOne: true,
    };
  }

  // 07:00 – 20:59: normal daytime activity
  return {
    band: 'day',
    activeRatio: 0.48,
    minCount: 2,
    maxCount: 9,
    ensureAtLeastOne: true,
  };
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomViewerCount(config: BandConfig): number {
  if (config.maxCount <= 0) return 0;
  if (config.minCount === config.maxCount) return config.minCount;

  if (config.band === 'evening') {
    return Math.random() < 0.55 ? 1 : 2;
  }

  // Daytime: weighted toward realistic small numbers (2–6 most often, occasionally 7–9)
  const roll = Math.random();
  if (roll < 0.35) return 2;
  if (roll < 0.62) return 3;
  if (roll < 0.78) return 4;
  if (roll < 0.89) return 5;
  if (roll < 0.95) return randomInt(6, 7);
  return randomInt(8, 9);
}

function seedMapForBand(propertyIds: string[], config: BandConfig): Record<string, number> {
  if (config.band === 'overnight' || propertyIds.length === 0) {
    return {};
  }

  const next: Record<string, number> = {};

  if (config.band === 'midnight') {
    // Pick roughly 1 out of every 6–7 listings deterministically per seed
    const step = randomInt(6, 7);
    const offset = randomInt(0, Math.min(step - 1, propertyIds.length - 1));
    for (let i = offset; i < propertyIds.length; i += step) {
      next[propertyIds[i]] = 1;
    }
    return next;
  }

  for (const id of propertyIds) {
    if (Math.random() < config.activeRatio) {
      next[id] = randomViewerCount(config);
    }
  }

  if (config.ensureAtLeastOne && Object.keys(next).length === 0) {
    const picked = propertyIds[randomInt(0, propertyIds.length - 1)];
    next[picked] = randomViewerCount(config);
  }

  return next;
}

/**
 * Generates fictitious, randomly assigned "viewing right now" counts across a
 * subset of listings, scaling down realistically by local time of day:
 * - 07:00–20:59: 2–9 viewers across ~48% of listings
 * - 21:00–22:59: 1–2 viewers across most listings
 * - 23:00–23:59: 1 viewer in a few listings
 * - 00:00–01:29: 1 viewer in ~1 out of every 6–7 listings
 * - 01:30–06:59: 0 for all listings
 */
export function useLiveViewers(propertyIds: string[]): Record<string, number> {
  const [viewerMap, setViewerMap] = useState<Record<string, number>>({});
  const lastBandRef = useRef<ScheduleBand | null>(null);
  const idsKey = useMemo(() => propertyIds.join('|'), [propertyIds]);

  useEffect(() => {
    const config = getScheduleConfig();
    lastBandRef.current = config.band;

    if (propertyIds.length === 0 || config.band === 'overnight') {
      setViewerMap({});
      return;
    }

    setViewerMap((prev) => {
      if (config.band === 'midnight' && Object.keys(prev).length === 0) {
        return seedMapForBand(propertyIds, config);
      }

      const next: Record<string, number> = {};
      const seenNew: string[] = [];

      for (const id of propertyIds) {
        if (Object.prototype.hasOwnProperty.call(prev, id)) {
          const val = prev[id];
          if (val >= config.minCount && val <= config.maxCount) {
            next[id] = val;
          } else if (val > 0) {
            next[id] = Math.max(config.minCount, Math.min(config.maxCount, val));
          }
        } else {
          seenNew.push(id);
        }
      }

      if (seenNew.length > 0) {
        if (config.band === 'midnight') {
          const step = randomInt(6, 7);
          const offset = randomInt(0, Math.min(step - 1, seenNew.length - 1));
          for (let i = offset; i < seenNew.length; i += step) {
            next[seenNew[i]] = 1;
          }
        } else {
          for (const id of seenNew) {
            if (Math.random() < config.activeRatio) {
              next[id] = randomViewerCount(config);
            }
          }
        }
      }

      if (config.ensureAtLeastOne && Object.keys(next).length === 0) {
        const picked = propertyIds[randomInt(0, propertyIds.length - 1)];
        next[picked] = randomViewerCount(config);
      }

      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  useEffect(() => {
    if (propertyIds.length === 0) return;

    const timer = window.setInterval(() => {
      const config = getScheduleConfig();

      if (config.band !== lastBandRef.current) {
        lastBandRef.current = config.band;
        setViewerMap(seedMapForBand(propertyIds, config));
        return;
      }

      if (config.band === 'overnight') {
        setViewerMap((prev) => (Object.keys(prev).length === 0 ? prev : {}));
        return;
      }

      setViewerMap((prev) => {
        if (config.band === 'midnight') {
          // Gently rotate a listing occasionally while keeping ~1 per 6–7 listings
          const targetCount = Math.max(
            0,
            Math.floor(propertyIds.length / randomInt(6, 7)),
          );
          const activeIds = Object.keys(prev).filter((id) => propertyIds.includes(id));
          if (activeIds.length === 0 && targetCount === 0) return prev;
          const next: Record<string, number> = { ...prev };
          if (activeIds.length > 0 && Math.random() < 0.5) {
            const removeId = activeIds[randomInt(0, activeIds.length - 1)];
            delete next[removeId];
          }
          if (Object.keys(next).length < targetCount) {
            const candidate = propertyIds[randomInt(0, propertyIds.length - 1)];
            if (!next[candidate]) next[candidate] = 1;
          }
          return next;
        }

        const next: Record<string, number> = { ...prev };
        const changes = Math.min(4, Math.max(1, Math.round(propertyIds.length * 0.12)));

        for (let i = 0; i < changes; i++) {
          const id = propertyIds[randomInt(0, propertyIds.length - 1)];
          const current = next[id] ?? 0;

          if (current > 0) {
            if (config.minCount === config.maxCount) {
              if (Math.random() < 0.4) {
                delete next[id];
              }
            } else {
              const delta = Math.random() < 0.55 ? -1 : 1;
              const updated = current + delta;
              if (updated < config.minCount) {
                delete next[id];
              } else {
                next[id] = Math.min(config.maxCount, updated);
              }
            }
          } else if (Math.random() < config.activeRatio) {
            next[id] = randomViewerCount(config);
          }
        }

        if (config.ensureAtLeastOne && Object.keys(next).length === 0) {
          const picked = propertyIds[randomInt(0, propertyIds.length - 1)];
          next[picked] = randomViewerCount(config);
        }

        return next;
      });
    }, UPDATE_INTERVAL_MS);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  return viewerMap;
}
