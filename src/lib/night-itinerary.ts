import { formatInTimeZone } from 'date-fns-tz';
import type { Event } from './types';
import { TZ, day, displayDate, eventTime, upcoming } from './dates';
import { distanceKm, resolveEventCoordinates } from './ipatinga-map';
import { confirmedPriceRange, formatMoney, parseMoney, type PriceRange } from './pricing';
import { forChildren, isNightlifeCategory } from './event-discovery';

export type ItineraryVibe = 'casal' | 'economica' | 'noitada' | 'familia';

export interface VibeDefinition {
  id: ItineraryVibe;
  label: string;
  tagline: string;
  description: string;
  badge: string;
  suggestedExtraPerPerson: number;
  extraDescription: string;
}

export const ITINERARY_VIBES: VibeDefinition[] = [
  {
    id: 'casal',
    label: 'Casal',
    tagline: 'Clima a dois sem pressa',
    description: 'Começa num fim de tarde gastronômico, cultural ou bar charmoso e emenda num show ou noite especial.',
    badge: 'A DOIS',
    suggestedExtraPerPerson: 65,
    extraDescription: 'Petisco/jantar + bebida por pessoa',
  },
  {
    id: 'economica',
    label: 'Galera econômica',
    tagline: 'Muito rolê gastando pouco',
    description: 'Prioriza eventos gratuitos ou entradas acessíveis, praças, feiras e bares bons de resenha.',
    badge: 'CUSTO BAIXO',
    suggestedExtraPerPerson: 35,
    extraDescription: 'Lanche + bebida econômica por pessoa',
  },
  {
    id: 'noitada',
    label: 'Noitada completa',
    tagline: 'Do esquenta ao palco principal',
    description: 'Esquenta em bar ou encontro no início da noite seguido de show, festa ou balada mais tarde.',
    badge: 'ENERGIA ALTA',
    suggestedExtraPerPerson: 80,
    extraDescription: 'Esquenta + drinks na noite por pessoa',
  },
  {
    id: 'familia',
    label: 'Tarde em família',
    tagline: 'Programa leve e seguro',
    description: 'Combina passeios ao ar livre, cultura, shopping e gastronomia em horários tranquilos e livres.',
    badge: 'LIVRE / FAMÍLIA',
    suggestedExtraPerPerson: 45,
    extraDescription: 'Lanche ou café em família por pessoa',
  },
];

export interface EventTicketEstimate {
  isFree: boolean;
  known: boolean;
  min: number;
  max: number;
  label: string;
}

export interface ItineraryCombo {
  id: string;
  dayKey: string;
  dayLabel: string;
  vibe: ItineraryVibe;
  warmup: Event;
  main: Event;
  gapMinutes: number;
  distanceKm: number;
  distanceLabel: string;
  travelLabel: string;
  mapsRouteUrl: string;
  warmupCost: EventTicketEstimate;
  mainCost: EventTicketEstimate;
  ticketsMin: number;
  ticketsMax: number;
  allTicketsKnown: boolean;
  anyUnknownTicket: boolean;
  ticketsSummaryLabel: string;
  score: number;
  reason: string;
}

export interface ItineraryDayOption {
  dayKey: string;
  label: string;
  shortLabel: string;
  comboCount: number;
  eventCount: number;
}

const WEEKDAY_PT: Record<string, string> = {
  Mon: 'Segunda',
  Tue: 'Terça',
  Wed: 'Quarta',
  Thu: 'Quinta',
  Fri: 'Sexta',
  Sat: 'Sábado',
  Sun: 'Domingo',
};

const WEEKDAY_SHORT_PT: Record<string, string> = {
  Mon: 'Seg',
  Tue: 'Ter',
  Wed: 'Qua',
  Thu: 'Qui',
  Fri: 'Sex',
  Sat: 'Sáb',
  Sun: 'Dom',
};

