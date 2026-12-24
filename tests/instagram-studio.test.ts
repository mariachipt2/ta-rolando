import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ART_DIMENSIONS,
  ART_THEMES,
  buildInstagramCaption,
  buildWeekendArtSlides,
  resolveActiveStoryTheme,
} from '../src/lib/instagram-studio';
import type { Event } from '../src/lib/types';

const now = new Date('2030-11-20T12:00:00-03:00');
const start = '2030-11-22'; // sexta-feira

const makeEvent = (id: string, starts_at: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: `Rolê ${id}`,
    venue_name: 'Garajão',
    neighborhood: 'Centro',
    city: 'Ipatinga',
    starts_at,
    ends_at: null,
    status: 'published',
    is_free: true,
    price: '',
    ...extra,
  }) as Event;

test('buildWeekendArtSlides agrupa sexta, sábado e domingo e divide dias com mais de 3 eventos', () => {
  const events: Event[] = [
    makeEvent('f1', '2030-11-22T18:00:00-03:00'),
    makeEvent('f2', '2030-11-22T19:00:00-03:00'),
    makeEvent('f3', '2030-11-22T20:00:00-03:00'),
    makeEvent('f4', '2030-11-22T21:00:00-03:00'),
    makeEvent('s1', '2030-11-23T20:00:00-03:00'),
    makeEvent('d1', '2030-11-24T16:00:00-03:00'),
    makeEvent('draft', '2030-11-23T22:00:00-03:00', { status: 'draft' }),
  ];

  const slides = buildWeekendArtSlides(events, start, now);
  assert.equal(slides.length, 4);
  assert.equal(slides[0].dayTitle, 'SEXTA-FEIRA');
  assert.equal(slides[0].partIndex, 1);
  assert.equal(slides[0].partTotal, 2);
  assert.equal(slides[0].events.length, 3);
  assert.equal(slides[1].dayTitle, 'SEXTA-FEIRA');
  assert.equal(slides[1].partIndex, 2);
  assert.equal(slides[1].events.length, 1);
  assert.equal(slides[2].dayTitle, 'SÁBADO');
  assert.equal(slides[3].dayTitle, 'DOMINGO');

  const onlySat = buildWeekendArtSlides(events, start, now, {
    days: ['sat'],
    excludedIds: new Set(['s1']),
  });
  assert.equal(onlySat.length, 0);
});

test('resolveActiveStoryTheme detecta GTA, Santinhas e volta para default quando inativo', () => {
  assert.equal(resolveActiveStoryTheme(null, now), 'default');
  assert.equal(
    resolveActiveStoryTheme(
      {
        settings: {
          enabled: true,
          theme: 'gta',
          motion: 'soft',
          event_id: null,
          starts_at: null,
          ends_at: null,
        },
        event: null,
      },
      now,
    ),
    'gta',
  );
  assert.equal(
    resolveActiveStoryTheme(
      {
        settings: {
          enabled: true,
          theme: 'santinhas',
          motion: 'soft',
          event_id: '00000000-0000-4000-8000-000000000001',
          starts_at: null,
          ends_at: null,
        },
        event: makeEvent('santinhas-ev', '2030-11-23T20:00:00-03:00'),
      },
      now,
    ),
    'santinhas',
  );
  assert.equal(
    resolveActiveStoryTheme(
      {
        settings: {
          enabled: false,
          theme: 'gta',
          motion: 'off',
          event_id: null,
          starts_at: null,
          ends_at: null,
        },
        event: null,
      },
      now,
    ),
    'default',
  );
});

test('ART_DIMENSIONS, ART_THEMES e buildInstagramCaption entregam formatos corretos e legenda limpa', () => {
  assert.deepEqual(
    { w: ART_DIMENSIONS.story.width, h: ART_DIMENSIONS.story.height },
    { w: 1080, h: 1920 },
  );
  assert.deepEqual(
    { w: ART_DIMENSIONS.feed.width, h: ART_DIMENSIONS.feed.height },
    { w: 1080, h: 1350 },
  );
  assert.ok(ART_THEMES.default && ART_THEMES.gta && ART_THEMES.santinhas);

  const slides = buildWeekendArtSlides(
    [makeEvent('f1', '2030-11-22T20:00:00-03:00', { is_free: false, price: 'R$ 30' })],
    start,
    now,
  );
  const caption = buildInstagramCaption(
    slides,
    start,
    'https://tarolandoipatinga.com.br/fim-de-semana?inicio=2030-11-22',
  );
  assert.match(caption, /22\/11 a 24\/11/);
  assert.match(caption, /Rolê f1 · 20:00 · Garajão \(R\$ 30\)/);
  assert.match(caption, /#TaRolandoIpatinga/);
});
