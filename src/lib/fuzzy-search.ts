import Fuse from 'fuse.js';
import type { Event } from './types';

const normalizeText = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

type SearchDoc = {
  event: Event;
  title: string;
  artists: string;
  venue: string;
  neighborhood: string;
  category: string;
};

export function fuzzySearchEvents(events: Event[], rawQuery: string): Event[] {
  const query = normalizeText(rawQuery);
  if (!query) return events;

  const docs: SearchDoc[] = events.map((event) => ({
    event,
    title: normalizeText(event.title || ''),
    artists: normalizeText((event.artists || []).map((a) => a.name).join(' ')),
    venue: normalizeText(event.venue_name || ''),
    neighborhood: normalizeText(event.neighborhood || ''),
    category: normalizeText(event.categories?.name || ''),
  }));

  if (query.length < 2) {
    return docs
      .filter((doc) =>
        `${doc.title} ${doc.artists} ${doc.venue} ${doc.neighborhood} ${doc.category}`.includes(
          query,
        ),
      )
      .map((doc) => doc.event);
  }

  const fuse = new Fuse(docs, {
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.36,
    minMatchCharLength: 2,
    keys: [
      { name: 'title', weight: 0.45 },
      { name: 'artists', weight: 0.25 },
      { name: 'venue', weight: 0.15 },
      { name: 'neighborhood', weight: 0.1 },
      { name: 'category', weight: 0.05 },
    ],
  });

  return fuse.search(query).map((match) => match.item.event);
}
