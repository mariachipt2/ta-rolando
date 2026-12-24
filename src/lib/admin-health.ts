import { formatInTimeZone } from 'date-fns-tz';
import type { Event } from './types';
import { day, TZ, upcoming } from './dates';
import { shiftDay, weekendEvents, weekendStart } from './weekend';

export type DayHealthLevel = 'empty' | 'low' | 'ok';

export interface WeekendDayStat {
  key: 'fri' | 'sat' | 'sun';
  label: string;
  date: string;
  shortDate: string;
  count: number;
  level: DayHealthLevel;
}

export interface AdminHealthSummary {
  weekendStart: string;
  weekendEnd: string;
  days: WeekendDayStat[];
  missingPhoto: Event[];
  missingEnvironment: Event[];
  missingPrice: Event[];
}

const levelFor = (count: number): DayHealthLevel =>
  count === 0 ? 'empty' : count === 1 ? 'low' : 'ok';

export function computeAdminHealth(events: Event[], now: Date): AdminHealthSummary {
  const start = weekendStart(now);
  const end = shiftDay(start, 2);
  const activeWeekend = weekendEvents(events, start, now);

  const meta: { key: 'fri' | 'sat' | 'sun'; offset: number; label: string }[] = [
    { key: 'fri', offset: 0, label: 'Sexta' },
    { key: 'sat', offset: 1, label: 'Sábado' },
    { key: 'sun', offset: 2, label: 'Domingo' },
  ];

  const days: WeekendDayStat[] = meta.map(({ key, offset, label }) => {
    const date = shiftDay(start, offset);
    const count = activeWeekend.filter(
      (event) => (day(event.starts_at) < start ? start : day(event.starts_at)) === date,
    ).length;
    return {
      key,
      label,
      date,
      shortDate: formatInTimeZone(date + 'T12:00:00Z', TZ, 'dd/MM'),
      count,
      level: levelFor(count),
    };
  });

  const activeFuture = events.filter(
    (event) =>
      !event.deleted_at &&
      event.status !== 'cancelled' &&
      upcoming(event, now),
  );

  const missingPhoto = activeFuture.filter(
    (event) => !event.cover_url && !(event.gallery && event.gallery.length > 0),
  );
  const missingEnvironment = activeFuture.filter((event) => !event.environment);
  const missingPrice = activeFuture.filter(
    (event) => !event.is_free && !(event.price || '').trim(),
  );

  return {
    weekendStart: start,
    weekendEnd: end,
    days,
    missingPhoto,
    missingEnvironment,
    missingPrice,
  };
}
