import { formatInTimeZone } from 'date-fns-tz';
import type { Event } from './types';
import { agendaSelection } from './daily-agenda';
import { inPeriod, TZ } from './dates';
import { forChildren, isNightlifeCategory } from './event-discovery';
import { getEventLiveStatus } from './event-live-status';

export const IPATINGA_CENTER: [number, number] = [-42.5415, -19.4728]; // [lng, lat]
export const NEARBY_RADIUS_KM = 2;

// OpenFreeMap Dark: 100% open-source, vetorial dark mode, gratuito e SEM API key.
export const IPATINGA_DARK_MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark';

// Fallback OpenStreetMap (também 100% gratuito e sem API key)
export const IPATINGA_OSM_FALLBACK_STYLE = {
  version: 8 as const,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    'osm-tiles': {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-dark-layer',
      type: 'raster' as const,
      source: 'osm-tiles',
      paint: {
        'raster-saturation': -0.82,
        'raster-brightness-max': 0.42,
        'raster-brightness-min': 0.04,
        'raster-contrast': 0.25,
      },
    },
  ],
};

export type MapFilterKind = 'all' | 'now' | 'tonight' | 'weekend' | 'free' | 'covered';
export type MapLayerTheme = 'all' | 'live' | 'nightlife' | 'culture' | 'covered';

export const LAYER_COLORS: Record<Exclude<MapLayerTheme, 'all'>, string> = {
  live: '#c4ff4d',
  nightlife: '#c084fc',
  culture: '#fbbf24',
  covered: '#7dd3fc',
};

export interface UserCoords {
  lng: number;
  lat: number;
}

export interface MapPinGroup {
  id: string;
  label: string;
  neighborhood: string;
  lng: number;
  lat: number;
  approximate: boolean;
  hasCovered: boolean;
  hasLive: boolean;
  layer: Exclude<MapLayerTheme, 'all'>;
  color: string;
  distanceKm?: number;
  events: Event[];
}

const norm = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Coordenadas exatas [lng, lat] de locais icônicos de Ipatinga
const KNOWN_VENUES: { match: string[]; coords: [number, number] }[] = [
  { match: ['parque ipanema', 'catavento', 'anfiteatro parque ipanema'], coords: [-42.5482, -19.4718] },
  {
    match: [
      'shopping vale do aco',
      'centro cultural usiminas',
      'teatro usiminas',
      'teatro do centro cultural usiminas',
    ],
    coords: [-42.5663, -19.4971],
  },
  { match: ['teatro zelia olguin', 'zelia olguin'], coords: [-42.5364, -19.4573] },
  { match: ['ipatingao', 'estadio ipatingao', 'joao lamego'], coords: [-42.5414, -19.4737] },
  { match: ['garajao'], coords: [-42.5378, -19.4762] },
  { match: ['ipaminas', 'ipaminas clube'], coords: [-42.5594, -19.4614] },
  { match: ['mansao music hall', 'mansao'], coords: [-42.5471, -19.4864] },
  { match: ['usipa', 'clube usipa'], coords: [-42.5588, -19.4867] },
  { match: ['praca 1 de maio', 'praca primeiro de maio'], coords: [-42.5236, -19.4789] },
  { match: ['estacao memoria', 'zeza souto'], coords: [-42.5221, -19.4771] },
  { match: ['parque das aguas'], coords: [-42.5675, -19.4525] },
];

// Coordenadas reais [lng, lat] dos principais bairros de Ipatinga, MG
const KNOWN_NEIGHBORHOODS: Record<string, [number, number]> = {
  horto: [-42.5528, -19.4892],
  'cidade nobre': [-42.5598, -19.4586],
  cariru: [-42.5342, -19.4578],
  centro: [-42.5238, -19.4788],
  'novo centro': [-42.5382, -19.4748],
  'bom retiro': [-42.5458, -19.4648],
  canaa: [-42.5672, -19.4718],
  canaazinho: [-42.5735, -19.4772],
  iguacu: [-42.5484, -19.4596],
  ideal: [-42.5588, -19.4678],
  imbaubas: [-42.5495, -19.4666],
  industrial: [-42.5655, -19.4958],
  veneza: [-42.5474, -19.4848],
  'veneza i': [-42.5468, -19.4842],
  'veneza ii': [-42.5515, -19.4812],
  bethania: [-42.5758, -19.4645],
  esperanca: [-42.5592, -19.4488],
  'bom jardim': [-42.5654, -19.4392],
  'vila celeste': [-42.5535, -19.4495],
  castelo: [-42.5398, -19.4638],
  'bela vista': [-42.5425, -19.4672],
  ferroviarios: [-42.5525, -19.4765],
  'jardim panorama': [-42.5388, -19.4852],
  cacula: [-42.5325, -19.4824],
  limoeiro: [-42.5892, -19.4592],
  'barra alegre': [-42.6012, -19.4628],
  'granjas vagalume': [-42.5642, -19.4835],
  'parque das aguas': [-42.5675, -19.4525],
};

