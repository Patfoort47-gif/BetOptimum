import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { forecastMatch } from '../src/model/prediction-model.js';
import { teamForm } from '../src/matches/team-form.js';
import { selectionBookmakerCount } from '../src/model/quote-policy.js';
import { selectionSnapshot } from '../src/model/selection-snapshot.js';

const directory = 'prediction-audit';
const iso = (now) => new Date(now).toISOString();
const time = (value) =>
  typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN;
const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const packaged = (value) => JSON.parse(JSON.stringify(value));

export function espnSchedule(event, now = Date.now()) {
  const { name, state, completed } = event.status?.type ?? {};
  return {
    observedAt: iso(now),
    kickoff: Number.isFinite(time(event.date)) ? iso(time(event.date)) : null,
    status: /POSTPON|DELAY|SUSPEND/i.test(name ?? '')
      ? 'postponed'
      : /CANCEL|ABANDON/i.test(name ?? '')
        ? 'canceled'
        : completed || state === 'post'
          ? 'completed'
          : state === 'in'
            ? 'started'
            : state === 'pre'
              ? 'scheduled'
              : 'unknown'
  };
}

export function capturePrediction(match, schedule, history, now, revision) {
  if (
    match.completed ||
    match.voided ||
    !revision ||
    schedule.status !== 'scheduled' ||
    !(time(schedule.observedAt) <= now) ||
    time(schedule.kickoff) !== time(match.kickoff) ||
    !(now < time(match.kickoff)) ||
    match.analysisStatus !== 'ready'
  )
    return null;
  for (const side of ['home', 'away']) {
    const stats = match[side + 'Stats'];
    const records = history?.[side];
    if (
      !stats?.source ||
      !Array.isArray(records) ||
      records.some(
        (record) =>
          !record.id ||
          record.availableAt == null ||
          !(time(record.availableAt) <= now && time(record.utcDate) < time(record.availableAt))
      )
    )
      return null;
    const computed = teamForm(match[side], records);
    if (
      computed.sample < 2 ||
      computed.sample !== records.length ||
      !isDeepStrictEqual(stats, { ...computed, source: stats.source })
    )
      return null;
  }
  const realMarkets = match.realOddsMarkets ?? [];
  const offers = match.bookmakerOffers ?? [];
  if (
    !offers.length ||
    realMarkets.some((key) => {
      const prices = offers.filter((offer) => Number(offer[key]) > 1);
      return !prices.length || prices.some((offer) => !(time(offer[key + 'UpdatedAt']) <= now));
    })
  )
    return null;
  const inputs = packaged(
    Object.fromEntries(
      [
        'home',
        'away',
        'homeGoals',
        'awayGoals',
        'kickoff',
        'analysisStatus',
        'homeStats',
        'awayStats',
        'competitionSample',
        'odds',
        'realOddsMarkets',
        'oddsBookmakerCounts',
        'bookmakerOffers',
        'oddsCachedMarkets',
        'marketValidUntil'
      ].map((key) => [key, match[key]])
    )
  );
  const pick = selectionSnapshot(inputs, null, now);
  if (!pick) return null;
  const prices = offers.filter((o) => Number(o[pick.key]) > 1);
  const forecast = forecastMatch(inputs, { includeExtended: true });
  return packaged({
    matchId: match.id,
    createdAt: iso(now),
    kickoff: schedule.kickoff,
    scheduleObservedAt: schedule.observedAt,
    modelVersion: pick.modelVersion,
    revision,
    parameters: { ...forecast.parameters, includeExtended: true },
    probabilities: forecast.probs,
    history: Object.fromEntries(
      Object.entries(history).map(([side, rows]) => [
        side,
        rows.map(({ id, utcDate, homeTeam, awayTeam, score, availableAt }) => ({
          id,
          utcDate,
          homeTeam: { name: homeTeam.name },
          awayTeam: { name: awayTeam.name },
          score: { fullTime: score.fullTime },
          availableAt
        }))
      ])
    ),
    quoteEvidence: {
      key: pick.key,
      bookmakerCount: selectionBookmakerCount(inputs, pick.key),
      sources: [...new Set(prices.map((o) => o[pick.key + 'Source']).filter(Boolean))],
      oldestAt: iso(Math.min(...prices.map((o) => time(o[pick.key + 'UpdatedAt']))))
    },
    oddsObservedBy: iso(now),
    inputs,
    pick
  });
}

