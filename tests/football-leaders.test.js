import test from 'node:test';
import assert from 'node:assert/strict';
import { rankedLeaders } from '../src/matches/details.js';

test('Buteurs et passeurs distincts, ex æquo et statistiques absentes', () => {
  const player = (displayName, value) => ({ athlete: { displayName }, value });
  const data = {
    stats: [
      {
        name: 'goalsLeaders',
        leaders: [player('A', 2), player('B', 4), player('C', 4), player('D', 0)]
      },
      {
        name: 'assistsLeaders',
        leaders: [{ ...player('A', 0), displayValue: 'Matches: 12, Assists: 5' }]
      }
    ]
  };
  const rows = (mode) =>
    rankedLeaders(data, mode).map((row) => [row.athlete.displayName, row.competitionRank]);
  assert.deepEqual(rows('scorers'), [
    ['B', 1],
    ['C', 1],
    ['A', 3]
  ]);
  assert.deepEqual(rows('assists'), [['A', 1]]);
  assert.deepEqual(rankedLeaders({}, 'scorers'), []);
  assert.equal(data.stats[0].leaders[0].athlete.displayName, 'A');
});