function deterministicJitter(seed: string, radius = 0.0022): [number, number] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) % 360) * (Math.PI / 180);
  const dist = ((((hash >>> 8) % 100) / 100) * 0.65 + 0.35) * radius;
  return [Math.cos(angle) * dist, Math.sin(angle) * dist];
}

export function resolveEventCoordinates(
  event: Pick<Event, 'id' | 'venue_name' | 'neighborhood' | 'address'>,
): { lng: number; lat: number; approximate: boolean } {
  const haystack = norm(`${event.venue_name || ''} ${event.address || ''}`);
  for (const entry of KNOWN_VENUES) {
    if (entry.match.some((term) => haystack.includes(term))) {
      return { lng: entry.coords[0], lat: entry.coords[1], approximate: false };
    }
  }

  const hood = norm(event.neighborhood || '');
  if (hood && KNOWN_NEIGHBORHOODS[hood]) {
    const base = KNOWN_NEIGHBORHOODS[hood];
    const [dlng, dlat] = deterministicJitter(
      norm(event.venue_name || event.id),
      0.0018,
    );
    return { lng: base[0] + dlng, lat: base[1] + dlat, approximate: true };
  }

  for (const [key, coords] of Object.entries(KNOWN_NEIGHBORHOODS)) {
    if (haystack.includes(key)) {
      const [dlng, dlat] = deterministicJitter(
        norm(event.venue_name || event.id),
        0.0018,
      );
      return { lng: coords[0] + dlng, lat: coords[1] + dlat, approximate: true };
    }
  }

  const [dlng, dlat] = deterministicJitter(
    norm(event.venue_name || event.id),
    0.0035,
  );
  return {
    lng: IPATINGA_CENTER[0] + dlng,
    lat: IPATINGA_CENTER[1] + dlat,
    approximate: true,
  };
}

