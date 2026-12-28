import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  filterMapEvents,
  googleMapsRouteUrl,
  groupMapPins,
  resolveEventCoordinates,
} from '../src/lib/ipatinga-map';
import type { Event } from '../src/lib/types';

const now = new Date('2030-11-20T12:00:00-03:00');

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

test('groupMapPins agrupa múltiplos eventos no mesmo local e sinaliza locais cobertos', () => {
  const e1 = makeEvent('a1', {
    venue_name: 'Shopping Vale do Aço',
    environment: 'coberto',
  });
  const e2 = makeEvent('a2', {
    venue_name: 'Teatro Usiminas',
    environment: 'coberto',
  });
  const e3 = makeEvent('a3', {
    venue_name: 'Teatro Zélia Olguin',
    neighborhood: 'Cariru',
    environment: 'coberto',
  });

  const pins = groupMapPins([e1, e2, e3]);
  assert.equal(pins.length, 2);
  assert.equal(pins[0].events.length, 2);
  assert.equal(pins[0].hasCovered, true);
});

test('filterMapEvents aplica filtros rápidos e bairro e googleMapsRouteUrl gera link válido', () => {
  const list = [
    makeEvent('free-cov', { is_free: true, environment: 'coberto', neighborhood: 'Cidade Nobre' }),
    makeEvent('paid-open', { is_free: false, environment: 'ao_ar_livre', neighborhood: 'Horto' }),
    makeEvent('draft', { status: 'draft' }),
  ];

  assert.equal(filterMapEvents(list, now, 'covered').length, 1);
  assert.equal(filterMapEvents(list, now, 'free').length, 1);
  assert.equal(filterMapEvents(list, now, 'all', 'horto').length, 1);
  assert.ok(
    googleMapsRouteUrl(list[0]).startsWith('https://www.google.com/maps/search/?api=1&query='),
  );
});
