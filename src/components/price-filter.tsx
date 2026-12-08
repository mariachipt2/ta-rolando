"use client";
import { useId } from 'react';
import { priceBoundsError, type PriceKind } from '@/lib/pricing';

export function PriceFilter({kind, min, max, onKindChange, onMinChange, onMaxChange}: {
  kind: PriceKind; min: string; max: string;
  onKindChange: (value: PriceKind) => void; onMinChange: (value: string) => void; onMaxChange: (value: string) => void;
}) {
  const id = useId(), error = priceBoundsError(min, max);
  return <fieldset className="price-filter"><legend>Valor da entrada</legend>
    <div className="price-filter-fields">
      <label>Entrada<select value={kind} onChange={e => onKindChange(e.target.value as PriceKind)}><option value="all">Todas</option><option value="free">Gratuitos</option><option value="paid">Pagos</option></select></label>
      <label>Mínimo (R$)<input type="text" inputMode="decimal" value={min} maxLength={14} placeholder="Sem mínimo" aria-invalid={!!error} aria-describedby={id} onChange={e => onMinChange(e.target.value)} /></label>
      <label>Máximo (R$)<input type="text" inputMode="decimal" value={max} maxLength={14} placeholder="Sem limite" aria-invalid={!!error} aria-describedby={id} onChange={e => onMaxChange(e.target.value)} /></label>
    </div>
    <small id={id} className={error ? 'error-text' : 'muted'} role={error ? 'alert' : undefined}>{error || 'Filtra valores confirmados da entrada. Quando houver faixa de preços, ela precisa caber no intervalo escolhido. Consumo e transporte não estão incluídos.'}</small>
  </fieldset>;
}
