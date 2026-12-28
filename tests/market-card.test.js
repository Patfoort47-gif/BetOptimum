import test from 'node:test';
import assert from 'node:assert/strict';
import { marketCard, marketSources } from '../src/matches/market-card.js';
const market = {
  key: 'over',
  label: 'Plus de 2,5 buts',
  odd: 1.55,
  probability: 0.76,
  value: 0.178
};
const match = {
  odds: { over: 1.55 },
  id: 'a',
  realOddsMarkets: ['over'],
  oddsBookmakerCounts: { over: 10 },
  bookmakerOffers: Array.from({ length: 10 }, (_, i) => ({
    key: 'book' + i,
    over: 1.55,
    overUpdatedAt: new Date(Date.now() - 49 * 3600000).toISOString()
  }))
};
test('une offre ancienne reste signalée dans la vue courte et datée dans le détail', () => {
  const card = marketCard(match, market, true),
    sources = marketSources(match, [market]);
  assert.match(card, /Offre ancienne/);
  assert.match(card, /MOYENNE · 10/);
  assert.match(card, /EV estimée \+17,8 %/);
  assert.match(card, /Potentiel \+55 %/);
  assert.match(card, /76/);
  assert.ok(!card.includes('(Paris)'));
  assert.match(sources, /Paris/);
  assert.match(sources, /10 bookmakers/);
  assert.match(sources, /offre ancienne/);
});
test('une estimation ne devient ni une moyenne ni une value ; les dates manquantes restent inconnues', () => {
  const card = marketCard({ ...match, realOddsMarkets: [] }, market);
  assert.equal(card, '');
  assert.ok(!card.includes('has-value'));
  assert.ok(!card.includes('MOYENNE'));
  assert.match(
    marketCard(
      {
        ...match,
        bookmakerOffers: Array.from({ length: 10 }, (_, i) => ({ key: 'book' + i, over: 1.55 }))
      },
      market
    ),
    /Date inconnue/
  );
  assert.ok(!marketCard({ ...match, oddsBookmakerCounts: {} }, market).includes('undefined'));
});
test('les libellés et identifiants sont échappés sans altérer la cote ou la probabilité', () => {
  const card = marketCard(
    { ...match, id: '" onclick="bad()' },
    { ...market, label: '<img onerror=bad()>' }
  );
  assert.ok(!card.includes('<img'));
  assert.match(card, /&lt;img/);
  assert.match(card, /1,55/);
  assert.match(card, /probabilité du modèle 76 %/);
});

test('BET-476 : une offre de 30 heures reste disponible après les créneaux de collecte', () => {
  const stamp = new Date(Date.now() - 30 * 3600000).toISOString();
  const current = {
    ...match,
    checkCurrentOdds: true,
    oddsUpdatedByMarket: { over: stamp },
    bookmakerOffers: match.bookmakerOffers.map((o) => ({ ...o, overUpdatedAt: stamp }))
  };
  const card = marketCard(current, market);
  assert.match(card, /MOYENNE · 10/);
  assert.doesNotMatch(card, /Offre ancienne/);
  assert.equal(
    marketCard(
      {
        ...current,
        oddsUpdatedByMarket: { over: new Date(Date.now() - 48 * 3600000).toISOString() }
      },
      market
    ),
    ''
  );
});
