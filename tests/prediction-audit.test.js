import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  appendPredictionEvent,
  capturePrediction,
  confirmPredictions,
  eligibleForPublication,
  espnSchedule,
  predictionChronology,
  readPredictionJournal,
  recordMatchPrediction,
  replayPrediction,
  retainLegacyPrediction,
  verifyPublishedPick,
  writePredictionJournal
} from '../scripts/prediction-audit.mjs';

// Entrées réelles extraites du commit indiqué dans la fixture. Les observations de collecte
// simulées ci-dessous servent uniquement à exercer le journal dans un répertoire temporaire.
const reference = JSON.parse(
  await readFile(new URL('./fixtures/prediction-audit.json', import.meta.url))
);
const original = reference.match.suggestedPick;
const now = Date.parse(original.capturedAt);
const end = Date.parse(reference.match.kickoff);
const iso = (ms) => new Date(ms).toISOString();
const scheduleAt = (date, observedAt, name = 'STATUS_SCHEDULED') =>
  espnSchedule({ date, status: { type: { name, state: 'pre' } } }, observedAt);
const schedule = scheduleAt(reference.match.kickoff, now - 60_000);

function inputs() {
  const match = structuredClone(reference.match);
  delete match.suggestedPick;
  const history = Object.fromEntries(
    ['home', 'away'].map((side) => [
      side,
      match[side + 'Stats'].recent.map((game) => ({
        id: [game.date, game.home, game.away].join('/'),
        utcDate: game.date,
        homeTeam: { name: game.home },
        awayTeam: { name: game.away },
        score: { fullTime: { home: game.homeScore, away: game.awayScore } },
        availableAt: schedule.observedAt
      }))
    ])
  );
  return { match, options: { schedule, now, history, revision: reference.revision } };
}

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'pronosafe-prediction-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { match, options } = inputs();
  options.dir = dir;
  const journal = await recordMatchPrediction(match, null, options);
  assert.ok(journal);
  return { match, options, dir, journal };
}

test('capture avant match puis confirmation Pages, distincte et unique', async (t) => {
  const { match, dir, journal } = await setup(t);
  assert.equal(journal.snapshot.createdAt, iso(now));
  assert.equal(journal.snapshot.kickoff, iso(end));
  assert.equal(journal.snapshot.matchId, match.id);
  assert.equal(journal.snapshot.modelVersion, original.modelVersion);
  assert.equal(predictionChronology(null, journal).status, 'publication-unconfirmed');
  assert.equal(eligibleForPublication(journal, end - 1), true);
  assert.equal(eligibleForPublication(journal, end), false);
  const first = { at: iso(now + 1000), artifactId: 'run-test' };
  await confirmPredictions([match], first, dir);
  await confirmPredictions([match], { at: iso(end + 1) }, dir);
  const stored = await readPredictionJournal(match.id, dir);
  assert.equal(stored.events.length, 1);
  assert.equal(eligibleForPublication(stored, end), true);
  assert.deepEqual(stored.events[0].payload, first);
  assert.deepEqual(predictionChronology(null, stored), {
    status: 'published-before-known-kickoffs',
    firstPublishedAt: first.at
  });
});

test('la modification est refusée après publication et la correction conserve l’original', async (t) => {
  const { match, dir, journal } = await setup(t);
  await confirmPredictions([match], { at: iso(now + 1000) }, dir);
  const stored = await readPredictionJournal(match.id, dir);
  const edited = structuredClone(stored);
  edited.snapshot.pick.probability /= 2;
  await assert.rejects(writePredictionJournal(edited, dir), /Instantané altéré/);
  assert.throws(
    () => verifyPublishedPick({ ...match, suggestedPick: edited.snapshot.pick }, stored),
    /Sélection publiée incohérente/
  );
  appendPredictionEvent(stored, 'correction', iso(now + 2000), { reason: 'rectification' });
  await writePredictionJournal(stored, dir);
  assert.deepEqual(stored.snapshot, journal.snapshot);
  assert.equal(stored.events[1].previous, stored.events[0].hash);
  const file = join(dir, match.id + '.json');
  const tampered = JSON.parse(await readFile(file, 'utf8'));
  tampered.events[1].payload.reason = 'réécriture';
  await writeFile(file, JSON.stringify(tampered));
  await assert.rejects(readPredictionJournal(match.id, dir), /Journal altéré/);
});