// Le journal hors Pages conserve le vecteur intégral et les offres individuelles.
export function publishedEvidence(journal) {
  const { snapshot: s, snapshotHash } = journal;
  if (!s.quoteEvidence) return s.probabilities;
  return {
    ...s.probabilities,
    evidence: {
      snapshotHash,
      ...predictionChronology(null, journal),
      ...s.quoteEvidence,
      capturedAt: s.createdAt,
      kickoff: s.kickoff,
      odd: s.pick.odd,
      probability: s.pick.probability
    }
  };
}

export function replayPrediction(snapshot) {
  const forecast = forecastMatch(snapshot.inputs, { includeExtended: true });
  return {
    pick: selectionSnapshot(snapshot.inputs, null, time(snapshot.createdAt)),
    parameters: { ...forecast.parameters, includeExtended: true },
    probabilities: forecast.probs
  };
}

function earliestKickoff(journal) {
  const deadlines = [time(journal.snapshot.kickoff)];
  for (const event of journal.events.filter((event) => event.type === 'schedule')) {
    if (event.payload.status !== 'postponed' && Number.isFinite(time(event.payload.kickoff)))
      deadlines.push(time(event.payload.kickoff));
    if (['started', 'completed'].includes(event.payload.status))
      deadlines.push(time(event.payload.observedAt));
  }
  return Math.min(...deadlines);
}

export function eligibleForPublication(journal, now) {
  if (journal.snapshot.legacy || journal.events.some((event) => event.type === 'publication'))
    return true;
  const lastSchedule = journal.events.findLast((event) => event.type === 'schedule');
  return (
    now < earliestKickoff(journal) && (!lastSchedule || lastSchedule.payload.status === 'scheduled')
  );
}

export function predictionChronology(archive, journal) {
  if (!journal || journal.snapshot.legacy) {
    const evidence =
      archive ??
      (journal && {
        capturedAt: journal.snapshot.pick.capturedAt,
        kickoff: journal.snapshot.kickoff
      });
    return {
      status:
        time(evidence?.capturedAt) < time(evidence?.kickoff)
          ? 'legacy-recorded-before-kickoff'
          : 'legacy-unproven'
    };
  }
  const first = journal.events.find((event) => event.type === 'publication');
  return {
    status: !first
      ? 'publication-unconfirmed'
      : time(first.at) < earliestKickoff(journal)
        ? 'published-before-known-kickoffs'
        : 'prematch-publication-unproven',
    firstPublishedAt: first?.at ?? null
  };
}

export function appendPredictionEvent(journal, type, at, payload) {
  const previous = journal.events.at(-1);
  if (
    !(time(at) >= time(previous?.at ?? journal.snapshot.createdAt ?? journal.snapshot.registeredAt))
  )
    throw new Error('Horodatage d’événement non chronologique');
  const event = { type, at, payload, previous: previous?.hash ?? journal.snapshotHash };
  journal.events.push({ ...event, hash: hash(event) });
}

