import test from 'node:test';
import assert from 'node:assert/strict';
import { collectLigue2Odds } from '../scripts/the-odds-api.mjs';
import { quoteAvailable } from '../src/model/quote-policy.js';
import { summarizeOffers } from '../src/model/odds-cache.js';

const now = Date.parse('2026-12-04T17:00:00Z');
const kickoff = '2026-12-04T19:00:00Z';
const match = { id: 'espn-42', league: 'Ligue 2', home: 'Annecy', away: 'Stade Laval', kickoff };
const event = {
  sport_key: 'soccer_france_ligue_two',
  commence_time: kickoff,
  home_team: 'Annecy FC',
  away_team: 'Laval'
};
const bookmaker = (key, last_update = '2026-12-04T16:50:00Z') => ({
  key,
  last_update,
  markets: [
    { key: 'h2h', outcomes: [{ name: 'Annecy FC', price: 2.4 }] },
    { key: 'totals', outcomes: [{ name: 'Over', point: 2.5, price: 1.8 }] }
  ]
});

test('la collecte Ligue 2 conserve les prix décimaux et compte seulement les bookmakers admissibles', async () => {
  const valid = Array.from({ length: 10 }, (_, index) => bookmaker('book-' + index));
  const result = await collectLigue2Odds([match], {
    apiKey: 'fixture-key',
    now,
    fetchOdds: async (url) => {
      assert.equal(url.host, 'api.the-odds-api.com');
      assert.equal(url.searchParams.get('markets'), 'h2h,totals');
      return Response.json([
        {
          ...event,
          bookmakers: [
            ...valid,
            valid[0],
            bookmaker('betfair_ex_eu'),
            bookmaker('old', '2026-12-04T14:00:00Z')
          ]
        }
      ]);
    }
  });
  assert.equal(result.requested, 1);
  const offers = result.offersByMatch.get(match.id);
  assert.equal(offers.length, 10);
  assert.equal(offers[0].home, 2.4);
  assert.equal(offers[0].overSource, 'The Odds API');
  const priced = {
    odds: summarizeOffers(offers).averages,
    realOddsMarkets: ['home', 'over'],
    bookmakerOffers: offers
  };
  assert.equal(quoteAvailable(priced, 'home'), true);
  assert.equal(quoteAvailable({ ...priced, bookmakerOffers: offers.slice(1) }, 'home'), false);
});

test('aucun appel sans clé et aucun prix si le rapprochement est ambigu', async () => {
  const disabled = await collectLigue2Odds([match], { apiKey: '', now, fetchOdds: assert.fail });
  assert.equal(disabled.requested, 0);
  const options = { apiKey: 'fixture-key', now };
  const duplicate = { ...event, bookmakers: [bookmaker('book')] };
  const ambiguous = await collectLigue2Odds([match], {
    ...options,
    fetchOdds: async () => Response.json([duplicate, duplicate])
  });
  assert.equal(ambiguous.offersByMatch.size, 0);
  const rejected = await collectLigue2Odds([match], {
    ...options,
    fetchOdds: async () => new Response(null, { status: 429 })
  });
  assert.deepEqual(rejected.failures, ['The Odds API : HTTP 429']);
});
