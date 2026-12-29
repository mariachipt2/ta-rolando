import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzySearchEvents } from '../src/lib/fuzzy-search';
import type { Event } from '../src/lib/types';

const makeEvent = (id: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: id,
    venue_name: 'Garajão',
    neighborhood: 'Novo Centro',
    city: 'Ipatinga',
    starts_at: '2030-11-22T20:00:00-03:00',
    status: 'published',
    ...extra,
  }) as Event;

const catalog: Event[] = [
  makeEvent('reveillon', {
    title: 'Réveillon 2027 Pizzaria do Jayme',
    venue_name: 'Pizzaria do Jayme',
    neighborhood: 'Iguaçu',
  }),
  makeEvent('alien', {
    title: 'Invasão Alien (Ipatinga)',
    venue_name: 'Shopping Vale do Aço',
    neighborhood: 'Industrial',
  }),
  makeEvent('rock', {
    title: 'Noite do Rock',
    venue_name: 'Garajão',
    neighborhood: 'Novo Centro',
    artists: [{ id: '1', slug: 'banda-x', name: 'Banda Horizonte', kind: 'banda', genre: 'Rock', bio: '', instagram_url: '', photo_url: '', active: true }],
  }),
];

test('fuzzySearchEvents encontra eventos mesmo com erros de digitação e sem acento', () => {
  assert.deepEqual(
    fuzzySearchEvents(catalog, 'reveilon').map((e) => e.id),
    ['reveillon'],
  );
  assert.deepEqual(
    fuzzySearchEvents(catalog, 'shoping').map((e) => e.id),
    ['alien'],
  );
  assert.deepEqual(
    fuzzySearchEvents(catalog, 'garjao').map((e) => e.id),
    ['rock'],
  );
  assert.deepEqual(
    fuzzySearchEvents(catalog, 'horisonte').map((e) => e.id),
    ['rock'],
  );
});

test('fuzzySearchEvents retorna todos quando vazio e não traz lixo quando não combina', () => {
  assert.equal(fuzzySearchEvents(catalog, '').length, 3);
  assert.equal(fuzzySearchEvents(catalog, 'zzzzzzzz').length, 0);
});