export async function readPredictionJournal(id, dir = directory) {
  const file = journalPath(id, dir);
  const raw = await readFile(file, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (raw === null) return null;
  return validateJournal(id, JSON.parse(raw));
}

function validateJournal(id, journal) {
  if (
    journal.version !== 1 ||
    journal.snapshot.matchId !== id ||
    journal.snapshotHash !== hash(journal.snapshot)
  )
    throw new Error(`Instantané altéré : ${id}`);
  let previous = journal.snapshotHash;
  let previousAt = time(journal.snapshot.createdAt ?? journal.snapshot.registeredAt);
  for (const { hash: digest, ...event } of journal.events) {
    if (event.previous !== previous || digest !== hash(event) || !(time(event.at) >= previousAt))
      throw new Error(`Journal altéré : ${id}`);
    previous = digest;
    previousAt = time(event.at);
  }
  return journal;
}

function journalPath(id, dir) {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Identifiant de rencontre invalide');
  return join(dir, id + '.json');
}

export async function writePredictionJournal(journal, dir = directory) {
  const file = journalPath(journal.snapshot.matchId, dir);
  await mkdir(dir, { recursive: true });
  const lockPath = file + '.lock';
  const lock = await open(lockPath, 'wx');
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    const previous = await readPredictionJournal(journal.snapshot.matchId, dir);
    if (
      previous &&
      (previous.snapshotHash !== journal.snapshotHash ||
        !isDeepStrictEqual(previous.events, journal.events.slice(0, previous.events.length)))
    )
      throw new Error(`Réécriture de l’historique : ${journal.snapshot.matchId}`);
    validateJournal(journal.snapshot.matchId, journal);
    await writeFile(temp, JSON.stringify(journal) + '\n', { flag: 'wx' });
    await rename(temp, file);
  } finally {
    await lock.close();
    await rm(lockPath);
    await rm(temp, { force: true });
  }
}

export function verifyPublishedPick(match, journal) {
  if (
    match.predictionHash !== journal?.snapshotHash ||
    (journal && !isDeepStrictEqual(match.suggestedPick, journal.snapshot.pick))
  )
    throw new Error(`Sélection publiée incohérente : ${match.id}`);
}

async function storeSnapshot(snapshot, dir) {
  const journal = { version: 1, snapshot, snapshotHash: hash(snapshot), events: [] };
  await writePredictionJournal(journal, dir);
  return journal;
}

export async function retainLegacyPrediction(match, now, dir) {
  if (!match.suggestedPick || match.predictionHash || (await readPredictionJournal(match.id, dir)))
    return;
  await storeSnapshot(
    {
      legacy: true,
      matchId: match.id,
      registeredAt: iso(now),
      kickoff: match.kickoff ?? null,
      pick: match.suggestedPick
    },
    dir
  );
}

export async function recordMatchPrediction(match, previous, options) {
  const { dir, schedule, now, history, revision, archived } = options;
  let journal = await readPredictionJournal(match.id, dir);
  if (previous?.predictionHash) verifyPublishedPick(previous, journal);
  if (journal) {
    const lastSchedule = journal.events.findLast((event) => event.type === 'schedule')?.payload ?? {
      kickoff: journal.snapshot.kickoff,
      status: 'scheduled'
    };
    if (
      schedule &&
      time(schedule.observedAt) >=
        time(
          lastSchedule.observedAt ??
            journal.snapshot.scheduleObservedAt ??
            journal.snapshot.registeredAt
        ) &&
      (lastSchedule.kickoff !== schedule.kickoff || lastSchedule.status !== schedule.status)
    ) {
      appendPredictionEvent(journal, 'schedule', iso(now), schedule);
      await writePredictionJournal(journal, dir);
    }
  } else if (schedule && revision && !archived && !previous?.suggestedPick) {
    const snapshot = capturePrediction(match, schedule, history, now, revision);
    if (snapshot) journal = await storeSnapshot(snapshot, dir);
  }
  const latestStatus = journal?.events.findLast((event) => event.type === 'schedule')?.payload
    .status;
  match.predictionScheduleStatus =
    latestStatus ?? schedule?.status ?? previous?.predictionScheduleStatus;
  if (journal) match.predictionHash = journal.snapshotHash;
  match.suggestedPick = journal?.snapshot.pick ?? previous?.suggestedPick ?? null;
  // Le calendrier généré distingue les absences de sélection des anciens formats.
  match.predictionManaged = true;
  return journal;
}

export async function confirmPredictions(matches, receipt, dir) {
  for (const match of matches) {
    if (!match.predictionHash) continue;
    const journal = await readPredictionJournal(match.id, dir);
    verifyPublishedPick(match, journal);
    if (journal.snapshot.legacy || journal.events.some((event) => event.type === 'publication'))
      continue;
    appendPredictionEvent(journal, 'publication', receipt.at, receipt);
    await writePredictionJournal(journal, dir);
  }
}