const norm = (value: string) =>
  (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function parseVibeParam(raw?: string | null): ItineraryVibe {
  if (raw === 'casal' || raw === 'economica' || raw === 'noitada' || raw === 'familia') {
    return raw;
  }
  return 'casal';
}

export function getVibeDefinition(vibe: ItineraryVibe): VibeDefinition {
  return ITINERARY_VIBES.find((item) => item.id === vibe) || ITINERARY_VIBES[0];
}

export function estimateEventTicket(
  event: Pick<Event, 'is_free' | 'price' | 'sold_out'>,
): EventTicketEstimate {
  if (event.is_free) {
    return {
      isFree: true,
      known: true,
      min: 0,
      max: 0,
      label: 'Gratuito',
    };
  }

  const strict: PriceRange | null = confirmedPriceRange(event);
  if (strict) {
    return {
      isFree: strict.max === 0,
      known: true,
      min: strict.min,
      max: strict.max,
      label:
        strict.min === strict.max
          ? formatMoney(strict.min)
          : `${formatMoney(strict.min)} a ${formatMoney(strict.max)}`,
    };
  }

  const raw = (event.price || '').trim();
  if (raw) {
    const matches = Array.from(
      raw.matchAll(/(?:r\$\s*)(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/gi),
    )
      .map((m) => parseMoney(m[1]))
      .filter((n): n is number => n !== null && n > 0);

    if (matches.length > 0) {
      const min = Math.min(...matches);
      const max = Math.max(...matches);
      return {
        isFree: false,
        known: true,
        min,
        max,
        label: min === max ? `~${formatMoney(min)}` : `${formatMoney(min)} a ${formatMoney(max)}`,
      };
    }
  }

  return {
    isFree: false,
    known: false,
    min: 0,
    max: 0,
    label: raw || 'Consultar valor',
  };
}

export function formatItineraryTicketsLabel(
  a: EventTicketEstimate,
  b: EventTicketEstimate,
): { min: number; max: number; allKnown: boolean; anyUnknown: boolean; label: string } {
  const min = a.min + b.min;
  const max = a.max + b.max;
  const allKnown = a.known && b.known;
  const anyUnknown = !allKnown;

  if (a.isFree && b.isFree) {
    return {
      min: 0,
      max: 0,
      allKnown: true,
      anyUnknown: false,
      label: 'Entrada 100% gratuita',
    };
  }

  if (allKnown) {
    const label =
      min === max
        ? `${formatMoney(min)} / pessoa`
        : `${formatMoney(min)} a ${formatMoney(max)} / pessoa`;
    return { min, max, allKnown: true, anyUnknown: false, label };
  }

  if (a.known || b.known) {
    const knownPart = a.known ? a : b;
    const base =
      knownPart.min === 0
        ? '1 gratuito + 1 a consultar'
        : `A partir de ${formatMoney(knownPart.min)} + 1 a consultar`;
    return { min, max, allKnown: false, anyUnknown: true, label: base };
  }

  return {
    min: 0,
    max: 0,
    allKnown: false,
    anyUnknown: true,
    label: 'Valores a consultar nos eventos',
  };
}

export function formatTotalWithExtras(
  ticketsMin: number,
  ticketsMax: number,
  extraPerPerson: number,
  includeExtras: boolean,
  anyUnknownTicket: boolean,
): string {
  const extra = includeExtras ? extraPerPerson : 0;
  const min = ticketsMin + extra;
  const max = ticketsMax + extra;
  if (min === 0 && max === 0 && !anyUnknownTicket) {
    return 'R$ 0,00 (entradas gratuitas)';
  }
  const prefix = anyUnknownTicket ? 'A partir de ' : '';
  if (min === max) {
    return `${prefix}${formatMoney(min)} / pessoa`;
  }
  return `${prefix}${formatMoney(min)} a ${formatMoney(max)} / pessoa`;
}

export function formatDistanceBetweenStops(km: number, sameVenue: boolean): {
  distanceLabel: string;
  travelLabel: string;
} {
  if (sameVenue || km < 0.15) {
    return {
      distanceLabel: 'Mesmo local',
      travelLabel: 'Sem deslocamento',
    };
  }
  if (km < 1) {
    const meters = Math.max(200, Math.round((km * 1000) / 50) * 50);
    const walkMin = Math.max(3, Math.round(km * 12));
    return {
      distanceLabel: `${meters} m`,
      travelLabel: `~${walkMin} min a pé`,
    };
  }
  const formattedKm = km.toFixed(1).replace('.', ',');
  const carMin = Math.max(4, Math.round((km / 28) * 60 + 3));
  return {
    distanceLabel: `${formattedKm} km`,
    travelLabel: `~${carMin} min de carro/app`,
  };
}

export function buildMultiStopMapsUrl(warmup: Event, main: Event): string {
  const originText = [warmup.venue_name, warmup.address, warmup.neighborhood, warmup.city || 'Ipatinga', 'MG']
    .filter(Boolean)
    .join(', ');
  const destText = [main.venue_name, main.address, main.neighborhood, main.city || 'Ipatinga', 'MG']
    .filter(Boolean)
    .join(', ');
  return (
    'https://www.google.com/maps/dir/?api=1&origin=' +
    encodeURIComponent(originText) +
    '&destination=' +
    encodeURIComponent(destText) +
    '&travelmode=driving'
  );
}

function localHour(iso: string): number {
  const hh = Number(formatInTimeZone(iso, TZ, 'H'));
  const mm = Number(formatInTimeZone(iso, TZ, 'm'));
  return hh + mm / 60;
}

export function formatItineraryDayLabel(dayKey: string, now = new Date()): {
  label: string;
  shortLabel: string;
} {
  const todayKey = day(now);
  const tomorrowDate = new Date(new Date(todayKey + 'T12:00:00Z').getTime() + 86400000);
  const tomorrowKey = tomorrowDate.toISOString().slice(0, 10);

  const anchor = new Date(dayKey + 'T12:00:00Z');
  const weekdayEn = formatInTimeZone(anchor, 'UTC', 'EEE');
  const ddmm = formatInTimeZone(anchor, 'UTC', 'dd/MM');
  const weekday = WEEKDAY_PT[weekdayEn] || weekdayEn;
  const weekdayShort = WEEKDAY_SHORT_PT[weekdayEn] || weekdayEn;

  if (dayKey === todayKey) {
    return { label: `Hoje · ${ddmm}`, shortLabel: `Hoje (${ddmm})` };
  }
  if (dayKey === tomorrowKey) {
    return { label: `Amanhã · ${ddmm}`, shortLabel: `Amanhã (${ddmm})` };
  }
  return {
    label: `${weekday} · ${ddmm}`,
    shortLabel: `${weekdayShort} · ${ddmm}`,
  };
}

function isAdultRestricted(event: Event): boolean {
  const rating = norm(event.age_rating || '');
  return rating.includes('18') || rating.includes('adult');
}

function eventText(event: Event): string {
  return norm(
    `${event.title} ${event.description} ${event.categories?.name || ''} ${event.venue_name}`,
  );
}

export function isEligibleForVibe(
  event: Event,
  vibe: ItineraryVibe,
  onlyCovered = false,
  now = new Date(),
): boolean {
  if (event.deleted_at || event.status === 'cancelled' || event.sold_out) return false;
  if (
    event.status !== 'published' &&
    !(event.status === 'scheduled' && event.publish_at && Date.parse(event.publish_at) <= now.getTime())
  ) {
    return false;
  }
  if (!upcoming(event, now)) return false;
  if (event.time_tbd) return false;

  if (onlyCovered && event.environment !== 'coberto') return false;

  if (vibe === 'familia') {
    if (isAdultRestricted(event)) return false;
    if (event.nightlife_venue || isNightlifeCategory(event.categories)) return false;
    const hour = localHour(event.starts_at);
    if (hour >= 22 || hour < 7) return false;
  }

  return true;
}

function scoreSingleEventForRole(
  event: Event,
  vibe: ItineraryVibe,
  role: 'warmup' | 'main',
): number {
  let score = 10;
  const text = eventText(event);
  const cat = norm(event.categories?.name || '');
  const hour = localHour(event.starts_at);
  const cost = estimateEventTicket(event);
  const isNightlife = Boolean(event.nightlife_venue || isNightlifeCategory(event.categories));

  const isFoodOrFair =
    cat.includes('gastronomia') ||
    cat.includes('feira') ||
    text.includes('gastronomi') ||
    text.includes('feira') ||
    text.includes('cervej') ||
    text.includes('happy hour') ||
    text.includes('por do sol') ||
    text.includes('sunset') ||
    text.includes('bar');

  const isCultureOrShow =
    cat.includes('show') ||
    cat.includes('musica') ||
    cat.includes('teatro') ||
    cat.includes('cultura') ||
    cat.includes('humor') ||
    cat.includes('festa');

  if (role === 'warmup') {
    if (isFoodOrFair) score += 18;
    if (hour >= 14 && hour <= 20.5) score += 14;
    if (cost.isFree) score += 10;
  } else {
    if (isCultureOrShow || isNightlife) score += 18;
    if (hour >= 19 || (vibe === 'familia' && hour >= 16 && hour <= 20.5)) score += 14;
    if (event.featured) score += 8;
  }

  if (vibe === 'casal') {
    if (
      cat.includes('gastronomia') ||
      cat.includes('teatro') ||
      cat.includes('cultura') ||
      cat.includes('show') ||
      text.includes('acustic') ||
      text.includes('mpb') ||
      text.includes('jazz') ||
      text.includes('vinho') ||
      text.includes('jantar') ||
      text.includes('humor')
    ) {
      score += 22;
    }
    if (!forChildren(event)) score += 4;
  } else if (vibe === 'economica') {
    if (cost.isFree) {
      score += 34;
    } else if (cost.known && cost.min <= 30) {
      score += 22;
    } else if (cost.known && cost.min <= 50) {
      score += 8;
    } else if (cost.known && cost.min > 70) {
      score -= 22;
    }
  } else if (vibe === 'noitada') {
    if (role === 'warmup' && (isFoodOrFair || isNightlife) && hour >= 16 && hour <= 21.5) {
      score += 24;
    }
    if (role === 'main' && (isNightlife || cat.includes('show') || cat.includes('festa')) && hour >= 20) {
      score += 28;
    }
    if (forChildren(event) && hour < 17) score -= 12;
  } else if (vibe === 'familia') {
    if (forChildren(event)) score += 30;
    if (norm(event.age_rating || '').includes('livre')) score += 16;
    if (
      cat.includes('familia') ||
      cat.includes('infantil') ||
      cat.includes('parque') ||
      cat.includes('cultura') ||
      cat.includes('teatro') ||
      cat.includes('feira') ||
      cat.includes('esporte')
    ) {
      score += 18;
    }
    if (hour >= 9 && hour <= 19.5) score += 14;
  }

  score += Math.min(12, Math.round((event.interest_count || 0) * 1.5));
  return score;
}

function buildComboReason(
  vibe: ItineraryVibe,
  warmup: Event,
  main: Event,
  km: number,
  ticketsAllFree: boolean,
): string {
  const sameHood =
    warmup.neighborhood &&
    main.neighborhood &&
    norm(warmup.neighborhood) === norm(main.neighborhood);

  if (ticketsAllFree) {
    return sameHood
      ? `Combo 100% gratuito sem sair do bairro ${warmup.neighborhood}.`
      : 'Roteiro com duas paradas gratuitas e horários encaixados sem correria.';
  }
  if (sameHood) {
    return `Tudo pertinho no ${warmup.neighborhood}: fácil de emendar a pé ou em poucos minutos.`;
  }
  if (km <= 2.5) {
    return `Deslocamento curto (${km.toFixed(1).replace('.', ',')} km) entre ${warmup.neighborhood || warmup.venue_name} e ${main.neighborhood || main.venue_name}.`;
  }
  if (vibe === 'casal') {
    return 'Horários confortáveis para curtir o esquenta com calma antes da atração principal.';
  }
  if (vibe === 'noitada') {
    return 'Começa aquecendo a noite e chega no rolê principal no auge do movimento.';
  }
  if (vibe === 'familia') {
    return 'Programação diurna/início da noite sem choque de horário e tranquila para todas as idades.';
  }
  return 'Bom equilíbrio entre preço de entrada, intervalo de tempo e deslocamento em Ipatinga.';
}

/**
 * Checks whether two events form a realistic sequential combo (Warmup -> Main).
 * Allows same-day pairs OR late-night carryover up to 04:00 AM next calendar day.
 */
export function canPairStops(warmup: Event, main: Event, vibe: ItineraryVibe): {
  valid: boolean;
  gapMinutes: number;
} {
  if (warmup.id === main.id) return { valid: false, gapMinutes: 0 };

  const startA = Date.parse(warmup.starts_at);
  const startB = Date.parse(main.starts_at);
  if (!Number.isFinite(startA) || !Number.isFinite(startB)) {
    return { valid: false, gapMinutes: 0 };
  }

  const gapMinutes = Math.round((startB - startA) / 60000);
  const minGap = 90; // at least 1h30 between starts so user enjoys stop 1
  const maxGap = vibe === 'familia' ? 390 : 450; // up to 6.5h–7.5h

  if (gapMinutes < minGap || gapMinutes > maxGap) {
    return { valid: false, gapMinutes };
  }

  const dayA = day(warmup.starts_at);
  const dayB = day(main.starts_at);
  if (dayA !== dayB) {
    // Allow late-night party starting between 00:00 and 03:30 of the immediate next calendar day
    const nextDay = new Date(new Date(dayA + 'T12:00:00Z').getTime() + 86400000)
      .toISOString()
      .slice(0, 10);
    const hourB = localHour(main.starts_at);
    if (dayB !== nextDay || hourB > 3.5 || vibe === 'familia') {
      return { valid: false, gapMinutes };
    }
  }

  // If warmup has a strict short end time that extends way past main's start AND isn't a long open fair/bar, check overlap
  if (warmup.ends_at) {
    const endA = Date.parse(warmup.ends_at);
    const durationAMin = (endA - startA) / 60000;
    // Short seated events (like a 2h theater play) shouldn't still be running 45+ mins after main starts
    if (durationAMin > 0 && durationAMin <= 160 && endA > startB + 15 * 60000) {
      return { valid: false, gapMinutes };
    }
  }

  // If main ends before or right as user could arrive
  if (main.ends_at) {
    const endB = Date.parse(main.ends_at);
    if (endB <= startA + 120 * 60000) {
      return { valid: false, gapMinutes };
    }
  }

  return { valid: true, gapMinutes };
}

export function createItineraryCombo(
  warmup: Event,
  main: Event,
  vibe: ItineraryVibe,
  now = new Date(),
): ItineraryCombo {
  const gapMinutes = Math.max(0, Math.round((Date.parse(main.starts_at) - Date.parse(warmup.starts_at)) / 60000));
  const coordsA = resolveEventCoordinates(warmup);
  const coordsB = resolveEventCoordinates(main);
  const sameVenue =
    Boolean(warmup.venue_name && main.venue_name) &&
    norm(warmup.venue_name) === norm(main.venue_name);
  const km = sameVenue ? 0 : distanceKm(coordsA, coordsB);
  const { distanceLabel, travelLabel } = formatDistanceBetweenStops(km, sameVenue);

  const warmupCost = estimateEventTicket(warmup);
  const mainCost = estimateEventTicket(main);
  const ticketTotals = formatItineraryTicketsLabel(warmupCost, mainCost);

  const dayKey = day(warmup.starts_at);
  const { label: dayLabel } = formatItineraryDayLabel(dayKey, now);

  // Ideal gap around 150–240 min (2.5h to 4h)
  const idealGapBonus = Math.max(0, 18 - Math.abs(gapMinutes - 195) / 10);
  // Proximity bonus (closer stops are much nicer in Ipatinga)
  const proximityBonus = Math.max(-10, 20 - km * 3.2);
  // Economic penalty if total tickets exceed budget
  const budgetAdjustment =
    vibe === 'economica'
      ? ticketTotals.min === 0
        ? 25
        : Math.max(-35, 18 - ticketTotals.min * 0.45)
      : 0;

  const score =
    scoreSingleEventForRole(warmup, vibe, 'warmup') +
    scoreSingleEventForRole(main, vibe, 'main') +
    idealGapBonus +
    proximityBonus +
    budgetAdjustment;

  return {
    id: `${warmup.id}__${main.id}`,
    dayKey,
    dayLabel,
    vibe,
    warmup,
    main,
    gapMinutes,
    distanceKm: km,
    distanceLabel,
    travelLabel,
    mapsRouteUrl: buildMultiStopMapsUrl(warmup, main),
    warmupCost,
    mainCost,
    ticketsMin: ticketTotals.min,
    ticketsMax: ticketTotals.max,
    allTicketsKnown: ticketTotals.allKnown,
    anyUnknownTicket: ticketTotals.anyUnknown,
    ticketsSummaryLabel: ticketTotals.label,
    score: Math.round(score * 10) / 10,
    reason: buildComboReason(
      vibe,
      warmup,
      main,
      km,
      warmupCost.isFree && mainCost.isFree,
    ),
  };
}

export function buildItineraryCombos(
  events: Event[],
  options: {
    vibe: ItineraryVibe;
    dayKey?: string;
    onlyCovered?: boolean;
    now?: Date;
    limit?: number;
  },
): ItineraryCombo[] {
  const { vibe, dayKey, onlyCovered = false, now = new Date(), limit = 16 } = options;
  const eligible = events
    .filter((ev) => isEligibleForVibe(ev, vibe, onlyCovered, now))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));

  const combos: ItineraryCombo[] = [];

  for (let i = 0; i < eligible.length; i++) {
    const warmup = eligible[i];
    if (dayKey && day(warmup.starts_at) !== dayKey) continue;

    for (let j = i + 1; j < eligible.length; j++) {
      const main = eligible[j];
      const check = canPairStops(warmup, main, vibe);
      if (!check.valid) {
        if (Date.parse(main.starts_at) - Date.parse(warmup.starts_at) > 14 * 3600 * 1000) {
          break;
        }
        continue;
      }
      combos.push(createItineraryCombo(warmup, main, vibe, now));
    }
  }

  combos.sort((a, b) => b.score - a.score || Date.parse(a.warmup.starts_at) - Date.parse(b.warmup.starts_at));

  // Diversify top results so the first few options don't repeat the exact same pair structure endlessly
  const diversified: ItineraryCombo[] = [];
  const usedWarmups = new Map<string, number>();
  const usedMains = new Map<string, number>();

  for (const combo of combos) {
    const wCount = usedWarmups.get(combo.warmup.id) || 0;
    const mCount = usedMains.get(combo.main.id) || 0;
    if (wCount < 2 && mCount < 2) {
      diversified.push(combo);
      usedWarmups.set(combo.warmup.id, wCount + 1);
      usedMains.set(combo.main.id, mCount + 1);
    }
    if (diversified.length >= limit) break;
  }

  if (diversified.length < Math.min(limit, combos.length)) {
    for (const combo of combos) {
      if (!diversified.some((d) => d.id === combo.id)) {
        diversified.push(combo);
      }
      if (diversified.length >= limit) break;
    }
  }

  return diversified;
}

