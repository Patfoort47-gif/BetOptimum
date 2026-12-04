import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreSnapshots } from '../scripts/score-shadow-model.mjs';

const kickoff = Date.parse('2026-12-05T19:00:00Z') / 1000;
const history = {
  rows: [
    {
      match: { id: 'm' },
      kickoff,
      homeScore: 2,
      awayScore: 1,
      regulation: { extraTime: true, home: 1, away: 1 }
    }
  ]
};
const snapshot = (hoursBefore, markets, adjusted = true) => ({
  schema: 1,
  candidate: 'opponent-strength-50-v1',
  capturedAt: new Date((kickoff - hoursBefore * 3600) * 1000).toISOString(),
  matches: [{ id: 'm', adjusted, markets }]
});
const quote = (key, baseline, candidate) => ({ key, baseline, candidate });

test('le 1N2 utilise trois issues du même snapshot avant le coup d’envoi', () => {
  const full = snapshot(3, [
    quote('home', 0.3, 0.2),
    quote('draw', 0.4, 0.6),
    quote('away', 0.3, 0.2)
  ]);
  const partial = snapshot(2, [quote('draw', 0.5, 0.7)]);
  const tooLate = snapshot(0.5, [quote('draw', 0.99, 0.99)]);
  const report = scoreSnapshots(history, [partial, tooLate, full]);
  assert.equal(report.result1N2.count, 1);
  assert.equal(report.result1N2.adjusted, 1);
  assert.ok(Math.abs(report.result1N2.referenceBrier - 0.54) < 1e-10);
  assert.ok(Math.abs(report.result1N2.candidateBrier - 0.24) < 1e-10);
  assert.ok(
    report.result1N2.candidateCalibrationError < report.result1N2.referenceCalibrationError
  );
  const draw = report.markets.find(({ key }) => key === 'draw');
  assert.equal(draw.count, 1);
  assert.equal(draw.referenceBrier, 0.25);
});

test('un remboursement et une semaine vide donnent des métriques indisponibles', () => {
  const report = scoreSnapshots(history, [snapshot(2, [quote('homeDnb', 0.5, 0.6)])]);
  assert.equal(report.markets[0].refunded, 1);
  assert.equal(report.markets[0].referenceBrier, null);
  assert.equal(report.result1N2.candidateCalibrationError, null);
  assert.deepEqual(scoreSnapshots(history, []).markets, []);
});
