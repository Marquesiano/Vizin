import { Property } from '../types/rental';
import { normalizeCityName } from '../utils/storage';
import rawBoundaries from './neighborhoodBoundaries.json';

interface BoundaryRecord {
  key: string;
  name: string;
  lat: number;
  lng: number;
  area: number;
  ring: Array<[number, number]>;
}

const BOUNDARIES_BY_CITY = rawBoundaries as unknown as Record<string, BoundaryRecord[]>;

export interface NeighborhoodPoint {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  /** Lower number = higher label priority when zoomed out */
  priority: number;
  /** Official simplified polygon boundary ([lat, lng][]) when available */
  ring?: Array<[number, number]>;
  /** Approximate degree² area for sizing / zoom label rules */
  area?: number;
}

export function normalizeNeighborhoodKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\bnossa senhora\b/g, 'n. sra.')
    .replace(/\b1[º°o]\s+de\s+maio\b/g, 'primeiro de maio')
    .replace(/^jardim maluche$/, 'maluche')
    .replace(/^balneario pereque$/, 'pereque');
}

export function formatNeighborhoodShortName(name: string): string {
  return name.replace(/^Nossa Senhora\b/i, 'N. Sra.');
}

/**
 * Priority 1 = core urban neighborhoods used for default map framing.
 * Priority 2 = well-known secondary urban neighborhoods.
 * Priority 3 = outer / rural districts or sub-quarters.
 */
const PRIORITY_BY_CITY: Record<string, Record<string, number>> = {
  itajai: {
    centro: 1,
    fazenda: 1,
    'praia brava': 1,
    cabecudas: 1,
    ressacada: 1,
    'dom bosco': 1,
    'sao vicente': 1,
    'sao joao': 1,
    cordeiros: 1,
    'cidade nova': 1,
    'barra do rio': 1,
    'vila operaria': 2,
    'sao judas': 2,
    fazendinha: 2,
    'n. sra. das gracas': 2,
    carvalho: 2,
    murta: 2,
    salseiros: 2,
    'santa regina': 2,
    imarui: 2,
    espinheiros: 2,
    itaipava: 2,
    'rio novo': 3,
    canhanduba: 3,
    'sao roque': 3,
    limoeiro: 3,
    'km 12': 3,
    baia: 3,
    paciencia: 3,
    brilhante: 3,
    'brilhante ii': 3,
    'rio do meio': 3,
    'arraial dos cunhas': 3,
    campeche: 3,
    laranjeiras: 3,
  },
  navegantes: {
    centro: 1,
    'meia praia': 1,
    gravata: 1,
    'sao domingos': 1,
    'sao pedro': 1,
    machados: 1,
    'sao paulo': 2,
    'n. sra. das gracas': 2,
    pedreiras: 2,
    'volta grande': 2,
  },
  'balneario camboriu': {
    centro: 1,
    pioneiros: 1,
    'praia dos amores': 1,
    nacoes: 1,
    estados: 1,
    municipios: 1,
    'vila real': 1,
    aririba: 2,
    'jardim iate clube': 2,
    barra: 2,
    'jardim parque bandeirantes': 2,
    'nova esperanca': 2,
    laranjeiras: 2,
    taquaras: 2,
    'sao judas tadeu': 3,
    estaleiro: 3,
    estaleirinho: 3,
  },
  camboriu: {
    centro: 1,
    'monte alegre': 1,
    tabuleiro: 1,
    'santa regina': 1,
    areias: 1,
    'lidia duarte': 2,
    'sao francisco de assis': 2,
    cedro: 2,
    'rio pequeno': 2,
    'conde vila verde': 2,
    'varzea do ranchinho': 3,
  },
  itapema: {
    centro: 1,
    'meia praia': 1,
    morretes: 1,
    'casa branca': 1,
    'alto sao bento': 1,
    varzea: 2,
    sertaozinho: 2,
    'canto da praia': 2,
    'tabuleiro dos oliveiras': 2,
    'leopoldo zarling': 2,
    ilhota: 2,
    'sertao do trombudo': 3,
  },
  ilhota: {
    centro: 1,
    missoes: 1,
    ilhotinha: 1,
    'boa vista': 2,
    pocinho: 2,
    'barra de luiz alves': 2,
    minas: 2,
    'sao joao': 2,
  },
  gaspar: {
    centro: 1,
    'sete de setembro': 1,
    coloninha: 1,
    'bela vista': 1,
    'margem esquerda': 1,
    figueira: 2,
    'santa terezinha': 2,
    'gaspar mirim': 2,
    gasparinho: 2,
    'poco grande': 2,
    'belchior baixo': 2,
    'belchior central': 2,
    'belchior alto': 3,
    'gaspar grande': 3,
  },
  brusque: {
    'centro i': 1,
    'centro ii': 1,
    'santa terezinha': 1,
    'sao luiz': 1,
    azambuja: 1,
    'souza cruz': 1,
    guarani: 1,
    maluche: 1,
    'sao pedro': 2,
    'primeiro de maio': 2,
    'aguas claras': 2,
    'dom joaquim': 2,
    'nova brasilia': 2,
    'rio branco': 2,
    steffen: 2,
    cedrinho: 2,
    'limeira baixa': 2,
    'limeira alta': 3,
  },
  blumenau: {
    centro: 1,
    'vila nova': 1,
    'victor konder': 1,
    'itoupava seca': 1,
    velha: 1,
    'agua verde': 1,
    garcia: 1,
    'ponta aguda': 1,
    fortaleza: 1,
    'escola agricola': 2,
    'itoupava norte': 2,
    'salto do norte': 2,
    'boa vista': 2,
    'bom retiro': 2,
    'jardim blumenau': 2,
    'do salto': 2,
    vorstadt: 2,
    'itoupava central': 2,
    itoupavazinha: 2,
    'velha central': 2,
    'ribeirao fresco': 2,
    progresso: 2,
  },
  florianopolis: {
    centro: 1,
    trindade: 1,
    agronomica: 1,
    itacorubi: 1,
    'corrego grande': 1,
    'santa monica': 2,
    'lagoa da conceicao': 1,
    campeche: 1,
    coqueiros: 1,
    estreito: 1,
    capoeiras: 2,
    'santo antonio de lisboa': 2,
    jurere: 1,
    canasvieiras: 1,
    ingleses: 1,
    'joao paulo': 2,
    'saco grande': 2,
    pantanal: 2,
    carvoeira: 2,
    'saco dos limoes': 2,
    'rio tavares': 2,
    'barra da lagoa': 2,
  },
  bombinhas: {
    centro: 1,
    bombas: 1,
    'quatro ilhas': 1,
    mariscal: 1,
    'canto grande': 1,
    zimbros: 2,
    morrinhos: 2,
    'jose amandio': 2,
    sertaozinho: 3,
  },
  'porto belo': {
    centro: 1,
    pereque: 1,
    'vila nova': 1,
    araca: 1,
    'jardim dourado': 2,
    'enseada encantada': 2,
    'alto pereque': 2,
    'santa luzia': 2,
  },
  'balneario picarras': {
    centro: 1,
    itacolomi: 1,
    'n. sra. da paz': 1,
    'n. sra. da conceicao': 2,
    'santo antonio': 2,
    'bela vista': 2,
  },
};

