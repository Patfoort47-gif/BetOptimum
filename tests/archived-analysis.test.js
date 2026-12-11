import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analysisHash,
  archiveRoute,
  archiveScopeHash,
  renderArchivedAnalysis
} from '../src/history/archived-analysis.js';
import { reconcilePredictions } from '../scripts/historical-settlement.mjs';

const kickoff = '2026-12-11T20:00:00Z';
const capturedAt = '2026-12-11T10:00:00Z';
const probabilities = { home: 0.6, draw: 0.15, away: 0.25 };
const publication = new Map([['espn-42', probabilities]]);
const match = {
  id: 'espn-42',
  date: '2026-12-11',
  kickoff,
  league: 'Ligue 1',
  home: 'Équipe A',
  away: 'Équipe B',
  suggestedPick: {
    key: 'home',
    label: 'Victoire domicile',
    probability: 0.6,
    odd: 1.8,
    capturedAt,
    modelVersion: 'poisson-confidence-v4'
  }
};

test('le lien conserve la première prévision publiée et reçoit le score même hors calendrier', () => {
  const before = reconcilePredictions([], [match], [], capturedAt, publication);
  assert.deepEqual(reconcilePredictions([], [match], [], capturedAt), []);
  assert.equal(before[0].status, 'pending');
  const prematch = renderArchivedAnalysis(archiveRoute(analysisHash(match.id)), before, 'ready');
  assert.match(prematch, /Domicile 60,0 % · Nul 15,0 % · Extérieur 25,0 %/);
  assert.match(prematch, /En attente du règlement/);
  const updatedMatch = {
    ...match,
    suggestedPick: {
      ...match.suggestedPick,
      key: 'away',
      probability: 0.8,
      matchProbabilities: { home: 0.1, draw: 0.1, away: 0.8 }
    }
  };
  assert.deepEqual(
    reconcilePredictions(before, [updatedMatch], [], capturedAt, publication),
    before
  );
  const result = {
    id: match.id,
    observedAt: kickoff,
    phase: 'final',
    completed: true,
    homeScore: 2,
    awayScore: 1
  };
  const after = reconcilePredictions(before, [], [result], kickoff);
  assert.equal(after[0].status, 'won');
  assert.equal(after[0].score, '2 : 1');
  assert.deepEqual(after[0].matchProbabilities, probabilities);
  assert.equal(after[0].probability, before[0].probability);
  assert.match(
    renderArchivedAnalysis(archiveRoute(analysisHash(match.id)), after, 'ready'),
    /Pronostic gagné · Score 2 : 1/
  );
  assert.deepEqual(
    reconcilePredictions(after, [updatedMatch], [result], kickoff, publication),
    after
  );
});

test('la navigation par équipe ou compétition réutilise le lien du pronostic public', () => {
  const rows = reconcilePredictions([], [match], [], capturedAt, publication);
  for (const [kind, name] of [
    ['competition', 'Ligue 1'],
    ['equipe', 'Équipe A']
  ]) {
    const route = archiveRoute(archiveScopeHash(kind, name));
    assert.deepEqual(route, { kind, value: name });
    assert.match(renderArchivedAnalysis(route, rows, 'ready'), /href="#analyse-espn-42"/);
  }
  assert.equal(archiveRoute('#analyses-equipe=%'), null);
  const missing = renderArchivedAnalysis(archiveRoute('#analyse-espn-99'), rows, 'ready');
  assert.doesNotMatch(missing, /data-share-analysis/);
  const legacy = renderArchivedAnalysis(
    archiveRoute('#analyse-espn-42'),
    [
      {
        ...rows[0],
        probability: null,
        matchProbabilities: null,
        modelVersion: null,
        match: '<script> – Équipe B'
      }
    ],
    'ready'
  );
  assert.match(legacy, /Non consignée/);
  assert.doesNotMatch(legacy, /Probabilités du match/);
  assert.match(legacy, /Version du modèle non consignée/);
  assert.doesNotMatch(legacy, /<script>/);
});