test('une donnée historique ou une cote disponible après capture bloque la sélection', () => {
  const { match, options } = inputs();
  const { history, revision } = options;
  history.home[0].availableAt = iso(now + 1);
  assert.equal(capturePrediction(match, schedule, history, now, revision), null);
  history.home[0].availableAt = schedule.observedAt;
  const offer = match.bookmakerOffers.find((o) => o.under45 > 1);
  offer.under45UpdatedAt = iso(now + 1);
  assert.equal(capturePrediction(match, schedule, history, now, revision), null);
});

test('un horaire avancé est historisé et peut invalider la preuve initiale', async (t) => {
  const { match, dir, options, journal } = await setup(t);
  const confirmed = now + 30 * 60_000;
  await confirmPredictions([match], { at: iso(confirmed) }, dir);
  const kickoff = iso(confirmed - 1);
  const changedMatch = { ...match, kickoff };
  const changed = await recordMatchPrediction(changedMatch, match, {
    ...options,
    schedule: scheduleAt(kickoff, confirmed + 1),
    now: confirmed + 1
  });
  assert.equal(changed.events.at(-1).payload.kickoff, kickoff);
  assert.equal(changed.snapshot.kickoff, journal.snapshot.kickoff);
  assert.equal(predictionChronology(null, changed).status, 'prematch-publication-unproven');
});

test('un report puis une reprogrammation ne déplacent pas l’échéance originale', async (t) => {
  const { match, dir, options } = await setup(t);
  const postpone = scheduleAt(match.kickoff, now + 1000, 'STATUS_POSTPONED');
  assert.equal(
    capturePrediction(match, postpone, options.history, now + 1000, options.revision),
    null
  );
  await recordMatchPrediction({ id: match.id }, match, {
    dir,
    schedule: postpone,
    now: now + 1000
  });
  const kickoff = iso(end + 864e5);
  const moved = { ...match, kickoff };
  await recordMatchPrediction(moved, match, {
    dir,
    schedule: scheduleAt(kickoff, end + 1),
    now: end + 1
  });
  await confirmPredictions([moved], { at: iso(end + 2) }, dir);
  const journal = await readPredictionJournal(match.id, dir);
  assert.deepEqual(
    journal.events.slice(0, 2).map((e) => e.payload.status),
    ['postponed', 'scheduled']
  );
  assert.equal(predictionChronology(null, journal).status, 'prematch-publication-unproven');
});

test('une forme insuffisante ne crée ni sélection ni journal', async (t) => {
  const { options } = await setup(t);
  const { match } = inputs();
  await rm(options.dir, { recursive: true, force: true });
  options.history.away.pop();
  assert.equal(await recordMatchPrediction(match, null, options), null);
  assert.equal(match.suggestedPick, null);
  assert.equal(await readPredictionJournal(match.id, options.dir), null);
});

test('une nouvelle exécution conserve le contenu malgré de nouvelles cotes et données', async (t) => {
  const { match, options, dir, journal } = await setup(t);
  const file = join(dir, match.id + '.json');
  const before = await readFile(file, 'utf8');
  const updated = { ...match, homeGoals: match.homeGoals + 0.1, bookmakerOffers: [] };
  const result = await recordMatchPrediction(updated, match, { ...options, now: now + 1 });
  assert.deepEqual(result, journal);
  assert.equal(updated.predictionHash, match.predictionHash);
  assert.deepEqual(updated.suggestedPick, match.suggestedPick);
  assert.equal(await readFile(file, 'utf8'), before);
});