/**
 * Verified OSM quarter/beach locations without standalone admin_level=10 polygons.
 */
const EXTRA_VERIFIED_POINTS: Record<
  string,
  Array<{ name: string; lat: number; lng: number; priority: number }>
> = {
  itajai: [
    { name: 'Praia de Atalaia', lat: -26.9174, lng: -48.64139, priority: 2 },
    { name: 'Bambuzal', lat: -26.8978, lng: -48.68481, priority: 3 },
    { name: 'Portal II', lat: -26.8789, lng: -48.73357, priority: 3 },
  ],
  navegantes: [
    { name: 'Porto das Balsas', lat: -26.88144, lng: -48.68471, priority: 3 },
  ],
  'balneario camboriu': [
    { name: 'Barra Sul', lat: -27.00679, lng: -48.60812, priority: 2 },
  ],
  bombinhas: [
    { name: 'Praia do Ribeiro', lat: -27.14624, lng: -48.49827, priority: 2 },
  ],
  ilhota: [
    { name: 'Poço Grande', lat: -26.91877, lng: -48.85386, priority: 3 },
  ],
};

function resolveCanonicalKey(
  cityKey: string,
  nKey: string,
  byKey: Map<string, NeighborhoodPoint>,
): string | null {
  if (byKey.has(nKey)) return nKey;
  if (cityKey === 'brusque' && nKey === 'centro' && byKey.has('centro i')) {
    return 'centro i';
  }
  return null;
}

