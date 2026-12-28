import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentOffersOnly, selectionFreshness } from '../src/core/data-freshness.js';
import {
  currentQuote,
  selectionBookmakerCount,
  quoteAvailable
} from '../src/model/quote-policy.js';
import { mergeCachedOffers } from '../src/model/odds-cache.js';
import { addQuoteMetadata } from '../scripts/fixture-files.mjs';

const now = Date.parse('2026-11-29T04:15Z');
const fresh = '2026-11-28T22:00Z',
  old = '2026-11-26T14:00Z';
test('La moyenne conserve la date la plus ancienne, distincte du flux et du nombre global', () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    key: 'b' + i,
    home: 2,
    homeUpdatedAt: i === 0 ? old : fresh,
    away: i ? 3 : null,
    awayUpdatedAt: fresh
  }));
  const match = {
    checkCurrentOdds: true,
    calendarAt: fresh,
    realOddsMarkets: ['home', 'away'],
    odds: { home: 2, away: 3 }
  };
  addQuoteMetadata(match, rows);
  assert.equal(selectionBookmakerCount(match, 'away'), 9);
  assert.equal(selectionFreshness(match, 'home', now).status, 'stale');
  assert.equal(currentQuote(match, 'home', now), false);
  assert.equal(currentQuote(match, 'away', now), true);
  assert.equal(quoteAvailable({ ...match, checkCurrentOdds: false }, 'away'), false);
  assert.equal(currentQuote({ ...match, calendarAt: old }, 'away', now), true);
  assert.equal(currentQuote({ ...match, oddsUpdatedByMarket: {} }, 'away', now), false);
  const filtered = currentOffersOnly(
    mergeCachedOffers([...rows, { ...rows[1], key: ' B1 ' }], [], ['home', 'away']),
    ['home', 'away'],
    now
  );
  assert.equal(filtered.length, 9);
  assert.equal(rows[0].home, 2);
});

test('BET-476 : 48 h glissantes, y compris au changement d’heure et après un créneau manqué', async () => {
  const { fixtureRow } = await import('../scripts/sync-supabase.mjs');
  const { ODDS_MAX_AGE } = await import('../src/model/markets.js');
  assert.equal(ODDS_MAX_AGE, 172800000);
  for (const stamp of ['2026-03-28T02:59:43Z', '2026-10-24T02:59:43Z', '2026-12-28T02:59:43Z']) {
    const start = Date.parse(stamp);
    const match = {
      checkCurrentOdds: true,
      realOddsMarkets: ['home', 'score1_0'],
      odds: { home: 2, score1_0: 7 },
      oddsBookmakerCounts: { home: 10, score1_0: 10 },
      oddsUpdatedByMarket: { home: stamp, score1_0: stamp },
      marketValidUntil: { score1_0: new Date(start + ODDS_MAX_AGE).toISOString() }
    };
    for (const delta of [-1, 0, 4 * 3600000, 172799999, 172800000, 172800001]) {
      const at = start + delta;
      const valid = delta >= 0 && delta < 172800000;
      for (const key of match.realOddsMarkets) {
        assert.equal(quoteAvailable(match, key, at), valid);
        assert.equal(
          selectionFreshness(match, key, at).status,
          delta < 0 ? 'unknown' : valid ? 'fresh' : 'stale'
        );
      }
      assert.equal(
        currentOffersOnly([{ home: 2, homeUpdatedAt: stamp }], ['home'], at).length,
        Number(valid)
      );
      assert.equal(Object.keys(fixtureRow(match, new Date(at)).odds).length, valid ? 2 : 0);
    }
  }
});
