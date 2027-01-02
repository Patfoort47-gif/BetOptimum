import test from 'node:test';
import assert from 'node:assert/strict';
import { observedStats } from '../src/matches/analysis-view.js';
import { matchGoalStats } from '../src/matches/xg-view.js';

test('La forme conserve les cinq derniers résultats dans leur ordre chronologique', () => {
  const view = observedStats({ homeStats: { form: 'DNVNVD' } });
  assert.deepEqual(
    [...view.matchAll(/>([VND])<\/span>/g)].map((hit) => hit[1]),
    [...'VNVND']
  );
  assert.doesNotMatch(view, /du plus ancien/);
  assert.match(view, /form-V" role="img" aria-label="Victoire"/);
});

test('Les xG distinguent une valeur nulle et une équipe sans données', () => {
  const match = { home: 'A', homeId: 1, away: 'B', awayId: 2 };
  const games = [{ id: 'm', completed: true, homeId: 1, awayId: 3, kickoff: '2025-01-01' }];
  const feed = { m: { home: 0, away: 1.24, source: 'PitchAPI' } };
  const view = matchGoalStats(match, feed, {}, Infinity, games);
  assert.match(view, /0,00 créés · 1,24 concédés/);
  assert.match(view, /B<\/dt><dd>Indisponible/);
  assert.equal(matchGoalStats(match, null, {}, Infinity, games), '');
});
