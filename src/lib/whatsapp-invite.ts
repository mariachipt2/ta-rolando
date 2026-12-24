import { displayDate } from './dates';
import type { Event } from './types';

export type InviteEvent = Pick<
  Event,
  'slug' | 'title' | 'starts_at' | 'time_tbd' | 'venue_name' | 'neighborhood' | 'city' | 'is_free' | 'price' | 'sold_out'
>;

export function eventPublicUrl(slug: string, currentHref?: string): string {
  const encodedSlug = encodeURIComponent(slug);
  if (!currentHref) return `/evento/${encodedSlug}`;
  try {
    const url = new URL(currentHref);
    if (url.hash.startsWith('#/')) {
      url.search = '';
      url.hash = `/evento/${encodedSlug}`;
      return url.href;
    }
    return `${url.origin}/evento/${encodedSlug}`;
  } catch {
    return `/evento/${encodedSlug}`;
  }
}

export function formatInvitePrice(
  event: Pick<Event, 'is_free' | 'price' | 'sold_out'>,
): string {
  if (event.sold_out) return 'Ingressos esgotados';
  if (event.is_free) return 'Entrada gratuita';
  const trimmed = (event.price || '').trim();
  return trimmed || 'Valor a confirmar';
}

export function buildWhatsappInvite(event: InviteEvent, url: string): string {
  const when = displayDate(event.starts_at, event.time_tbd);
  const locality = [event.neighborhood, event.city || 'Ipatinga']
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(', ');
  const where = locality ? `${event.venue_name} (${locality})` : event.venue_name;
  const price = formatInvitePrice(event);

  return [
    'Bora nesse rolê?',
    '',
    `*${event.title}*`,
    `Quando: ${when}`,
    `Onde: ${where}`,
    `Entrada: ${price}`,
    '',
    `Mais detalhes: ${url}`,
  ].join('\n');
}

export function buildWhatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
