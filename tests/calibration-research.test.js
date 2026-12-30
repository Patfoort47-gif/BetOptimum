import test from 'node:test';
import assert from 'node:assert/strict';
import { isotonic, study } from '../scripts/research/calibration.mjs';
test('BET-484 : égalités et inversions sont regroupées', () => {
  const f = isotonic([
    { p: 0.1, y: 1 },
    { p: 0.1, y: 0 },
    { p: 0.2, y: 0 },
    { p: 0.8, y: 1 }
  ]);
  assert.equal(f(0.1), 1 / 3);
  assert.equal(f(0.2), 1 / 3);
  assert.equal(f(0.9), 1);
});
test('BET-484 : résultat tardif exclu, test sans effet sur la validation', () => {
  const row = (id, d, y, result = d) => ({
    id,
    date: d,
    key: 'home',
    probability: 0.7,
    capturedAt: d + 'T10:00Z',
    kickoff: d + 'T11:00Z',
    resultRevision: result + 'T14:00Z',
    settlementHistory: [{ at: result + 'T14:00Z' }],
    score: y ? '2 : 1' : '0 : 1',
    status: y ? 'won' : 'lost'
  });
  const rows = [
    row('a', '2026-12-09', 1),
    row('b', '2026-12-10', 0),
    row('c', '2026-12-10', 1, '2026-12-11'),
    row('d', '2026-12-12', 0)
  ];
  const run = (y) => study([...rows, row('e', '2026-12-20', y)]);
  assert.equal(run(0).train.n, 2);
  assert.deepEqual(run(1).validationScores, run(0).validationScores);
});
