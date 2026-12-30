import test from 'node:test';
import assert from 'node:assert/strict';
import type { Event } from '../src/lib/types';
import {
  buildItineraryCombos,
  buildItineraryWhatsappText,
  canPairStops,
  estimateEventTicket,
  findAlternativeStops,
  formatTotalWithExtras,
  listItineraryDays,
} from '../src/lib/night-itinerary';
import { programLink } from '../src/lib/event-selection';

const NOW = new Date('2027-01-08T15:00:00-03:00'); // Friday afternoon

function makeEvent(overrides: Partial<Event> & { id: string; title: string; starts_at: string }): Event {
  return {
    slug: overrides.id,
    description: '',
    category_id: 'cat-1',
    time_tbd: false,
    ends_at: null,
    venue_name: 'Bar do Horto',
    environment: 'coberto',
    nightlife_venue: false,
    address: 'Av. Castelo Branco, 100',
    neighborhood: 'Horto',
    city: 'Ipatinga',
    state: 'MG',
    organizer: 'Produtora Local',
    family_friendly: false,
    is_free: false,
    price: 'R$ 30,00',
    ticket_url: '',
    age_rating: '16 anos',
    cover_url: '',
    gallery: [],
    additional_info: '',
    status: 'published',
    publish_at: null,
    featured: false,
    created_at: '2027-01-01T12:00:00Z',
    interest_count: 5,
    ...overrides,
  };
}

test('monta combo Horto 18h -> Cidade Nobre 22h somando entradas e distância real', () => {
  const warmup = makeEvent({
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Esquenta Pôr do Sol & Gastronomia',
    starts_at: '2027-01-09T18:00:00-03:00',
    ends_at: '2027-01-09T21:00:00-03:00',
    venue_name: 'Deck Horto',
    neighborhood: 'Horto',
    is_free: true,
    price: '',
    categories: { id: 'c1', name: 'Gastronomia', icon: 'Utensils', active: true },
  });

  const conflict = makeEvent({
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Evento com choque de horário 18h45',
    starts_at: '2027-01-09T18:45:00-03:00',
    venue_name: 'Outro Bar',
    neighborhood: 'Horto',
    price: 'R$ 20,00',
  });

  const main = makeEvent({
    id: '33333333-3333-4333-8333-333333333333',
    title: 'Show Acústico Especial na Cidade Nobre',
    starts_at: '2027-01-09T22:00:00-03:00',
    venue_name: 'Ipaminas Clube',
    neighborhood: 'Cidade Nobre',
    is_free: false,
    price: 'R$ 40,00 a R$ 60,00',
    categories: { id: 'c2', name: 'Shows e música', icon: 'Music', active: true },
  });

  assert.equal(canPairStops(warmup, conflict, 'casal').valid, false);
  assert.equal(canPairStops(warmup, main, 'casal').valid, true);

  const combos = buildItineraryCombos([warmup, conflict, main], {
    vibe: 'casal',
    now: NOW,
  });

  // (warmup 18h -> conflict 18h45) é bloqueado; (warmup 18h -> main 22h) vence no topo do ranking
  assert.ok(
    !combos.some((c) => c.warmup.id === warmup.id && c.main.id === conflict.id),
    'Não pode parear dois eventos com apenas 45 min de diferença',
  );
  assert.equal(combos.length, 2);
  const combo = combos[0];
  assert.equal(combo.warmup.id, warmup.id);
  assert.equal(combo.main.id, main.id);
  assert.equal(combo.gapMinutes, 240);
  assert.ok(combo.distanceKm > 1.5 && combo.distanceKm < 8, `Distância esperada em Ipatinga, veio ${combo.distanceKm}`);
  assert.equal(combo.ticketsMin, 40);
  assert.equal(combo.ticketsMax, 60);
  assert.equal(combo.ticketsSummaryLabel.replace(/\u00A0/g, ' '), 'R$ 40,00 a R$ 60,00 / pessoa');
  assert.equal(
    formatTotalWithExtras(combo.ticketsMin, combo.ticketsMax, 65, true, combo.anyUnknownTicket).replace(/\u00A0/g, ' '),
    'R$ 105,00 a R$ 125,00 / pessoa',
  );
});

