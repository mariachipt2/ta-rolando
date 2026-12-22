import { z } from 'zod';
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
export type RainAlertMode = 'auto' | 'always' | 'off';

export const rainAlertSettingsSchema = z.object({
  mode: z.enum(['auto', 'always', 'off']),
  min_probability: z.coerce
    .number()
    .int('Informe um percentual inteiro.')
    .min(10, 'A probabilidade mínima deve ser pelo menos 10%.')
    .max(100, 'A probabilidade mínima não pode passar de 100%.'),
  min_precipitation_mm: z.coerce
    .number()
    .min(0, 'O volume mínimo não pode ser negativo.')
    .max(50, 'O volume mínimo deve ser no máximo 50 mm.'),
  show_on_home: z.boolean(),
  show_on_weekend: z.boolean(),
  updated_at: z.string().optional(),
});

export type RainAlertSettings = z.infer<typeof rainAlertSettingsSchema>;

export const initialRainAlertSettings: RainAlertSettings = {
  mode: 'always',
  min_probability: 50,
  min_precipitation_mm: 2,
  show_on_home: true,
  show_on_weekend: true,
};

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
  kind: 'rain' | 'sun';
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

export function isRainyForecast(
  entry: DailyForecast,
  thresholds: Pick<
    RainAlertSettings,
    'min_probability' | 'min_precipitation_mm'
  > = initialRainAlertSettings,
): boolean {
  const minProb = thresholds.min_probability;
  const minMm = thresholds.min_precipitation_mm;
  if (entry.rainProbability >= minProb) return true;
  if (minMm > 0 && entry.precipitationMm >= minMm) return true;
  const softProb = Math.max(20, minProb - 15);
  const softMm = minMm > 0 ? Math.max(0.5, minMm * 0.5) : 1;
  if (
    RAIN_WEATHER_CODES.has(entry.weatherCode) &&
    (entry.rainProbability >= softProb || entry.precipitationMm >= softMm)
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
  settings: RainAlertSettings = { ...initialRainAlertSettings, mode: 'auto' },
  placement: 'home' | 'weekend' = 'home',
): RainAlertSummary | null {
  if (settings.mode === 'off') return null;
  if (placement === 'home' && !settings.show_on_home) return null;
  if (placement === 'weekend' && !settings.show_on_weekend) return null;

  const todayDate = day(now);
  const start = targetWeekendStart || weekendStart(now);
  const weekendDates = new Set([start, shiftDay(start, 1), shiftDay(start, 2)]);

  const weekendForecasts = forecasts
    .filter((entry) => weekendDates.has(entry.date) && entry.date >= todayDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const rainyDays = weekendForecasts.filter((entry) =>
    isRainyForecast(entry, settings),
  );

  if (rainyDays.length > 0) {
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
      kind: 'rain',
      weekendStart: start,
      rainyDays,
      maxProbability,
      maxPrecipitationMm,
      headline,
      detail,
      targetHref: '/cobertos?periodo=weekend',
    };
  }

  if (settings.mode === 'always') {
    const maxProbability = weekendForecasts.length
      ? Math.max(...weekendForecasts.map((d) => d.rainProbability))
      : 0;
    const maxPrecipitationMm = weekendForecasts.length
      ? Math.max(...weekendForecasts.map((d) => d.precipitationMm))
      : 0;
    return {
      kind: 'sun',
      weekendStart: start,
      rainyDays: [],
      maxProbability,
      maxPrecipitationMm,
      headline: 'Tempo firme neste fim de semana',
      detail:
        weekendForecasts.length > 0
          ? maxProbability > 0
            ? `Chance de chuva até ${maxProbability}% em Ipatinga · plano B sempre à mão`
            : 'Sol e tempo seco em Ipatinga · plano B sempre à mão'
          : 'Previsão de Ipatinga · veja também os rolês em locais cobertos',
      targetHref: '/cobertos?periodo=weekend',
    };
  }

  return null;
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
