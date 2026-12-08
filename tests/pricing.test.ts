import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confirmedPriceRange, formatMoney, matchesPrice, parseMoney, priceBoundsError, serializePrice } from '../src/lib/pricing';
import { matchesTimelineFilters } from '../src/lib/timeline';
import type { Event } from '../src/lib/types';
const paid = (price: string) => ({is_free: false, price});

test('Valores em reais, centavos e milhares são interpretados sem extrair números de textos', () => {
  for (const [raw, value] of [['25',25],['25,5',25.5],['25.50',25.5],['1.200,00',1200],['1.200',1200],['0',0]] as const) assert.equal(parseMoney(raw),value);
  for (const raw of ['','-1','NaN','Infinity','25,001','1e3','20 + taxa','R$ 20','9999999999999']) assert.equal(parseMoney(raw),null,raw);
});
test('Preço exato e faixa antigos continuam funcionando sem migrar o banco', () => {
  assert.deepEqual(confirmedPriceRange(paid('R$ 25,50')), {min:25.5,max:25.5});
  assert.deepEqual(confirmedPriceRange(paid('De R$ 20 a R$ 50')), {min:20,max:50});
  assert.deepEqual(confirmedPriceRange(paid('R$ 20,00 – R$ 50,00')), {min:20,max:50});
  assert.equal(confirmedPriceRange(paid('R$ 50 a R$ 20')), null);
  assert.deepEqual(confirmedPriceRange({is_free:true,price:'qualquer texto'}),{min:0,max:0});
});
test('Condições especiais, preço desconhecido ou zero não viram entrada barata', () => {
  for (const price of ['','Pago','A partir de R$ 20','R$ 20 meia / R$ 40 inteira','R$ 20 + taxa','R$ 60 o casal','OFF até 22h','R$ 0','Grátis até 21h']) {
    assert.equal(confirmedPriceRange(paid(price)),null,price);
    assert.equal(matchesPrice(paid(price),'all','','30'),false,price);
    assert.equal(matchesPrice(paid(price),'all'),true,price);
  }
});
test('Filtros têm limites inclusivos e comparam toda a faixa, sem confundir meia-entrada', () => {
  assert.equal(matchesPrice(paid('R$ 30'),'all','20','30'),true);
  assert.equal(matchesPrice(paid('R$ 30,01'),'all','20','30'),false);
  assert.equal(matchesPrice(paid('R$ 20 a R$ 50'),'all','','30'),false);
  assert.equal(matchesPrice(paid('R$ 20 a R$ 50'),'all','20','50'),true);
  assert.equal(matchesPrice(paid('R$ 20 a R$ 50'),'all','25','60'),false);
  assert.equal(matchesPrice(paid('R$ 25'),'paid','','25'),true);
});
test('Gratuitos e valores inválidos não dão falsos positivos', () => {
  const free={is_free:true,price:''};
  assert.equal(matchesPrice(free,'all','','20'),true);
  assert.equal(matchesPrice(free,'all','1','20'),false);
  assert.equal(matchesPrice(free,'paid','','20'),false);
  assert.equal(matchesPrice(paid('R$ 10'),'free','','20'),false);
  for(const [min,max] of [['50','20'],['abc','30'],['','-1']]) {
    assert.ok(priceBoundsError(min,max));
    assert.equal(matchesPrice(paid('R$ 20'),'all',min,max),false);
  }
});
test('Serialização do cadastro é reversível em centavos e compatível com o campo atual', () => {
  for(const [min,max] of [[25.5,25.5],[20,50],[1200,1400.99]]) {
    const value=serializePrice(min,max);
    assert.deepEqual(confirmedPriceRange(paid(value)),{min,max});
    assert.ok(value.startsWith('R$'));
  }
  assert.match(formatMoney(25.5),/25,50/);
});
test('Calendário combina preço, bairro e organizador sem ignorar filtros anteriores', () => {
  const event={...paid('R$ 25'),organizer:'Casa',neighborhood:'Centro'} as Event;
  assert.equal(matchesTimelineFilters(event,{price:'all',organizer:'casa',neighborhood:'centro',maxPrice:'25'}),true);
  assert.equal(matchesTimelineFilters(event,{price:'all',organizer:'casa',neighborhood:'centro',maxPrice:'20'}),false);
  assert.equal(matchesTimelineFilters(event,{price:'all',organizer:'outra',neighborhood:'centro',maxPrice:'25'}),false);
});