test('vibe familia filtra eventos +18 e baladas noturnas, mantendo passeios livres', () => {
  const park = makeEvent({
    id: '44444444-4444-4444-8444-444444444444',
    title: 'Tarde Cultural no Parque Ipanema',
    starts_at: '2027-01-10T15:00:00-03:00',
    venue_name: 'Parque Ipanema',
    neighborhood: 'Veneza',
    family_friendly: true,
    age_rating: 'Livre',
    is_free: true,
    price: '',
  });

  const theater = makeEvent({
    id: '55555555-5555-4555-8555-555555555555',
    title: 'Espetáculo no Teatro Usiminas',
    starts_at: '2027-01-10T18:30:00-03:00',
    venue_name: 'Shopping Vale do Aço',
    neighborhood: 'Industrial',
    family_friendly: true,
    age_rating: 'Livre',
    is_free: false,
    price: 'R$ 25,00',
  });

  const club18 = makeEvent({
    id: '66666666-6666-4666-8666-666666666666',
    title: 'Balada Open Bar Madrugada',
    starts_at: '2027-01-10T23:00:00-03:00',
    venue_name: 'Mansão Music Hall',
    neighborhood: 'Veneza I',
    nightlife_venue: true,
    age_rating: '18 anos',
    price: 'R$ 90,00',
  });

  const familyCombos = buildItineraryCombos([park, theater, club18], {
    vibe: 'familia',
    now: NOW,
  });

  assert.equal(familyCombos.length, 1);
  assert.equal(familyCombos[0].warmup.id, park.id);
  assert.equal(familyCombos[0].main.id, theater.id);
});

test('troca individual de parada, listagem de dias e convite WhatsApp sem surrogate pairs', () => {
  const e1 = makeEvent({
    id: '77777777-7777-4777-8777-777777777777',
    title: 'Feirinha do Cariru',
    starts_at: '2027-01-09T17:00:00-03:00',
    neighborhood: 'Cariru',
    is_free: true,
    price: '',
  });
  const e2 = makeEvent({
    id: '88888888-8888-4888-8888-888888888888',
    title: 'Happy Hour Bom Retiro',
    starts_at: '2027-01-09T17:30:00-03:00',
    neighborhood: 'Bom Retiro',
    is_free: true,
    price: '',
  });
  const main = makeEvent({
    id: '99999999-9999-4999-8999-999999999999',
    title: 'Rock de Garagem Gratuito',
    starts_at: '2027-01-09T21:00:00-03:00',
    neighborhood: 'Centro',
    is_free: true,
    price: '',
  });

  const days = listItineraryDays([e1, e2, main], 'economica', false, NOW);
  assert.equal(days.length, 1);
  assert.equal(days[0].dayKey, '2027-01-09');
  assert.equal(days[0].comboCount, 2);

  const combos = buildItineraryCombos([e1, e2, main], { vibe: 'economica', now: NOW });
  assert.equal(combos[0].ticketsSummaryLabel, 'Entrada 100% gratuita');

  const alternatives = findAlternativeStops([e1, e2, main], combos[0], 'warmup', false, NOW);
  assert.equal(alternatives.length, 1);

  const shareUrl = programLink(
    'https://tarolandoipatinga.com.br/#/roteiro?vibe=economica',
    [combos[0].warmup.id, combos[0].main.id],
    'Roteiro Galera econômica',
  );
  assert.ok(shareUrl.includes('#/programacao-compartilhada?'));

  const nativeShareUrl = new URL(
    programLink(
      'https://tarolandoipatinga.com.br/roteiro?vibe=economica',
      [combos[0].warmup.id, combos[0].main.id],
      'Roteiro Galera econômica',
    ),
  );
  assert.equal(nativeShareUrl.pathname, '/programacao-compartilhada');

  const waText = buildItineraryWhatsappText(combos[0], {
    includeExtras: true,
    extraPerPerson: 35,
    shareUrl,
  });
  assert.ok(waText.includes('1) ESQUENTA'));
  assert.ok(waText.includes('2) ROLE PRINCIPAL'));
  assert.ok(!/[\uD800-\uDFFF]/.test(waText), 'Não deve conter emojis surrogate-pair que quebram no WhatsApp Web/Desktop');
});

test('estimateEventTicket extrai preços parciais quando há R$ explícito', () => {
  const partial = estimateEventTicket({
    is_free: false,
    price: 'A partir de R$ 25,00 (1º lote)',
    sold_out: false,
  });
  assert.equal(partial.known, true);
  assert.equal(partial.min, 25);
});
