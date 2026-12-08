"use client";
import { useEffect, useId, useRef, useState } from 'react';
import { confirmedPriceRange, parseMoney, priceBoundsError, serializePrice } from '@/lib/pricing';

const inputValue = (value: number) => value.toFixed(2).replace('.', ',');
export function PriceEditor({ value, isFree, onChange, onDirty }: { value: string; isFree: boolean; onChange: (value: string) => void; onDirty: () => void }) {
  const initial = confirmedPriceRange({is_free: false, price: value});
  const [min, setMin] = useState(initial ? inputValue(initial.min) : '');
  const [max, setMax] = useState(initial && initial.max !== initial.min ? inputValue(initial.max) : '');
  const emitted = useRef(value), minInput = useRef<HTMLInputElement>(null), maxInput = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    const range = confirmedPriceRange({is_free: false, price: value});
    setMin(range ? inputValue(range.min) : '');
    setMax(range && range.max !== range.min ? inputValue(range.max) : '');
  }, [value]);
  const error = isFree ? '' : priceBoundsError(min, max) || (max.trim() && !min.trim() ? 'Informe o valor inicial da entrada.' : '') || ((min.trim() && parseMoney(min) === 0) ? 'Para entrada sem cobrança, marque “Entrada gratuita”.' : '');
  useEffect(() => { minInput.current?.setCustomValidity(error); maxInput.current?.setCustomValidity(error); }, [error]);
  function update(nextMin: string, nextMax: string) {
    setMin(nextMin); setMax(nextMax); onDirty();
    if (priceBoundsError(nextMin, nextMax) || (nextMax.trim() && !nextMin.trim())) return;
    const amount = nextMin.trim() ? parseMoney(nextMin) : null;
    if (amount === 0) return;
    const next = amount === null ? '' : serializePrice(amount, nextMax.trim() ? parseMoney(nextMax)! : amount);
    emitted.current = next; onChange(next);
  }
  const legacy = value.trim() && !confirmedPriceRange({is_free: false, price: value});
  return <fieldset className="price-editor full"><legend>Valor da entrada</legend>
    {isFree ? <p className="muted">Entrada gratuita: aparece com valor R$ 0,00 nos filtros.</p> : <>
      <div className="price-editor-fields">
        <label>Valor da entrada (R$)<input ref={minInput} type="text" inputMode="decimal" value={min} maxLength={14} placeholder="Ex.: 25,00" aria-describedby={id} aria-invalid={!!error} onChange={e => update(e.target.value, max)} /></label>
        <label>Valor máximo (R$), se variar<input ref={maxInput} type="text" inputMode="decimal" value={max} maxLength={14} placeholder="Opcional. Ex.: 50,00" aria-describedby={id} aria-invalid={!!error} onChange={e => update(min, e.target.value)} /></label>
      </div>
      <small id={id} className={error ? 'error-text' : 'muted'} role={error ? 'alert' : undefined}>{error || 'Digite somente o valor em reais. Se não foi divulgado, deixe em branco. Promoções, meia-entrada e outras condições podem ser explicadas nas informações adicionais.'}</small>
      {legacy && <p className="notice">Preço anterior preservado: {value}. Esse texto não entra nos filtros por valor até você informar um preço confirmado. <button type="button" className="text-link" onClick={() => update('', '')}>Deixar valor não informado</button></p>}
    </>}
  </fieldset>;
}
