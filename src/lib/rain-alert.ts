import { day } from './dates';
import { shiftDay, weekendStart } from './weekend';

export const IPATINGA_COORDS = {
  latitude: -19.4683,
  longitude: -42.5367,
  timezone: 'America/Sao_Paulo',
} as const;

export const OPEN_METEO_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${IPATINGA_COORDS.latitude}` +
  `&longitude=${IPATINGA_COORDS.longitude}` +
  `&daily=weather_code,precipitation_probability_max,precipitation_sum` +
  `&timezone=${encodeURIComponent(IPATINGA_COORDS.timezone)}` +
  `&forecast_days=10`;

const CACHE_KEY = 'tr:rain-forecast:v1';
const CACHE_TTL_MS = 30 * 60 * 1000;

export type CoveredPeriod = 'all' | 'today' | 'tomorrow' | 'weekend' | 'week';

export function parseCoveredPeriod(value?: string | null): CoveredPeriod {
  if (
    value === 'today' ||
    value === 'tomorrow' ||
    value === 'weekend' ||
    value === 'week'
  ) {
    return value;
  }
  return 'all';
}

export interface DailyForecast {
  date: string;
  weatherCode: number;
  rainProbability: number;
  precipitationMm: number;
}

export interface RainAlertSummary {
  weekendStart: string;
  rainyDays: DailyForecast[];
  maxProbability: number;
  maxPrecipitationMm: number;
  headline: string;
  detail: string;
  targetHref: string;
}

const RAIN_WEATHER_CODES = new Set([
  51, 53, 55, 56, 57, // garoa
  61, 63, 65, 66, 67, // chuva
  80, 81, 82, // pancadas de chuva
  95, 96, 99, // tempestade
]);

export function isRainyForecast(entry: DailyForecast): boolean {
  if (entry.rainProbability >= 50) return true;
  if (entry.precipitationMm >= 2) return true;
  if (
    RAIN_WEATHER_CODES.has(entry.weatherCode) &&
    (entry.rainProbability >= 35 || entry.precipitationMm >= 1)
  ) {
    return true;
  }
  return false;
}

export function parseOpenMeteoDaily(payload: unknown): DailyForecast[] {
  if (!payload || typeof payload !== 'object') return [];
  const daily = (payload as { daily?: Record<string, unknown> }).daily;
  if (!daily || typeof daily !== 'object') return [];
  const dates = Array.isArray(daily.time) ? daily.time : [];
  const codes = Array.isArray(daily.weather_code) ? daily.weather_code : [];
  const probs = Array.isArray(daily.precipitation_probability_max)
    ? daily.precipitation_probability_max
    : [];
  const sums = Array.isArray(daily.precipitation_sum)
    ? daily.precipitation_sum
    : [];

  const result: DailyForecast[] = [];
  for (let i = 0; i < dates.length; i++) {
    const date = dates[i];
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const weatherCode = Number(codes[i] ?? 0);
    const rainProbability = Number(probs[i] ?? 0);
    const precipitationMm = Number(sums[i] ?? 0);
    result.push({
      date,
      weatherCode: Number.isFinite(weatherCode) ? weatherCode : 0,
      rainProbability: Number.isFinite(rainProbability)
        ? Math.max(0, Math.min(100, Math.round(rainProbability)))
        : 0,
      precipitationMm: Number.isFinite(precipitationMm)
        ? Math.max(0, precipitationMm)
        : 0,
    });
  }
  return result;
}

function dayLabel(date: string, todayDate: string): string {
  if (date === todayDate) return 'hoje';
  const weekday = new Date(date + 'T12:00:00Z').getUTCDay();
  if (weekday === 5) return 'na sexta';
  if (weekday === 6) return 'no sábado';
  if (weekday === 0) return 'no domingo';
  return 'no fim de semana';
}

function formatRainyDaysHeadline(dates: string[], todayDate: string): string {
  if (dates.length >= 3) {
    return 'Previsão de chuva neste fim de semana';
  }
  const labels = dates.map((d) => dayLabel(d, todayDate));
  if (labels.length === 1) {
    return `Previsão de chuva ${labels[0]}`;
  }
  if (labels.length === 2) {
    return `Previsão de chuva ${labels[0]} e ${labels[1]}`;
  }
  return 'Previsão de chuva no fim de semana';
}

export function evaluateWeekendRainAlert(
  forecasts: DailyForecast[],
  now: Date,
  targetWeekendStart?: string,
): RainAlertSummary | null {
  if (!forecasts.length) return null;
  const todayDate = day(now);
  const start = targetWeekendStart || weekendStart(now);
  const weekendDates = new Set([start, shiftDay(start, 1), shiftDay(start, 2)]);

  const rainyDays = forecasts
    .filter(
      (entry) =>
        weekendDates.has(entry.date) &&
        entry.date >= todayDate &&
        isRainyForecast(entry),
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  if (!rainyDays.length) return null;

  const maxProbability = Math.max(...rainyDays.map((d) => d.rainProbability));
  const maxPrecipitationMm = Math.max(
    ...rainyDays.map((d) => d.precipitationMm),
  );
  const headline = formatRainyDaysHeadline(
    rainyDays.map((d) => d.date),
    todayDate,
  );
  const detail =
    maxProbability > 0
      ? `Até ${maxProbability}% de chance em Ipatinga`
      : 'Chuva prevista em Ipatinga';

  return {
    weekendStart: start,
    rainyDays,
    maxProbability,
    maxPrecipitationMm,
    headline,
    detail,
    targetHref: '/cobertos?periodo=weekend',
  };
}

let memoryCache: { expiresAt: number; data: DailyForecast[] } | null = null;
let inflightRequest: Promise<DailyForecast[]> | null = null;

function readStorageCache(nowMs: number): DailyForecast[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      expiresAt?: number;
      data?: DailyForecast[];
    };
    if (
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt > nowMs &&
      Array.isArray(parsed.data)
    ) {
      return parsed.data;
    }
  } catch {}
  return null;
}

function writeStorageCache(nowMs: number, data: DailyForecast[]) {
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ expiresAt: nowMs + CACHE_TTL_MS, data }),
    );
  } catch {}
}

export async function fetchIpatingaForecast(
  fetcher: typeof fetch = fetch,
): Promise<DailyForecast[]> {
  const nowMs = Date.now();
  if (memoryCache && memoryCache.expiresAt > nowMs) {
    return memoryCache.data;
  }
  const stored = readStorageCache(nowMs);
  if (stored) {
    memoryCache = { expiresAt: nowMs + CACHE_TTL_MS, data: stored };
    return stored;
  }
  if (inflightRequest) return inflightRequest;

  inflightRequest = (async () => {
    try {
      const response = await fetcher(OPEN_METEO_URL, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return [];
      const json = await response.json();
      const parsed = parseOpenMeteoDaily(json);
      if (parsed.length) {
        memoryCache = { expiresAt: Date.now() + CACHE_TTL_MS, data: parsed };
        writeStorageCache(Date.now(), parsed);
      }
      return parsed;
    } catch {
      return [];
    } finally {
      inflightRequest = null;
    }
  })();

  return inflightRequest;
}
