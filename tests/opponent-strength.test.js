import test from 'node:test';
import assert from 'node:assert/strict';
import { opponentAdjustedGoals } from '../src/model/opponent-strength.js';

const league = 'Ligue 2';
const asOf = Date.UTC(2026, 11, 1) / 1000;
const day = 86400;
const match = { homeId: 'A', awayId: 'B', league };
const history = Array.from({ length: 10 }, (_, index) => {
  const kickoff = asOf - (30 - index) * day;
  return [
    { homeId: 'A', awayId: 'C', goals: [2, 0] },
    { homeId: 'B', awayId: 'D', goals: [2, 0] },
    { homeId: 'E', awayId: 'C', goals: [0, 0] },
    { homeId: 'E', awayId: 'D', goals: [4, 0] }
  ].map(({ homeId, awayId, goals: [homeScore, awayScore] }) => ({
    match: { homeId, awayId, league },
    kickoff,
    resultSeenAt: kickoff + 7200,
    homeScore,
    awayScore
  }));
}).flat();

test('une attaque est évaluée en fonction des défenses qu’elle a affrontées', () => {
  const [home, away] = opponentAdjustedGoals({ ...match, neutralSite: true }, history, asOf);
  assert.ok(home > away, 'A et B ont marqué autant, mais C a mieux défendu que D');
  assert.equal(opponentAdjustedGoals(match, history.slice(0, 4), asOf), null);
});

test('les résultats indisponibles à la date du pronostic sont ignorés', () => {
  const late = { ...history[0], homeScore: 15, resultSeenAt: asOf };
  assert.deepEqual(
    opponentAdjustedGoals(match, [...history, late], asOf),
    opponentAdjustedGoals(match, history, asOf)
  );
});