export function getNeighborhoodsForCity(
  cityLabel: string,
  properties: Property[],
  fallbackCenter: { lat: number; lng: number },
): NeighborhoodPoint[] {
  const displayCity = cityLabel.split(',')[0].trim() || cityLabel;
  const cityKey = normalizeCityName(displayCity);
  const boundaries = BOUNDARIES_BY_CITY[cityKey] ?? [];
  const priorities = PRIORITY_BY_CITY[cityKey] ?? {};

  const byKey = new Map<string, NeighborhoodPoint>();

  for (const b of boundaries) {
    const nKey = normalizeNeighborhoodKey(b.name);
    byKey.set(nKey, {
      id: `${cityKey}::${nKey}`,
      name: formatNeighborhoodShortName(b.name),
      city: displayCity,
      lat: b.lat,
      lng: b.lng,
      priority: priorities[nKey] ?? 3,
      ring: b.ring,
      area: b.area,
    });
  }

  for (const extra of EXTRA_VERIFIED_POINTS[cityKey] ?? []) {
    const nKey = normalizeNeighborhoodKey(extra.name);
    if (byKey.has(nKey)) continue;
    byKey.set(nKey, {
      id: `${cityKey}::${nKey}`,
      name: extra.name,
      city: displayCity,
      lat: extra.lat,
      lng: extra.lng,
      priority: extra.priority,
    });
  }

  // Merge any extra valid neighborhoods found in active listings for the same city
  const propBuckets = new Map<
    string,
    { name: string; latSum: number; lngSum: number; count: number }
  >();
  for (const property of properties) {
    if (normalizeCityName(property.city) !== cityKey) continue;
    const rawName = property.neighborhood?.trim();
    if (!rawName) continue;
    // Skip bogus scraper entries where the neighborhood equals the city name
    if (normalizeCityName(rawName) === cityKey) continue;
    // Skip São Francisco de Assis duplicate in Balneário Camboriú (official bairro belongs to Camboriú)
    if (cityKey === 'balneario camboriu' && normalizeNeighborhoodKey(rawName) === 'sao francisco de assis') {
      continue;
    }

    const nKey = normalizeNeighborhoodKey(rawName);
    if (resolveCanonicalKey(cityKey, nKey, byKey)) continue;
    if (!Number.isFinite(property.lat) || !Number.isFinite(property.lng)) continue;

    const bucket = propBuckets.get(nKey) ?? {
      name: rawName,
      latSum: 0,
      lngSum: 0,
      count: 0,
    };
    bucket.latSum += property.lat;
    bucket.lngSum += property.lng;
    bucket.count += 1;
    propBuckets.set(nKey, bucket);
  }

  for (const [nKey, bucket] of propBuckets.entries()) {
    byKey.set(nKey, {
      id: `${cityKey}::${nKey}`,
      name: bucket.name,
      city: displayCity,
      lat: bucket.latSum / bucket.count,
      lng: bucket.lngSum / bucket.count,
      priority: 3,
    });
  }

  if (byKey.size === 0) {
    byKey.set('centro', {
      id: `${cityKey}::centro`,
      name: 'Centro',
      city: displayCity,
      lat: fallbackCenter.lat,
      lng: fallbackCenter.lng,
      priority: 1,
    });
  }

  return Array.from(byKey.values()).sort(
    (a, b) => a.priority - b.priority || a.name.localeCompare(b.name, 'pt-BR'),
  );
}

export interface CityOverviewArea {
  cityKey: string;
  name: string;
  lat: number;
  lng: number;
  rings: Array<Array<[number, number]>>;
}

const CITY_DISPLAY_NAMES: Record<string, string> = {
  itajai: 'Itajaí',
  navegantes: 'Navegantes',
  'balneario camboriu': 'Balneário Camboriú',
  camboriu: 'Camboriú',
  itapema: 'Itapema',
  ilhota: 'Ilhota',
  gaspar: 'Gaspar',
  brusque: 'Brusque',
  blumenau: 'Blumenau',
  florianopolis: 'Florianópolis',
  bombinhas: 'Bombinhas',
  'porto belo': 'Porto Belo',
  'balneario picarras': 'Balneário Piçarras',
};

export function getAllCityOverviewAreas(): CityOverviewArea[] {
  const result: CityOverviewArea[] = [];
  for (const [cityKey, boundaries] of Object.entries(BOUNDARIES_BY_CITY)) {
    if (!boundaries || boundaries.length === 0) continue;
    const name = CITY_DISPLAY_NAMES[cityKey];
    if (!name) continue;
    let latSum = 0;
    let lngSum = 0;
    const rings: Array<Array<[number, number]>> = [];
    for (const b of boundaries) {
      latSum += b.lat;
      lngSum += b.lng;
      if (b.ring && b.ring.length >= 3) rings.push(b.ring);
    }
    result.push({
      cityKey,
      name,
      lat: latSum / boundaries.length,
      lng: lngSum / boundaries.length,
      rings,
    });
  }
  return result;
}
