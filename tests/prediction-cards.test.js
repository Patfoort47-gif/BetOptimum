import test from 'node:test';
import assert from 'node:assert/strict';
import { cardMarkets, predictionOrder } from '../src/matches/prediction-cards.js';

const markets = ['home', 'draw', 'away', 'over'].map((key, i) => ({
  key,
  odd: 2,
  probability: 0.2 + i / 10,
  available: true,
  real: true
}));
const match = {
  realOddsMarkets: markets.map((p) => p.key),
  odds: Object.fromEntries(markets.map((p) => [p.key, 2])),
  oddsBookmakerCounts: Object.fromEntries(markets.map((p) => [p.key, 10]))
};
test('Pronostics : au plus trois marchés admissibles, sans remplissage', () => {
  assert.deepEqual(
    cardMarkets(match, markets).map((p) => p.key),
    ['over', 'away', 'draw']
  );
  for (const n of [0, 1, 2]) assert.equal(cardMarkets(match, markets.slice(0, n)).length, n);
  assert.deepEqual(cardMarkets({ ...match, oddsBookmakerCounts: { home: 9 } }, markets), []);
  assert.deepEqual(cardMarkets(match, [{ ...markets[0], real: false }]), []);
  assert.deepEqual(cardMarkets({ ...match, predictionManaged: true }, markets), []);
  assert.deepEqual(
    cardMarkets({ ...match, odds: { home: 1.15 } }, [{ ...markets[0], odd: 1.15 }]),
    []
  );
});
test('Les choix du jour précèdent les autres rencontres, sans doublons', () => {
  const rows = markets.map((notificationPick, i) => ({
    ...match,
    id: String(i),
    notificationPick,
    kickoff: '2026-12-26T15:00Z'
  }));
  const { ordered, leaders } = predictionOrder(rows, 'UTC', Date.parse('2026-12-26T08:00Z'));
  assert.equal(leaders.size, 3);
  assert.deepEqual(
    ordered.map((m) => m.id),
    ['3', '2', '1', '0']
  );
});
