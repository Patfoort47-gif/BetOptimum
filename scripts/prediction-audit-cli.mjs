import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { basename, dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  appendPredictionEvent,
  confirmPredictions,
  predictionChronology,
  readPredictionJournal,
  replayPrediction,
  writePredictionJournal
} from './prediction-audit.mjs';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const [command, ...args] = process.argv.slice(2);
if (command === 'confirm-pages') {
  const [site, runId, runAttempt, revision, artifactId] = args;
  const at = new Date().toISOString();
  if (!site || !runId || !runAttempt || !revision || !artifactId)
    throw new Error('Reçu Pages incomplet');
  const publicFile = await readFile(`${site}/data/fixtures.json`);
  const fixtureHash = createHash('sha256').update(publicFile).digest('hex');
  const { matches } = JSON.parse(publicFile);
  await confirmPredictions(matches, { at, runId, runAttempt, revision, artifactId, fixtureHash });
} else if (command === 'correct') {
  const [id, reason, correction] = args;
  if (!id || !reason?.trim() || !correction?.trim())
    throw new Error('Identifiant, motif et rectification requis');
  const journal = await readPredictionJournal(id);
  if (
    !journal ||
    (!journal.snapshot.legacy && !journal.events.some((event) => event.type === 'publication'))
  )
    throw new Error('Aucune publication confirmée pour cette rencontre');
  appendPredictionEvent(journal, 'correction', new Date().toISOString(), { reason, correction });
  await writePredictionJournal(journal);
} else if (command === 'replay') {
  const [file] = args;
  if (!file?.endsWith('.json')) throw new Error('Chemin du journal JSON requis');
  const journal = await readPredictionJournal(basename(file, '.json'), dirname(file));
  if (!journal) throw new Error('Journal introuvable');
  if (journal.snapshot.legacy) throw new Error('Entrées de calcul historiques incomplètes');
  const { pick, parameters, probabilities, revision } = journal.snapshot;
  if (!isDeepStrictEqual(replayPrediction(journal.snapshot), { pick, parameters, probabilities }))
    throw new Error(`Résultat différent de l’instantané. Utiliser la révision ${revision}`);
  console.log(JSON.stringify({ revision, matchId: journal.snapshot.matchId, reproduced: true }));
} else if (command === 'report') {
  const archive = await readJson('data/predictions-history.json');
  const { matches } = await readJson('data/fixtures.json');
  const byId = new Map();
  for (const match of matches) {
    if (match.suggestedPick) byId.set(match.id, { kickoff: match.kickoff, ...match.suggestedPick });
  }
  const archiveIds = new Set(archive.map(({ id }) => id));
  for (const item of archive) byId.set(item.id, item);
  for (const file of await readdir('prediction-audit')) {
    if (file.endsWith('.json') && !byId.has(file.slice(0, -5))) byId.set(file.slice(0, -5), null);
  }
  const report = [];
  for (const [id, item] of byId) {
    const journal = await readPredictionJournal(id);
    report.push({
      id,
      inArchive: archiveIds.has(id),
      capturedAt:
        journal?.snapshot.createdAt ??
        journal?.snapshot.pick.capturedAt ??
        item?.capturedAt ??
        null,
      kickoff: journal?.snapshot.kickoff ?? item?.kickoff ?? null,
      snapshotHash: journal?.snapshotHash ?? null,
      ...predictionChronology(item, journal)
    });
  }
  console.log(JSON.stringify(report, null, 2));
} else {
  throw new Error('Commande attendue : report, replay, correct ou confirm-pages');
}
