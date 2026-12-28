import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyEventLayer,
  createCirclePolygon,
  distanceKm,
  filterMapEvents,
  formatDistance,
  googleMapsRouteUrl,
  groupMapPins,
  isTonightEvent,
  pinsToGeoJson,
  resolveEventCoordinates,
} from '../src/lib/ipatinga-map';
import type { Event } from '../src/lib/types';

const now = new Date('2030-11-22T17:30:00-03:00'); // sexta-feira 17:30

const makeEvent = (id: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: `Rolê ${id}`,
    venue_name: 'Parque Ipanema',
    address: 'Av. Roberto Burle Marx',
    neighborhood: 'Novo Centro',
    city: 'Ipatinga',
    state: 'MG',
    starts_at: '2030-11-22T20:00:00-03:00',
    ends_at: null,
    status: 'published',
    is_free: true,
    price: '',
    environment: 'ao_ar_livre',
    ...extra,
  }) as Event;

test('resolveEventCoordinates encontra locais famosos exatos e bairros conhecidos de Ipatinga', () => {
  const shopping = resolveEventCoordinates(
    makeEvent('s1', { venue_name: 'Shopping Vale do Aço', neighborhood: 'Industrial' }),
  );
  assert.equal(shopping.approximate, false);
  assert.ok(shopping.lat < -19.49 && shopping.lat > -19.51);

  const horto = resolveEventCoordinates(
    makeEvent('h1', { venue_name: 'Bar do Zé', neighborhood: 'Horto' }),
  );
  assert.equal(horto.approximate, true);
  assert.ok(horto.lat < -19.48 && horto.lat > -19.5);
});

test('groupMapPins e pinsToGeoJson agrupam eventos, calculam distância e geram GeoJSON válido', () => {
  const e1 = makeEvent('a1', {
    venue_name: 'Shopping Vale do Aço',
    environment: 'coberto',
  });
  const e2 = makeEvent('a2', {
    venue_name: 'Teatro Usiminas',
    environment: 'coberto',
  });
  const e3 = makeEvent('a3', {
    venue_name: 'Parque Ipanema',
    starts_at: '2030-11-22T18:30:00-03:00', // começa em 1h -> live/soon
  });

  const user = { lng: -42.5482, lat: -19.4718 }; // no Parque Ipanema
  const pins = groupMapPins([e1, e2, e3], now.getTime(), user);
  assert.equal(pins.length, 2);
  // Ordenado por proximidade: Parque Ipanema primeiro
  assert.equal(pins[0].hasLive, true);
  assert.equal(pins[0].layer, 'live');
  assert.ok((pins[0].distanceKm ?? 99) < 0.2);

  const fc = pinsToGeoJson(pins);
  assert.equal(fc.type, 'FeatureCollection');
  assert.equal(fc.features.length, 2);
  assert.equal(fc.features[1].properties.count, 2);
});

test('filterMapEvents aplica Agora, Hoje à noite, busca por texto, camada e raio de 2 km', () => {
  const soon = makeEvent('soon', {
    title: 'Rock no Parque',
    venue_name: 'Parque Ipanema',
    starts_at: '2030-11-22T18:30:00-03:00',
  });
  const tonightFar = makeEvent('far', {
    title: 'Stand-up no Shopping',
    venue_name: 'Shopping Vale do Aço',
    neighborhood: 'Industrial',
    starts_at: '2030-11-22T21:00:00-03:00',
    environment: 'coberto',
  });
  const tomorrow = makeEvent('tmrw', {
    title: 'Feira no Cariru',
    venue_name: 'Teatro Zélia Olguin',
    neighborhood: 'Cariru',
    starts_at: '2030-11-23T10:00:00-03:00',
  });

  assert.equal(isTonightEvent(tonightFar, now), true);
  assert.equal(isTonightEvent(tomorrow, now), false);
  assert.deepEqual(
    filterMapEvents([soon, tonightFar, tomorrow], now, { filter: 'now' }).map((e) => e.id),
    ['soon'],
  );
  assert.deepEqual(
    filterMapEvents([soon, tonightFar, tomorrow], now, { filter: 'tonight' }).map((e) => e.id),
    ['soon', 'far'],
  );
  assert.deepEqual(
    filterMapEvents([soon, tonightFar, tomorrow], now, { query: 'shopping' }).map((e) => e.id),
    ['far'],
  );
  assert.deepEqual(
    filterMapEvents([soon, tonightFar, tomorrow], now, {
      nearUser: { lng: -42.5482, lat: -19.4718 }, // Parque Ipanema (~3.4 km do Shopping)
      radiusKm: 2,
    }).map((e) => e.id),
    ['soon'],
  );
  assert.equal(classifyEventLayer(tonightFar, now.getTime()), 'covered');
  assert.equal(formatDistance(0.42), '400 m');
  assert.equal(formatDistance(1.66), '1,7 km');
  assert.ok(distanceKm({ lng: -42.5482, lat: -19.4718 }, { lng: -42.5663, lat: -19.4971 }) > 2.5);
  assert.equal(createCirclePolygon({ lng: -42.5482, lat: -19.4718 }, 2).features.length, 1);
  assert.ok(
    googleMapsRouteUrl(soon).startsWith('https://www.google.com/maps/search/?api=1&query='),
  );
});