test('une ancienne sélection est rejouable à l’heure de capture même après expiration des cotes', async (t) => {
  const { journal } = await setup(t);
  const { snapshot } = journal;
  const expiredAt = Date.parse(snapshot.inputs.marketValidUntil[original.key]);
  assert.ok(expiredAt > Date.parse(snapshot.createdAt));
  const replayed = replayPrediction(snapshot);
  assert.deepEqual(replayed, {
    pick: snapshot.pick,
    probabilities: snapshot.probabilities,
    parameters: snapshot.parameters
  });
  const expired = replayPrediction({ ...snapshot, createdAt: iso(expiredAt) });
  assert.equal(expired.pick, null);
  assert.equal(replayed.pick.key, original.key);
  assert.equal(replayed.pick.odd, original.odd);
  assert.equal(replayed.pick.probability, original.probability);
  assert.equal(
    predictionChronology({ ...original, kickoff: snapshot.kickoff }).status,
    'legacy-recorded-before-kickoff'
  );
  assert.equal(predictionChronology({ kickoff: snapshot.kickoff }).status, 'legacy-unproven');
});

test('une sélection héritée réapparaît sans nouvelle capture ni datation de publication', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pronosafe-prediction-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { match, options } = inputs();
  await retainLegacyPrediction({ ...match, suggestedPick: original }, now + 1000, dir);
  const old = await readPredictionJournal(match.id, dir);
  const restored = await recordMatchPrediction(match, null, { ...options, now: now + 2000, dir });
  await confirmPredictions([match], { at: iso(now + 3000) }, dir);
  assert.deepEqual(restored, old);
  assert.equal(old.snapshot.createdAt, undefined);
  assert.equal(old.snapshot.registeredAt, iso(now + 1000));
  assert.deepEqual(match.suggestedPick, original);
  assert.equal((await readPredictionJournal(match.id, dir)).events.length, 0);
  assert.equal(predictionChronology(null, old).status, 'legacy-recorded-before-kickoff');
});
test('BET-485 : preuve de cote figée, publication et identité du marché', async (t) => {
  const { publishedEvidence } = await import('../scripts/prediction-audit.mjs');
  const { reconcilePredictions } = await import('../scripts/historical-settlement.mjs');
  const { match, journal, dir } = await setup(t);
  const proof = journal.snapshot.quoteEvidence;
  assert.equal(proof.key, match.suggestedPick.key);
  assert.ok(proof.bookmakerCount >= 10);
  assert.ok(Date.parse(proof.oldestAt) <= now);
  await confirmPredictions([match], { at: iso(now + 500), artifactId: 'run-test' }, dir);
  const data = publishedEvidence(await readPredictionJournal(match.id, dir));
  const record = () =>
    reconcilePredictions([], [match], [], iso(now + 1000), new Map([[match.id, data]]));
  assert.equal(record()[0].publication.firstPublishedAt, iso(now + 500));
  match.suggestedPick = { ...match.suggestedPick, key: 'wrong' };
  assert.throws(record, /incohérente/);
});
test('BET-485 : signaler toutes les anomalies, exclure les deux doublons', async () => {
  const { quality } = await import('../scripts/forecast-quality.mjs');
  const row = {
    id: 'a',
    key: 'invalid',
    probability: 2,
    quoteTracking: { key: 'away' },
    capturedAt: iso(end),
    kickoff: iso(end)
  };
  const report = await quality([row, { ...row, capturedAt: null }], async () => null);
  for (const k of [
    'duplicate',
    'marketOrScore',
    'trackingMismatch',
    'probability',
    'timing',
    'missingVector'
  ])
    assert.equal(report.counts[k], 2);
  assert.equal(report.counts.missingCapture, 1);
  assert.deepEqual(report.verified, []);
});