export function listItineraryDays(
  events: Event[],
  vibe: ItineraryVibe,
  onlyCovered = false,
  now = new Date(),
): ItineraryDayOption[] {
  const eligible = events.filter((ev) => isEligibleForVibe(ev, vibe, onlyCovered, now));
  const countsByDay = new Map<string, number>();
  for (const ev of eligible) {
    const k = day(ev.starts_at);
    countsByDay.set(k, (countsByDay.get(k) || 0) + 1);
  }

  const allCombos = buildItineraryCombos(events, {
    vibe,
    onlyCovered,
    now,
    limit: 200,
  });
  const combosByDay = new Map<string, number>();
  for (const c of allCombos) {
    combosByDay.set(c.dayKey, (combosByDay.get(c.dayKey) || 0) + 1);
  }

  const dayKeys = Array.from(new Set([...combosByDay.keys(), ...countsByDay.keys()])).sort();
  return dayKeys
    .filter((k) => (combosByDay.get(k) || 0) > 0)
    .slice(0, 10)
    .map((dayKey) => {
      const { label, shortLabel } = formatItineraryDayLabel(dayKey, now);
      return {
        dayKey,
        label,
        shortLabel,
        comboCount: combosByDay.get(dayKey) || 0,
        eventCount: countsByDay.get(dayKey) || 0,
      };
    });
}

