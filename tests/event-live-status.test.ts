import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getEventLiveStatus,
  liveAndSoonEvents,
} from '../src/lib/event-live-status';
import type { Event } from '../src/lib/types';

const nowMs = Date.parse('2030-11-22T20:00:00-03:00');

const makeEvent = (id: string, extra: Partial<Event> = {}): Event =>
  ({
    id,
    slug: id,
    title: id,
    starts_at: '2030-11-22T20:30:00-03:00',
    ends_at: null,
    time_tbd: false,
    status: 'published',
    sold_out: false,
    deleted_at: null,
    ...extra,
  }) as Event;

test('getEventLiveStatus detecta evento rolando agora somente quando ends_at ainda está aberto', () => {
  const live = makeEvent('live', {
    starts_at: '2030-11-22T19:00:00-03:00',
    ends_at: '2030-11-22T23:00:00-03:00',
  });
  const ended = makeEvent('ended', {
    starts_at: '2030-11-22T18:00:00-03:00',
    ends_at: '2030-11-22T19:59:00-03:00',
  });
  const noEnd = makeEvent('no-end', {
    starts_at: '2030-11-22T19:30:00-03:00',
    ends_at: null,
  });

  assert.deepEqual(getEventLiveStatus(live, nowMs), {
    kind: 'live',
    label: 'Rolando agora',
    minutesUntilStart: 0,
  });
  assert.equal(getEventLiveStatus(ended, nowMs), null);
  assert.equal(getEventLiveStatus(noEnd, nowMs), null);
});

test('getEventLiveStatus formata contagem para eventos nas próximas 2 horas e ignora fora da janela', () => {
  assert.equal(
    getEventLiveStatus(makeEvent('m25', { starts_at: '2030-11-22T20:25:00-03:00' }), nowMs)?.label,
    'Começa em 25 min',
  );
  assert.equal(
    getEventLiveStatus(makeEvent('h1', { starts_at: '2030-11-22T21:00:00-03:00' }), nowMs)?.label,
    'Começa em 1h',
  );
  assert.equal(
    getEventLiveStatus(makeEvent('h115', { starts_at: '2030-11-22T21:15:00-03:00' }), nowMs)?.label,
    'Começa em 1h15',
  );
  assert.equal(
    getEventLiveStatus(makeEvent('h2', { starts_at: '2030-11-22T22:00:00-03:00' }), nowMs)?.label,
    'Começa em 2h',
  );
  assert.equal(
    getEventLiveStatus(makeEvent('later', { starts_at: '2030-11-22T22:01:00-03:00' }), nowMs),
    null,
  );
});

test('getEventLiveStatus ignora horário a confirmar, cancelados, rascunhos e esgotados', () => {
  assert.equal(getEventLiveStatus(makeEvent('tbd', { time_tbd: true }), nowMs), null);
  assert.equal(getEventLiveStatus(makeEvent('cancel', { status: 'cancelled' }), nowMs), null);
  assert.equal(getEventLiveStatus(makeEvent('draft', { status: 'draft' }), nowMs), null);
  assert.equal(getEventLiveStatus(makeEvent('sold', { sold_out: true }), nowMs), null);
});

test('liveAndSoonEvents ordena rolando agora antes de começa em breve por horário', () => {
  const list = [
    makeEvent('soon-2', { starts_at: '2030-11-22T21:30:00-03:00' }),
    makeEvent('soon-1', { starts_at: '2030-11-22T20:20:00-03:00' }),
    makeEvent('live-1', {
      starts_at: '2030-11-22T19:00:00-03:00',
      ends_at: '2030-11-22T23:00:00-03:00',
    }),
    makeEvent('far', { starts_at: '2030-11-23T20:00:00-03:00' }),
  ];

  assert.deepEqual(
    liveAndSoonEvents(list, nowMs).map((e) => e.id),
    ['live-1', 'soon-1', 'soon-2'],
  );
});
