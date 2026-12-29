import type { Event } from './types';
import { agendaSelection } from './daily-agenda';
import { inPeriod } from './dates';
import { fuzzySearchEvents } from './fuzzy-search';

export function coveredEvents(
  events: Event[],
  now: Date,
  period = 'all',
  entry = 'all',
  query = '',
) {
  const base = agendaSelection(events, '', now, 'all').events.filter(
    (event) =>
      event.environment === 'coberto' &&
      (period === 'all' || inPeriod(event.starts_at, event.ends_at, period, now)) &&
      (entry === 'all' || event.is_free === (entry === 'free')),
  );
  return query.trim() ? fuzzySearchEvents(base, query) : base;
}
