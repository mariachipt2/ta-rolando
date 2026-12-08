import type { Event } from './types';

export type PriceRange = { min: number; max: number };
export type PriceKind = 'all' | 'free' | 'paid';
const amount = '(?:\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
const rangePattern = new RegExp('^(?:de\\s+)?(?:r\\$\\s*)?(' + amount + ')(?:\\s*(?:a|ate|-)\\s*(?:r\\$\\s*)?(' + amount + '))?(?:\\s*(?:por pessoa|/pessoa))?$');

/** Strict BRL parsing: never treat conditional discounts, age or times as prices. */
export function parseMoney(value: string): number | null {
  const raw = value.trim();
  if (!new RegExp('^' + amount + '$').test(raw)) return null;
  const numeric = raw.includes(',') ? raw.replaceAll('.', '').replace(',', '.') : /\.\d{3}(?:\.|$)/.test(raw) ? raw.replaceAll('.', '') : raw;
  const number = Number(numeric);
  return Number.isFinite(number) && number >= 0 && number <= 999999999.99 ? Math.round(number * 100) / 100 : null;
}

export function confirmedPriceRange(event: Pick<Event, 'is_free' | 'price'>): PriceRange | null {
  if (event.is_free === true) return { min: 0, max: 0 };
  const normalized = (event.price || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[–—]/g, '-');
  const match = normalized.match(rangePattern);
  if (!match) return null;
  const min = parseMoney(match[1]), max = parseMoney(match[2] || match[1]);
  return min !== null && max !== null && min > 0 && max >= min ? { min, max } : null;
}

export function formatMoney(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Persist through the existing price field; all consumers keep the same contract. */
export function serializePrice(min: number, max = min): string {
  return min === max ? formatMoney(min) : `${formatMoney(min)} a ${formatMoney(max)}`;
}

export function priceBoundsError(minText: string, maxText: string): string {
  const min = minText.trim() ? parseMoney(minText) : null;
  const max = maxText.trim() ? parseMoney(maxText) : null;
  if ((minText.trim() && min === null) || (maxText.trim() && max === null)) return 'Informe um valor válido em reais, com até duas casas decimais.';
  if (min !== null && max !== null && min > max) return 'O valor máximo deve ser maior ou igual ao mínimo.';
  return '';
}

export function matchesPrice(event: Pick<Event, 'is_free' | 'price'>, kind: PriceKind, minText = '', maxText = ''): boolean {
  if (kind === 'free' && event.is_free !== true) return false;
  if (kind === 'paid' && event.is_free !== false) return false;
  if (!minText.trim() && !maxText.trim()) return true;
  if (priceBoundsError(minText, maxText)) return false;
  const range = confirmedPriceRange(event);
  if (!range) return false;
  const min = minText.trim() ? parseMoney(minText)! : 0;
  const max = maxText.trim() ? parseMoney(maxText)! : Infinity;
  // A price range must fit completely, so a cheap half-ticket doesn't imply a cheap full ticket.
  return range.min >= min && range.max <= max;
}
