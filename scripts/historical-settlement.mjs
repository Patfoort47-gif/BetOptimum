import { rename, writeFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { selectionResult } from '../src/model/model.js';
import { predictionProvenance } from '../src/history/prediction-provenance.js';
import { regulationScore } from '../src/model/regulation-score.js';

const cancellations = new Set(['STATUS_CANCELED', 'STATUS_CANCELLED', 'STATUS_ABANDONED']);
const delays = new Set(['STATUS_POSTPONED', 'STATUS_SUSPENDED', 'STATUS_DELAYED']);
const validScore = (value) => Number.isInteger(value) && value >= 0;
const score = (value) => (/^\d+$/.test(String(value)) ? Number(value) : null);

export function officialResult(event, league) {
  const competition = event.competitions?.[0];
  const type = (event.status ?? competition?.status)?.type;
  const home = competition?.competitors?.find((team) => team.homeAway === 'home');
  const away = competition?.competitors?.find((team) => team.homeAway === 'away');
  if (!/^\d+$/.test(String(event.id)) || !/^\d{4}-\d{2}-\d{2}/.test(event.date)) return null;
  const homeScore = score(home?.score);
  const awayScore = score(away?.score);
  let phase;
  if (cancellations.has(type?.name)) phase = 'cancelled';
  else if (delays.has(type?.name)) phase = 'postponed';
  else if (
    type?.completed === true &&
    (!type.state || type.state === 'post') &&
    !/AWARD|FORFEIT/i.test(type.name ?? '') &&
    validScore(homeScore) &&
    validScore(awayScore)
  )
    phase = 'final';
  else if (type?.state === 'in' || type?.completed === true) phase = 'provisional';
  if (!phase) return null;
  return {
    id: `espn-${event.id}`,
    league,
    date: event.date.slice(0, 10),
    homeId: home?.team?.id ?? home?.id,
    awayId: away?.team?.id ?? away?.id,
    home: home?.team?.displayName,
    away: away?.team?.displayName,
    phase,
    providerStatus: type?.name ?? null,
    homeScore: phase === 'cancelled' || phase === 'postponed' ? null : homeScore,
    awayScore: phase === 'cancelled' || phase === 'postponed' ? null : awayScore,
    regulation: phase === 'final' ? regulationScore(event) : null,
    completed: phase === 'final',
    voided: phase === 'cancelled'
  };
}

function resultState(result) {
  return {
    phase:
      result.phase ?? (result.voided ? 'cancelled' : result.completed ? 'final' : 'provisional'),
    date: result.date,
    providerStatus: result.providerStatus ?? null,
    homeScore: result.homeScore ?? null,
    awayScore: result.awayScore ?? null,
    regulation: result.regulation ?? null,
    h1: result.periodScores?.h1 ?? null
  };
}

export function mergeResults(previous, observations, observedAt) {
  const byId = new Map(previous.map((result) => [result.id, result]));
  for (const result of observations) {
    if (!result.id) continue;
    const saved = byId.get(result.id);
    // Un direct revu sur une ancienne journée ne révoque pas un résultat déjà confirmé.
    if (result.phase === 'provisional' && (saved?.completed || saved?.voided)) continue;
    const metadata = Object.fromEntries(
      Object.entries(result).filter(([, value]) => value !== undefined)
    );
    const savedPeriods = saved?.periodScores;
    const compatiblePeriods =
      result.completed &&
      savedPeriods?.final?.home === result.homeScore &&
      savedPeriods?.final?.away === result.awayScore;
    const current = {
      ...saved,
      ...metadata,
      periodScores: result.periodScores ?? (compatiblePeriods ? savedPeriods : null),
      observedAt: saved?.observedAt ?? observedAt
    };
    const before = saved && resultState(saved);
    const after = resultState(current);
    if (!isDeepStrictEqual(before, after)) {
      current.observedAt = observedAt;
      current.resultHistory = [
        ...(saved?.resultHistory ?? []),
        { at: observedAt, before: before ?? null, after }
      ];
    }
    byId.set(result.id, current);
  }
  return [...byId.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export function applyMatchResult(match, result) {
  if (!result?.phase) return;
  const status = {
    final: 'Terminé',
    cancelled: 'Annulé',
    postponed: 'Reporté',
    provisional: 'En cours'
  };
  Object.assign(match, {
    status: status[result.phase],
    phase: result.phase,
    completed: result.completed,
    voided: result.voided,
    homeScore: result.homeScore,
    awayScore: result.awayScore,
    regulation: result.regulation,
    periodScores: result.periodScores ?? null
  });
}

export function reconcilePredictions(history, matches, results, at, published = new Map()) {
  const byId = new Map(
    results.filter((result) => result.observedAt).map((result) => [result.id, result])
  );
  const ids = new Set(history.map((item) => item.id));
  const archive = history.slice();
  for (const match of matches) {
    const pick = match.suggestedPick;
    const probabilities = published.get(match.id);
    if (!match.id || ids.has(match.id) || !pick?.key || (!byId.has(match.id) && !probabilities))
      continue;
    const evidence = probabilities?.evidence;
    if (
      evidence &&
      (evidence.key !== pick.key ||
        evidence.capturedAt !== pick.capturedAt ||
        evidence.odd !== pick.odd ||
        evidence.probability !== pick.probability ||
        evidence.snapshotHash !== match.predictionHash)
    )
      throw Error('Sélection publiée incohérente ' + match.id);
    ids.add(match.id);
    archive.push({
      id: match.id,
      date: match.date,
      league: match.league,
      match: `${match.home} – ${match.away}`,
      label: pick.label,
      key: pick.key,
      odd: pick.odd,
      probability: pick.probability,
      ...(probabilities
        ? {
            matchProbabilities: {
              home: probabilities.home,
              draw: probabilities.draw,
              away: probabilities.away
            }
          }
        : {}),
      status: 'pending',
      ...predictionProvenance(pick, match),
      ...(evidence ? { publication: evidence, trackedKey: match.quoteTracking?.key ?? null } : {}),
      quoteTracking:
        evidence && match.quoteTracking?.key !== pick.key ? null : (match.quoteTracking ?? null)
    });
  }
  return archive
    .map((item) => {
      const result = byId.get(item.id);
      if (!result) return item;
      const outcome = selectionResult({ matchId: item.id, key: item.key }, [result]).status;
      const status = result.voided
        ? 'cancelled'
        : result.phase === 'postponed'
          ? 'postponed'
          : result.phase === 'provisional'
            ? 'provisional'
            : outcome === 'void'
              ? 'refunded'
              : outcome;
      const score =
        validScore(result.homeScore) && validScore(result.awayScore)
          ? `${result.homeScore} : ${result.awayScore}`
          : null;
      const providerRevision = result.observedAt;
      // Une preuve incomplète ne suffit pas pour réviser un ancien verdict définitif.
      if (
        status === 'pending' &&
        !item.resultRevision &&
        item.score === score &&
        ['won', 'lost', 'void', 'voided', 'refunded'].includes(item.status)
      )
        return item;
      const changed = item.status !== status || (item.score ?? null) !== score;
      if (!changed && (!item.resultRevision || item.resultRevision === providerRevision))
        return item;
      const before = item.status ? { status: item.status, score: item.score ?? null } : null;
      const after = { status, score };
      return {
        ...item,
        ...after,
        resultRevision: providerRevision,
        settlementHistory: [
          ...(item.settlementHistory ?? []),
          { at, providerRevision, before, after }
        ]
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function writeArchive(file, value) {
  const temporary = `${file}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value)}\n`);
  await rename(temporary, file);
}
