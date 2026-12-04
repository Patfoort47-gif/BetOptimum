import test from 'node:test';
import assert from 'node:assert/strict';
import { matchXg, prepareXgObservations } from '../scripts/publish-match-xg.mjs';

test('publie uniquement les xG complets du match terminé et identifié sans ambiguïté', () => {
  const kickoff = '2026-11-22T20:00:00Z';
  const match = {
    id: 'espn-123',
    league: 'Ligue 1',
    home: 'Internazionale',
    away: 'Équipe B',
    kickoff,
    completed: true
  };
  const fixture = {
    id: 456,
    league_id: 301,
    starting_at_timestamp: Date.parse(kickoff) / 1000,
    participants: [
      { name: 'Equipe B', meta: { location: 'away' } },
      { name: 'Inter Milan', meta: { location: 'home' } }
    ],
    xgfixture: [
      { location: 'away', type: { code: 'expected-goals' }, data: { value: 1.38 } },
      { location: 'home', type: { code: 'expected-goals' }, data: { value: 0 } },
      { location: 'home', type: { code: 'expected-goals-on-target' }, data: { value: 3 } }
    ]
  };
  assert.deepEqual(matchXg([match], [fixture]), {
    'espn-123': { home: 0, away: 1.38, source: 'Sportmonks' }
  });
  assert.deepEqual(matchXg([{ ...match, completed: false }], [fixture]), {});
  assert.deepEqual(matchXg([{ ...match, voided: true }], [fixture]), {});
  assert.deepEqual(matchXg([match], [{ ...fixture, league_id: 304 }]), {});
  assert.deepEqual(matchXg([match], [{ ...fixture, starting_at_timestamp: 1 }]), {});
  assert.deepEqual(matchXg([match], [{ ...fixture, xgfixture: fixture.xgfixture.slice(1) }]), {});
  assert.deepEqual(matchXg([match], [fixture, { ...fixture, id: 457 }]), {});
});

test('BET-441 : les observations sont datées et le cache ne devient pas une nouvelle collecte', () => {
  const match = {
    id: 'espn-1',
    league: 'Ligue 2',
    kickoff: '2026-12-03T19:00:00Z',
    completed: true
  };
  const time = '2026-12-04T06:00:00Z';
  const previous = {
    'espn-1': { home: 1, away: 0, source: 'Sportmonks', availableAt: '2026-12-03T23:00:00Z' }
  };
  const observed = { home: 1, away: 0, source: 'Sportmonks' };
  const result = prepareXgObservations([match], { 'espn-1': observed }, previous, time);
  assert.deepEqual(result.published, previous);
  assert.deepEqual(result.archive.xg, { 'espn-1': { ...observed, availableAt: time } });
  assert.equal(
    prepareXgObservations([match], {}, previous, time).archive.coverage['Ligue 2'].cached,
    1
  );
  assert.deepEqual(prepareXgObservations([match], {}, previous, time).archive.xg, {});
  const extraTime = { ...match, regulation: { extraTime: true } };
  const extraResult = prepareXgObservations([extraTime], { 'espn-1': observed }, {}, time);
  assert.equal(extraResult.published['espn-1'].home, 1);
  assert.deepEqual(extraResult.archive.xg, {});
  assert.deepEqual(
    prepareXgObservations([{ ...match, completed: false }], { 'espn-1': observed }, {}, time)
      .published,
    {}
  );
});
