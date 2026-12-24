import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAdminHealth } from '../src/lib/admin-health';
import type { Event } from '../src/lib/types';

const wednesday = new Date('2030-11-20T12:00:00-03:00'); // weekend: 22 (sex), 23 (sab), 24 (dom)

const makeEvent = (id: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: `Evento ${id}`,
    starts_at: '2030-11-22T20:00:00-03:00',
    ends_at: null,
    status: 'published',
    is_free: true,
    price: '',
    cover_url: 'https://example.com/foto.jpg',
    gallery: [],
    environment: 'coberto',
    deleted_at: null,
    ...extra,
  }) as Event;

test('computeAdminHealth mede sexta, sábado e domingo e classifica empty, low e ok', () => {
  const events: Event[] = [
    makeEvent('f1', { starts_at: '2030-11-22T19:00:00-03:00' }),
    makeEvent('f2', { starts_at: '2030-11-22T21:00:00-03:00' }),
    makeEvent('s1', { starts_at: '2030-11-23T20:00:00-03:00' }),
    // domingo vazio!
    makeEvent('draft-sun', { starts_at: '2030-11-24T18:00:00-03:00', status: 'draft' }),
  ];

  const summary = computeAdminHealth(events, wednesday);
  assert.equal(summary.weekendStart, '2030-11-22');
  assert.equal(summary.weekendEnd, '2030-11-24');
  assert.deepEqual(
    summary.days.map((d) => [d.key, d.count, d.level]),
    [
      ['fri', 2, 'ok'],
      ['sat', 1, 'low'],
      ['sun', 0, 'empty'],
    ],
  );
});

test('computeAdminHealth detecta eventos futuros sem foto, sem ambiente e pagos sem valor', () => {
  const events: Event[] = [
    makeEvent('ok'),
    makeEvent('sem-foto', { cover_url: '', gallery: [] }),
    makeEvent('sem-amb', { environment: null }),
    makeEvent('sem-valor', { is_free: false, price: '' }),
    makeEvent('cancelado', { status: 'cancelled', cover_url: '', environment: null }),
    makeEvent('passado', { starts_at: '2030-11-18T20:00:00-03:00', cover_url: '' }),
  ];

  const summary = computeAdminHealth(events, wednesday);
  assert.deepEqual(summary.missingPhoto.map((e) => e.id), ['sem-foto']);
  assert.deepEqual(summary.missingEnvironment.map((e) => e.id), ['sem-amb']);
  assert.deepEqual(summary.missingPrice.map((e) => e.id), ['sem-valor']);
});
