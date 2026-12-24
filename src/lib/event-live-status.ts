import type { Event } from './types';

export const SOON_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 horas

export type EventLiveKind = 'live' | 'soon';

export interface EventLiveStatus {
  kind: EventLiveKind;
  label: string;
  minutesUntilStart: number;
}

function formatMinutesUntil(minutes: number): string {
  if (minutes <= 1) return 'Começa agora';
  if (minutes < 60) return `Começa em ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return `Começa em ${hours}h`;
  return `Começa em ${hours}h${String(rem).padStart(2, '0')}`;
}

export function getEventLiveStatus(
  event: Pick<
    Event,
    'starts_at' | 'ends_at' | 'time_tbd' | 'status' | 'sold_out' | 'deleted_at'
  >,
  nowMs: number,
): EventLiveStatus | null {
  if (
    !Number.isFinite(nowMs) ||
    event.time_tbd ||
    event.status === 'cancelled' ||
    event.status === 'draft' ||
    event.sold_out ||
    event.deleted_at
  ) {
    return null;
  }

  const startMs = Date.parse(event.starts_at);
  if (!Number.isFinite(startMs)) return null;

  if (startMs <= nowMs) {
    if (!event.ends_at) return null;
    const endMs = Date.parse(event.ends_at);
    if (Number.isFinite(endMs) && endMs > nowMs) {
      return {
        kind: 'live',
        label: 'Rolando agora',
        minutesUntilStart: 0,
      };
    }
    return null;
  }

  const diffMs = startMs - nowMs;
  if (diffMs <= SOON_WINDOW_MS) {
    const minutes = Math.ceil(diffMs / 60000);
    return {
      kind: 'soon',
      label: formatMinutesUntil(minutes),
      minutesUntilStart: minutes,
    };
  }

  return null;
}

export function liveAndSoonEvents(events: Event[], nowMs: number): Event[] {
  const matched: { event: Event; status: EventLiveStatus }[] = [];
  for (const event of events) {
    const status = getEventLiveStatus(event, nowMs);
    if (status) matched.push({ event, status });
  }
  return matched
    .sort(
      (a, b) =>
        Number(a.status.kind !== 'live') - Number(b.status.kind !== 'live') ||
        Date.parse(a.event.starts_at) - Date.parse(b.event.starts_at) ||
        a.event.id.localeCompare(b.event.id),
    )
    .map((item) => item.event);
}