export function findAlternativeStops(
  events: Event[],
  current: ItineraryCombo,
  role: 'warmup' | 'main',
  onlyCovered = false,
  now = new Date(),
): Event[] {
  const eligible = events.filter((ev) => isEligibleForVibe(ev, current.vibe, onlyCovered, now));
  if (role === 'warmup') {
    return eligible
      .filter((candidate) => candidate.id !== current.warmup.id && canPairStops(candidate, current.main, current.vibe).valid)
      .sort(
        (a, b) =>
          createItineraryCombo(b, current.main, current.vibe, now).score -
          createItineraryCombo(a, current.main, current.vibe, now).score,
      );
  }
  return eligible
    .filter((candidate) => candidate.id !== current.main.id && canPairStops(current.warmup, candidate, current.vibe).valid)
    .sort(
      (a, b) =>
        createItineraryCombo(current.warmup, b, current.vibe, now).score -
        createItineraryCombo(current.warmup, a, current.vibe, now).score,
    );
}

/**
 * Formats a clean plain-text WhatsApp message (no UTF-16 surrogate-pair emojis
 * so WhatsApp Desktop & Web never render replacement characters).
 */
export function buildItineraryWhatsappText(
  combo: ItineraryCombo,
  options: {
    includeExtras: boolean;
    extraPerPerson: number;
    shareUrl?: string;
  },
): string {
  const vibeDef = getVibeDefinition(combo.vibe);
  const warmupPlace = [combo.warmup.venue_name, combo.warmup.neighborhood]
    .filter(Boolean)
    .join(' - ');
  const mainPlace = [combo.main.venue_name, combo.main.neighborhood]
    .filter(Boolean)
    .join(' - ');
  const totalEstimate = formatTotalWithExtras(
    combo.ticketsMin,
    combo.ticketsMax,
    options.extraPerPerson,
    options.includeExtras,
    combo.anyUnknownTicket,
  );

  const lines = [
    `Bora nesse roteiro em Ipatinga? (${vibeDef.label} - ${combo.dayLabel})`,
    '',
    `1) ESQUENTA (${eventTime(combo.warmup)})`,
    `*${combo.warmup.title}*`,
    `Local: ${warmupPlace}`,
    `Entrada: ${combo.warmupCost.label}`,
    '',
    `Deslocamento: ${combo.distanceLabel} (${combo.travelLabel})`,
    '',
    `2) ROLE PRINCIPAL (${eventTime(combo.main)})`,
    `*${combo.main.title}*`,
    `Local: ${mainPlace}`,
    `Entrada: ${combo.mainCost.label}`,
    '',
    `Estimativa por pessoa${options.includeExtras ? ' (com consumo)' : ' (entradas)'}: ${totalEstimate}`,
  ];

  if (options.shareUrl) {
    lines.push('', `Ver roteiro completo: ${options.shareUrl}`);
  } else {
    lines.push(
      '',
      `Quando: ${displayDate(combo.warmup.starts_at)} -> ${eventTime(combo.main)}`,
    );
  }

  return lines.join('\n');
}
