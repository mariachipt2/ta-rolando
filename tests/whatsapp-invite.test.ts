import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsappInvite,
  buildWhatsappShareUrl,
  eventPublicUrl,
  formatInvitePrice,
  type InviteEvent,
} from '../src/lib/whatsapp-invite';

const sampleEvent: InviteEvent = {
  slug: 'samba-no-parque',
  title: 'Samba no Parque Ipanema',
  starts_at: '2030-11-23T19:00:00-03:00',
  time_tbd: false,
  venue_name: 'Parque Ipanema',
  neighborhood: 'Novo Centro',
  city: 'Ipatinga',
  is_free: true,
  price: '',
  sold_out: false,
};

test('eventPublicUrl gera link limpo para domínio Next.js e hash para GitHub Pages', () => {
  assert.equal(
    eventPublicUrl('samba-no-parque', 'https://tarolandoipatinga.com.br/fim-de-semana'),
    'https://tarolandoipatinga.com.br/evento/samba-no-parque',
  );
  assert.equal(
    eventPublicUrl('samba-no-parque', 'https://mariachipt2.github.io/ta-rolando/#/previa?tema=1'),
    'https://mariachipt2.github.io/ta-rolando/#/evento/samba-no-parque',
  );
  assert.equal(eventPublicUrl('samba-no-parque'), '/evento/samba-no-parque');
});

test('formatInvitePrice cobre gratuito, pago, esgotado e valor a confirmar', () => {
  assert.equal(formatInvitePrice({ is_free: true, price: '', sold_out: false }), 'Entrada gratuita');
  assert.equal(formatInvitePrice({ is_free: false, price: 'R$ 30', sold_out: false }), 'R$ 30');
  assert.equal(formatInvitePrice({ is_free: false, price: '', sold_out: false }), 'Valor a confirmar');
  assert.equal(formatInvitePrice({ is_free: false, price: 'R$ 30', sold_out: true }), 'Ingressos esgotados');
});

test('buildWhatsappInvite formata convite pronto com local, horário, valor e link sem emojis quebráveis', () => {
  const url = 'https://tarolandoipatinga.com.br/evento/samba-no-parque';
  const text = buildWhatsappInvite(sampleEvent, url);
  assert.match(text, /Bora nesse rolê\?/);
  assert.match(text, /\*Samba no Parque Ipanema\*/);
  assert.match(text, /Quando: 23\/11\/2030 · 19:00/);
  assert.match(text, /Onde: Parque Ipanema \(Novo Centro, Ipatinga\)/);
  assert.match(text, /Entrada: Entrada gratuita/);
  assert.match(text, /Mais detalhes: https:\/\/tarolandoipatinga\.com\.br\/evento\/samba-no-parque/);
  assert.ok(!/[\uD800-\uDFFF]/.test(text));
  assert.ok(buildWhatsappShareUrl(text).startsWith('https://wa.me/?text='));
});