export function distanceKm(a: UserCoords, b: UserCoords): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${km.toFixed(1).replace('.', ',')} km`;
}

export function createCirclePolygon(
  center: UserCoords,
  radiusKm = NEARBY_RADIUS_KM,
  steps = 64,
) {
  const coords: [number, number][] = [];
  const latRad = (center.lat * Math.PI) / 180;
  const dLat = radiusKm / 110.574;
  const dLng = radiusKm / (111.32 * Math.cos(latRad));
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    coords.push([
      center.lng + Math.cos(angle) * dLng,
      center.lat + Math.sin(angle) * dLat,
    ]);
  }
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'Polygon' as const,
          coordinates: [coords],
        },
      },
    ],
  };
}

export function isTonightEvent(event: Event, now: Date): boolean {
  if (!inPeriod(event.starts_at, event.ends_at, 'today', now)) return false;
  if (event.time_tbd) return false;
  const startHour = Number(formatInTimeZone(event.starts_at, TZ, 'H'));
  if (startHour >= 18) return true;
  if (event.ends_at) {
    const endHour = Number(formatInTimeZone(event.ends_at, TZ, 'H'));
    return endHour >= 18 || endHour <= 5;
  }
  return false;
}

export function classifyEventLayer(
  event: Event,
  nowMs: number,
): Exclude<MapLayerTheme, 'all'> {
  if (getEventLiveStatus(event, nowMs)) return 'live';
  if (event.environment === 'coberto') return 'covered';
  const catName = norm(event.categories?.name || '');
  if (
    event.nightlife_venue ||
    isNightlifeCategory(event.categories) ||
    /show|musica|festa|bar|balada/.test(catName)
  ) {
    return 'nightlife';
  }
  if (forChildren(event) || /cultura|teatro|cinema|familia|esporte|feira/.test(catName)) {
    return 'culture';
  }
  return 'nightlife';
}

export function filterMapEvents(
  events: Event[],
  now: Date,
  options: {
    filter?: MapFilterKind;
    layer?: MapLayerTheme;
    neighborhood?: string;
    query?: string;
    nearUser?: UserCoords | null;
    radiusKm?: number;
  } = {},
): Event[] {
  const {
    filter = 'all',
    layer = 'all',
    neighborhood = '',
    query = '',
    nearUser = null,
    radiusKm = NEARBY_RADIUS_KM,
  } = options;

  const nowMs = now.getTime();
  const base = agendaSelection(events, '', now, 'all').events;
  const targetHood = norm(neighborhood);
  const needle = norm(query);

  return base.filter((event) => {
    if (filter === 'now' && !getEventLiveStatus(event, nowMs)) return false;
    if (filter === 'tonight' && !isTonightEvent(event, now)) return false;
    if (filter === 'weekend' && !inPeriod(event.starts_at, event.ends_at, 'weekend', now)) {
      return false;
    }
    if (filter === 'free' && !event.is_free) return false;
    if (filter === 'covered' && event.environment !== 'coberto') return false;

    if (layer !== 'all') {
      if (layer === 'covered' && event.environment !== 'coberto') return false;
      else if (layer === 'live' && !getEventLiveStatus(event, nowMs)) return false;
      else if (layer !== 'covered' && layer !== 'live' && classifyEventLayer(event, nowMs) !== layer) {
        return false;
      }
    }

    if (targetHood && norm(event.neighborhood || '') !== targetHood) return false;

    if (needle) {
      const hay = norm(
        [
          event.title,
          event.venue_name,
          event.neighborhood,
          event.categories?.name || '',
          ...(event.artists || []).map((a) => a.name),
        ].join(' '),
      );
      if (!hay.includes(needle)) return false;
    }

    if (nearUser) {
      const coords = resolveEventCoordinates(event);
      if (distanceKm(nearUser, coords) > radiusKm) return false;
    }

    return true;
  });
}

export function groupMapPins(
  events: Event[],
  nowMs = Date.now(),
  nearUser?: UserCoords | null,
): MapPinGroup[] {
  const groups = new Map<string, MapPinGroup>();
  for (const event of events) {
    const coords = resolveEventCoordinates(event);
    const key = `${coords.lng.toFixed(4)}:${coords.lat.toFixed(4)}`;
    const live = !!getEventLiveStatus(event, nowMs);
    const layer = classifyEventLayer(event, nowMs);
    const existing = groups.get(key);
    if (existing) {
      existing.events.push(event);
      if (event.environment === 'coberto') existing.hasCovered = true;
      if (live) {
        existing.hasLive = true;
        existing.layer = 'live';
        existing.color = LAYER_COLORS.live;
      }
    } else {
      groups.set(key, {
        id: key,
        label: event.venue_name || event.neighborhood || 'Ipatinga',
        neighborhood: event.neighborhood || event.city || 'Ipatinga',
        lng: coords.lng,
        lat: coords.lat,
        approximate: coords.approximate,
        hasCovered: event.environment === 'coberto',
        hasLive: live,
        layer,
        color: LAYER_COLORS[layer],
        distanceKm: nearUser ? distanceKm(nearUser, coords) : undefined,
        events: [event],
      });
    }
  }
  const result = [...groups.values()];
  if (nearUser) {
    result.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }
  return result;
}

export function pinsToGeoJson(pins: MapPinGroup[]) {
  return {
    type: 'FeatureCollection' as const,
    features: pins.map((pin) => ({
      type: 'Feature' as const,
      properties: {
        pinId: pin.id,
        label: pin.label,
        count: pin.events.length,
        countLabel: pin.events.length > 1 ? String(pin.events.length) : '',
        color: pin.color,
        isLive: pin.hasLive ? 1 : 0,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [pin.lng, pin.lat] as [number, number],
      },
    })),
  };
}

export function googleMapsRouteUrl(
  event: Pick<Event, 'venue_name' | 'address' | 'neighborhood' | 'city' | 'state'>,
): string {
  const query = [
    event.venue_name,
    event.address,
    event.neighborhood,
    event.city || 'Ipatinga',
    event.state || 'MG',
  ]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
