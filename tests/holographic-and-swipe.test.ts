import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPassNumber,
  passSerialCode,
  passStoryFilename,
} from '../src/lib/holographic-pass-story';
import {
  buildSwipeQueue,
  sanitizeLikedIds,
} from '../src/lib/swipe-deck';
import type { Event } from '../src/lib/types';

const now = new Date('2030-11-20T12:00:00-03:00');

const makeEvent = (id: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: `Rolê ${id}`,
    venue_name: 'Garajão',
    neighborhood: 'Novo Centro',
    city: 'Ipatinga',
    starts_at: '2030-11-22T20:00:00-03:00',
    ends_at: null,
    status: 'published',
    is_free: true,
    price: '',
    cover_url: 'https://example.com/cartaz.jpg',
    environment: 'coberto',
    ...extra,
  }) as Event;

test('Passe Holográfico formata número da presença, código serial e nome do arquivo PNG', () => {
  assert.equal(formatPassNumber(18), '#018');
  assert.equal(formatPassNumber(0), '#001');
  assert.equal(
    passSerialCode('a1b2c3d4-0000-4000-8000-000000000001', 18),
    'TR-A1B2-018',
  );
  assert.equal(
    passStoryFilename({ title: 'Samba no Parque Ipanema!' }),
    'ta-rolando-passe-samba-no-parque-ipanema.png',
  );
});

test('sanitizeLikedIds aceita apenas UUIDs válidos sem duplicar e limita em 20', () => {
  const u1 = '00000000-0000-4000-8000-000000000001';
  const u2 = '00000000-0000-4000-8000-000000000002';
  assert.deepEqual(sanitizeLikedIds([u1.toUpperCase(), u1, 'invalido', u2]), [
    u1,
    u2,
  ]);
  const many = Array.from(
    { length: 25 },
    (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
  );
  assert.equal(sanitizeLikedIds(many).length, 20);
});

test('buildSwipeQueue prioriza eventos com cartaz, filtra esgotados/vistos e aplica filtros', () => {
  const e1 = makeEvent('00000000-0000-4000-8000-000000000001', {
    cover_url: '',
    starts_at: '2030-11-22T18:00:00-03:00',
  });
  const e2 = makeEvent('00000000-0000-4000-8000-000000000002', {
    cover_url: 'https://example.com/2.jpg',
    starts_at: '2030-11-23T21:00:00-03:00',
    is_free: false,
    environment: 'ao_ar_livre',
  });
  const sold = makeEvent('00000000-0000-4000-8000-000000000003', {
    sold_out: true,
  });

  const queue = buildSwipeQueue([e1, e2, sold], now, 'all');
  // Com capa vem antes de sem capa, e esgotado fica de fora
  assert.deepEqual(
    queue.map((e) => e.id),
    [e2.id, e1.id],
  );

  assert.deepEqual(
    buildSwipeQueue([e1, e2], now, 'covered').map((e) => e.id),
    [e1.id],
  );
  assert.deepEqual(
    buildSwipeQueue([e1, e2], now, 'all', new Set([e2.id])).map((e) => e.id),
    [e1.id],
  );
});
