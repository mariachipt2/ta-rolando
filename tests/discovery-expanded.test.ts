import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DISCOVERY_SOURCES,
  discoveryList,
  discoveryQuerySource,
  isDiscoveryUrl,
  parseDiscovery,
  parseSymplaEvent,
} from '../supabase/functions/_shared/discovery';

const now = new Date('2026-10-01T12:00:00-03:00');

test('DISCOVERY_SOURCES inclui Socialyte, Sympla, Eventbrite, Pystta e Lhever e aceita all', () => {
  assert.deepEqual(Object.keys(DISCOVERY_SOURCES), [
    'socialyte',
    'sympla',
    'eventbrite',
    'pystta',
    'lhever',
  ]);
  assert.equal(discoveryQuerySource('all'), 'all');
  assert.equal(discoveryQuerySource('sympla'), 'sympla');
  assert.equal(discoveryQuerySource('eventbrite'), 'eventbrite');
  assert.equal(
    isDiscoveryUrl('https://www.sympla.com.br/evento/invasao-alien-ipatinga/3656909', 'sympla'),
    true,
  );
  assert.equal(
    isDiscoveryUrl('https://www.eventbrite.com.br/e/show-em-ipatinga-tickets-123456', 'eventbrite'),
    true,
  );
});

test('parseSymplaEvent extrai título, datas, endereço, pagamento e capa de evento do Sympla em Ipatinga', () => {
  const html = `
    <meta property="og:title" content="INVASÃO ALIEN (IPATINGA)"/>
    <meta property="og:image" content="https://images.sympla.com.br/6afb1268a0f7b-lg.png"/>
    <script>{"paymentEventType":"paid","id":3656909,"name":"INVASÃO ALIEN (IPATINGA)","startDate":"2026-11-16 16:00:00","endDate":"2027-02-28 21:00:00","venue":{"id":1058682,"name":"Shopping Vale do Aço","address":"Avenida Pedro Linhares Gomes","addressNum":"3900","neighborhood":"Industrial","city":"Ipatinga"}}</script>
  `;
  const listHtml = `<a href="https://www.sympla.com.br/evento/invasao-alien-ipatinga/3656909">Ver</a>`;
  assert.deepEqual(discoveryList(listHtml, 'sympla'), [
    'https://www.sympla.com.br/evento/invasao-alien-ipatinga/3656909',
  ]);

  const items = parseSymplaEvent(
    html,
    'https://www.sympla.com.br/evento/invasao-alien-ipatinga/3656909',
    now,
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].source, 'sympla');
  assert.equal(items[0].title, 'INVASÃO ALIEN (IPATINGA)');
  assert.equal(items[0].venue_name, 'Shopping Vale do Aço');
  assert.equal(items[0].address, 'Avenida Pedro Linhares Gomes, 3900');
  assert.equal(items[0].neighborhood, 'Industrial');
  assert.equal(items[0].is_free, false);
  assert.equal(items[0].image_url, 'https://images.sympla.com.br/6afb1268a0f7b-lg.png');
});

test('parseDiscovery lê eventos JSON-LD do Eventbrite em Ipatinga', () => {
  const html = `<script type="application/ld+json">{
    "@type":"Event",
    "name":"Encontro Tech Ipatinga",
    "url":"https://www.eventbrite.com.br/e/encontro-tech-ipatinga-tickets-999",
    "startDate":"2026-11-20T19:00:00-03:00",
    "isAccessibleForFree":true,
    "location":{"@type":"Place","name":"Centro Cultural","address":{"addressLocality":"Ipatinga","streetAddress":"Av. Pedro Linhares, 3900"}}
  }</script>`;
  const items = parseDiscovery(html, now, 'eventbrite');
  assert.equal(items.length, 1);
  assert.equal(items[0].source, 'eventbrite');
  assert.equal(items[0].title, 'Encontro Tech Ipatinga');
  assert.equal(items[0].is_free, true);
});
