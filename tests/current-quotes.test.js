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
  assert.equal(currentQuote({ ...match, calendarAt: old }, 'away', now), false);
  assert.equal(currentQuote({ ...match, oddsUpdatedByMarket: {} }, 'away', now), false);
  const filtered = currentOffersOnly(
    mergeCachedOffers([...rows, { ...rows[1], key: ' B1 ' }], [], ['home', 'away']),
    ['home', 'away'],
    now
  );
  assert.equal(filtered.length, 9);
  assert.equal(rows[0].home, 2);
});
