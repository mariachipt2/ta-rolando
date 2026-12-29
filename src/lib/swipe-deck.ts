import type { Event } from './types';
import { agendaSelection } from './daily-agenda';
import { inPeriod } from './dates';

export type SwipeFilter = 'all' | 'weekend' | 'free' | 'covered';

export const SWIPE_LIKES_KEY = 'tr:swipe-likes:v1';
const UUID_RE = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export function sanitizeLikedIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string' || !UUID_RE.test(item)) continue;
    const lower = item.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    unique.push(lower);
    if (unique.length >= 20) break;
  }
  return unique;
}

export function buildSwipeQueue(
  events: Event[],
  now: Date,
  filter: SwipeFilter = 'all',
  dismissedIds: Set<string> = new Set(),
): Event[] {
  const base = agendaSelection(events, '', now, 'all').events.filter(
    (e) => !e.sold_out && !dismissedIds.has(e.id.toLowerCase()),
  );

  const filtered = base.filter((e) => {
    if (filter === 'weekend' && !inPeriod(e.starts_at, e.ends_at, 'weekend', now)) {
      return false;
    }
    if (filter === 'free' && !e.is_free) return false;
    if (filter === 'covered' && e.environment !== 'coberto') return false;
    return true;
  });

  const hasCover = (e: Event) => Boolean(e.cover_url || e.gallery?.[0]);

  return [...filtered].sort(
    (a, b) =>
      Number(hasCover(b)) - Number(hasCover(a)) ||
      Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
      Date.parse(a.starts_at) - Date.parse(b.starts_at) ||
      a.id.localeCompare(b.id),
  );
}
