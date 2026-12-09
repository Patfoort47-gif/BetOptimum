import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMatchResult,
  mergeResults,
  officialResult,
  reconcilePredictions
} from '../scripts/historical-settlement.mjs';
import { buildResults } from '../scripts/sync-supabase.mjs';
import { selectionResult } from '../src/model/model.js';
import { predictionReport } from '../src/history/prediction-report.js';

const date = '2026-11-28';
const league = 'Ligue 1';
const match = {
  id: 'espn-42',
  date,
  league,
  home: 'A',
  away: 'B',
  suggestedPick: { key: 'home', label: 'A gagne', odd: 2, probability: 0.6, real: true }
};
const timestamp = (day) => `2026-12-${String(day).padStart(2, '0')}T12:00:00.000Z`;
const event = (name, state, homeScore, awayScore, id = '42') => ({
  id,
  date: `${date}T15:00:00Z`,
  status: { type: { name, state, completed: state === 'post' } },
  competitions: [
    {
      competitors: [
        { homeAway: 'home', team: { id: '10', displayName: 'A' }, score: homeScore },
        { homeAway: 'away', team: { id: '20', displayName: 'B' }, score: awayScore }
      ]
    }
  ]
});

test('direct, report, résultat définitif et correction tardive sont historisés sans doublon', () => {
  let results = [];
  let archive = [];
  const apply = (data, day, matches = []) => {
    results = mergeResults(results, [officialResult(data, league)], timestamp(day));
    archive = reconcilePredictions(archive, matches, results, timestamp(day));
    return archive[0];
  };

  assert.equal(
    apply(event('STATUS_IN_PROGRESS', 'in', '1', '0'), 1, [match]).status,
    'provisional'
  );
  assert.equal(apply(event('STATUS_POSTPONED', 'post'), 2).status, 'postponed');
  const staleFixture = { id: match.id, kickoff: `${date}T15:00:00Z`, completed: false };
  assert.equal(buildResults(results, [staleFixture], Date.parse(timestamp(20)))[0].voided, false);

  assert.equal(apply(event('STATUS_FULL_TIME', 'post', '2', '1'), 10).status, 'won');
  assert.equal(apply(event('STATUS_FULL_TIME', 'post', '1', '2'), 20).status, 'lost');
  const corrected = structuredClone(archive);
  const correctedResults = structuredClone(results);
  apply(event('STATUS_FULL_TIME', 'post', '1', '2'), 21, [match]);
  assert.deepEqual(archive, corrected);
  assert.deepEqual(results, correctedResults);
  assert.equal(archive[0].odd, match.suggestedPick.odd);
  assert.equal(archive[0].probability, match.suggestedPick.probability);
  assert.deepEqual(archive[0].settlementHistory.at(-1), {
    at: timestamp(20),
    providerRevision: timestamp(20),
    before: { status: 'won', score: '2 : 1' },
    after: { status: 'lost', score: '1 : 2' }
  });
  const report = predictionReport(archive, {}, Date.parse(timestamp(21)));
  assert.equal(report.items.length, 1);
  assert.equal(report.stake, 15);
  assert.equal(report.profit, -15);
});

test('annulation sans score, remboursement du nul et ROI hors mises restituées', () => {
  const cancelled = officialResult(event('STATUS_CANCELED', 'post'), league);
  const draw = officialResult(event('STATUS_FULL_TIME', 'post', '1', '1', '43'), league);
  const prior = [{ ...match, completed: true, homeScore: 2, awayScore: 0 }];
  const results = mergeResults(prior, [cancelled, draw], timestamp(1));
  assert.equal(results[0].resultHistory[0].before.homeScore, 2);
  const updatedMatch = { ...prior[0] };
  applyMatchResult(updatedMatch, results[0]);
  assert.equal(updatedMatch.completed, false);
  assert.equal(updatedMatch.homeScore, null);

  const drawPick = {
    ...match,
    id: draw.id,
    suggestedPick: { ...match.suggestedPick, key: 'homeDnb' }
  };
  const existingWin = {
    id: 'espn-44',
    date,
    league,
    status: 'won',
    oddsSource: 'bookmaker',
    odd: 2,
    probability: 0.6
  };
  const archive = reconcilePredictions([existingWin], [match, drawPick], results, timestamp(1));
  const report = predictionReport(archive, {}, Date.parse(timestamp(1)));
  assert.equal(report.items.length, 1);
  assert.equal(report.cancelled, 1);
  assert.equal(report.voided, 1);
  assert.equal(report.stake, 15);
  assert.equal(report.returned, 30);
  assert.equal(report.roi, 100);
  assert.deepEqual(
    report.journal
      .slice(1)
      .map(({ status, stake, returnAmount, profit }) => [status, stake, returnAmount, profit]),
    [
      ['cancelled', 15, 15, 0],
      ['refunded', 15, 15, 0]
    ]
  );
  assert.equal(
    predictionReport(archive, { result: 'cancelled' }, Date.parse(timestamp(1))).journal.length,
    1
  );
});

test('le rapprochement privilégie l’identifiant et exige un contexte unique s’il manque', () => {
  const exact = { ...match, completed: true, homeScore: 2, awayScore: 1 };
  const homonym = { ...exact, id: 'espn-99', homeScore: 0 };
  const pick = { home: match.home, away: match.away, key: 'home' };
  const scoped = { ...pick, date, league };
  assert.equal(selectionResult({ ...pick, matchId: exact.id }, [homonym, exact]).status, 'won');
  assert.equal(selectionResult({ ...scoped, matchId: 'espn-100' }, [exact]).status, 'pending');
  assert.equal(selectionResult(pick, [exact]).status, 'pending');
  assert.equal(selectionResult(scoped, [homonym, exact]).status, 'pending');
  assert.equal(selectionResult(scoped, [{ ...homonym, date: '2026-11-27' }, exact]).status, 'won');
  assert.equal(officialResult(event('STATUS_FULL_TIME', 'post', '1', '0', null), league), null);
  assert.equal(
    officialResult(event('STATUS_FULL_TIME', 'post', '', '0'), league).phase,
    'provisional'
  );
  assert.equal(
    officialResult(event('STATUS_FORFEIT', 'post', '3', '0'), league).phase,
    'provisional'
  );
});

test('une reprise conserve les anciens résultats hors fenêtre et reprend un archivage interrompu', () => {
  const old = { id: 'espn-77', date: '2026-10-01', completed: true, homeScore: 2, awayScore: 0 };
  const result = officialResult(event('STATUS_FULL_TIME', 'post', '0', '1'), league);
  const legacy = {
    id: match.id,
    date,
    league,
    key: 'home',
    odd: 2.8,
    status: 'won',
    score: '1 : 0'
  };
  const results = mergeResults([old], [result], timestamp(1));
  const recovered = reconcilePredictions(
    [legacy],
    [],
    mergeResults(results, [], timestamp(2)),
    timestamp(2)
  );
  assert.equal(results[1], old);
  assert.equal(recovered[0].status, 'lost');
  assert.equal(recovered[0].odd, 2.8);
  assert.equal(recovered[0].settlementHistory[0].at, timestamp(2));
  assert.equal(recovered[0].settlementHistory[0].providerRevision, timestamp(1));
});
