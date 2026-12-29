import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyseMatch,
  settleTicket,
  settleSystemBet,
  selectionResult
} from '../src/model/model.js';
import { forecastMatch } from '../src/model/prediction-model.js';
import { quoteAvailable } from '../src/model/quote-policy.js';
import { trackClosingOdds } from '../src/history/closing-odds.js';
import {
  placeGuestTicket,
  guestWalletFrom,
  settleGuestWallet
} from '../src/ticket/guest-wallet.js';
const now = Date.parse('2026-03-29T01:00Z'),
  iso = (ms) => new Date(ms).toISOString();
const match = {
  id: 'espn-1',
  kickoff: iso(now + 3 * 86400000),
  homeGoals: 1.4,
  awayGoals: 1.1,
  odds: { home: 1.41 },
  realOddsMarkets: ['home'],
  checkCurrentOdds: true,
  oddsUpdatedByMarket: { home: iso(now) },
  oddsBookmakerCounts: { home: 10 },
  suggestedPick: { key: 'home' }
};
const item = { matchId: match.id, key: 'home', odd: 1.41 };
const final = { id: match.id, completed: true, phase: 'final', homeScore: 1, awayScore: 0 };
test('BET-481 : grille indépendante, sommes et score exact aux limites', () => {
  for (const lambda of [0.01, 1.4, 10]) {
    const { probs: p } = forecastMatch(
      {
        ...match,
        homeGoals: lambda,
        odds: {
          homeDraw: 1.2,
          under: 2,
          bttsNo: 2,
          score1_0: 5,
          ehHomeM1: 2,
          ehDrawM1: 3,
          ehAwayM1: 2
        }
      },
      { includeExtended: true }
    );
    const close = (x, y) => assert.ok(Math.abs(x - y) < 1e-11);
    close(p.home + p.draw + p.away, 1);
    close(p.homeDraw, 1 - p.away);
    close(p.over + p.under, 1);
    close(p.btts + p.bttsNo, 1);
    close(p.btts, (1 - Math.exp(-lambda)) * (1 - Math.exp(-1.1)));
    close(p.ehHomeM1 + p.ehDrawM1 + p.ehAwayM1, 1);
    close(p.score1_0, lambda * Math.exp(-lambda - 1.1));
  }
});
test('BET-481 : même horloge pour mise, clôture, expiration et passage à l’heure d’été', () => {
  const place = (t) =>
    placeGuestTicket(guestWalletFrom(null), { items: [item], stake: '1.50' }, [match], { now: t });
  const end = now + 48 * 3600000;
  assert.ok(trackClosingOdds(match, null, end - 1));
  assert.equal(trackClosingOdds(match, null, end), null);
  assert.throws(() => place(end));
  assert.throws(() => place(now - 1));
  const wallet = place(end - 1);
  const paid = settleGuestWallet(wallet, [final], end);
  assert.equal(paid.wallet.bankroll, 1000.62);
  assert.equal(settleGuestWallet(paid.wallet, [final]).settled, 0);
});
test('BET-481 : offre partielle et doublon ne créent pas un dixième opérateur', () => {
  const offers = Array.from({ length: 9 }, (_, i) => ({ key: String(i), home: 2 }));
  assert.equal(
    quoteAvailable(
      { ...match, bookmakerOffers: [null, ...offers, { key: ' 0 ', home: 2 }] },
      'home',
      now
    ),
    false
  );
});
test('BET-481 : score exact expiré malgré le cache', (t) => {
  t.mock.method(Date, 'now', () => now);
  const m = {
    ...match,
    checkCurrentOdds: false,
    odds: { score1_0: 5 },
    realOddsMarkets: ['score1_0'],
    marketValidUntil: { score1_0: iso(now + 1) },
    oddsBookmakerCounts: { score1_0: 10 }
  };
  const available = () => analyseMatch(m).markets.find((x) => x.key === 'score1_0').available;
  assert.ok(available());
  Date.now.mock.mockImplementation(() => now + 1);
  assert.equal(available(), false);
});
test('BET-481 : lignes annulées et demi-centime, mêmes retours locaux et serveur', () => {
  const bet = {
    betType: 'multiple',
    items: [item, { ...item, matchId: 'other', odd: 3 }],
    systemLines: [{ stake: 1.5, indexes: [0, 1], odds: 4.23 }]
  };
  const results = [final, { id: 'other', voided: true }];
  assert.deepEqual(settleSystemBet(bet, results), {
    status: 'won',
    returnAmount: 2.12,
    wonLines: 1
  });
  assert.deepEqual(settleTicket(bet, results), { status: 'won', payout: 2.12 });
  assert.equal(settleSystemBet(bet, [{ id: match.id, voided: true }, results[1]]).status, 'void');
});
test('BET-481 : aucun règlement sur état non définitif ou score incomplet', () => {
  for (const phase of ['postponed', 'interrupted', 'abandoned', 'provisional'])
    assert.equal(selectionResult(item, [{ ...final, phase }]).status, 'pending');
  assert.equal(selectionResult(item, [{ ...final, homeScore: null }]).status, 'pending');
});
