import test from 'node:test';
import assert from 'node:assert/strict';
import { combinedEstimate } from '../src/ticket/ticket-math.js';
import { historyCard } from '../src/history/bet-history.js';
import { settleTicket, systemLines } from '../src/model/model.js';

const legs = [
  { matchId: 'espn-1', key: 'homeDnb', odd: 2, probability: 0.5, refundProbability: 0.25 },
  { matchId: 'espn-2', key: 'home', odd: 2.5, probability: 0.4, refundProbability: 0 }
];
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10);
const score = (id, homeScore, awayScore) => ({ id, completed: true, homeScore, awayScore });

test('combiné : probabilité que tout gagne et espérance avec remboursement sur nul', () => {
  const stake = 10,
    estimate = combinedEstimate(legs, stake),
    bothWin = settleTicket({ items: legs, stake }, [score('espn-1', 1, 0), score('espn-2', 1, 0)]),
    drawAndWin = settleTicket({ items: legs, stake }, [
      score('espn-1', 1, 1),
      score('espn-2', 1, 0)
    ]);
  assert.deepEqual(bothWin, { status: 'won', payout: 50 });
  assert.deepEqual(drawAndWin, { status: 'won', payout: 25 });
  near(estimate.allWin, 0.2);
  near(estimate.expectedNet, 0.2 * 50 + 0.1 * 25 - stake);
  near(combinedEstimate([{ ...legs[0], refundProbability: 0 }, legs[1]], stake).expectedNet, 0);
});

test('combiné : absence de modèle ou plusieurs sélections sur le même match', () => {
  assert.equal(combinedEstimate([], 10), null);
  assert.equal(combinedEstimate([legs[0], { ...legs[1], matchId: legs[0].matchId }], 10), null);
  assert.equal(combinedEstimate([{ ...legs[0], refundProbability: undefined }], 10), null);
  assert.equal(combinedEstimate([{ ...legs[0], refundProbability: 0.6 }], 10), null);
});

test('système : mise entièrement ou partiellement restituée selon les résultats', () => {
  const items = [...legs, { matchId: 'espn-3', key: 'home', odd: 3 }],
    bet = {
      betType: 'multiple',
      stake: 10,
      items,
      systemLines: systemLines(items, '2of3').map((line) => ({ ...line, stake: 10 / 3 }))
    },
    voids = items.map(({ matchId }) => ({ id: matchId, voided: true }));
  assert.deepEqual(settleTicket(bet, voids), { status: 'void', payout: 10 });
  const partial = [voids[0], voids[1], score('espn-3', 0, 1)];
  assert.deepEqual(settleTicket(bet, partial), { status: 'void', payout: 3.33 });
  assert.match(
    historyCard({ ...bet, status: 'void', returnAmount: 3.33 }, { results: partial }),
    /Remboursé en partie/
  );
  assert.match(
    historyCard(
      { items: [legs[0]], stake: 10, odds: 2, status: 'void' },
      { results: [score('espn-1', 1, 1)] }
    ),
    /Remboursement en cas de match nul/
  );
});
