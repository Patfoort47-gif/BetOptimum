import { isDeepStrictEqual } from 'node:util';
import { marketSpec, scoreOutcome } from '../src/model/markets.js';
import {
  predictionChronology,
  readPredictionJournal,
  publishedEvidence
} from './prediction-audit.mjs';
const date = (s) => (typeof s === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN);
const valid = (p) => Number.isFinite(p) && p >= 0 && p <= 1;
export async function quality(archive, read = readPredictionJournal) {
  const issues = {},
    verified = [],
    seen = new Set(),
    duplicates = new Set();
  for (const { id } of archive) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  for (const [i, r] of archive.entries()) {
    let ok = true;
    function flag(name) {
      (issues[name] ??= []).push(r.id || '#' + i);
      ok = false;
    }
    const idValid = typeof r.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(r.id);
    if (!idValid) flag('invalidId');
    if (duplicates.has(r.id)) flag('duplicate');
    if (!r.capturedAt) flag('missingCapture');
    if (!r.kickoff) flag('missingKickoff');
    if (!(date(r.capturedAt) < date(r.kickoff))) flag('timing');
    if (!valid(r.probability)) flag('probability');
    const vector = ['home', 'draw', 'away'].map((k) => r.matchProbabilities?.[k]);
    if (!r.matchProbabilities) flag('missingVector');
    else if (!vector.every(valid) || Math.abs(vector.reduce((a, b) => a + b) - 1) > 1e-9)
      flag('vector');
    if (r.trackedKey && r.trackedKey !== r.key) flag('trackingMismatch');
    else if (!r.quoteTracking?.key) flag('noTracking');
    else if (r.key !== r.quoteTracking.key) flag('trackingMismatch');
    else if (
      !(
        date(r.quoteTracking.prediction?.observedAt) <= date(r.quoteTracking.last?.observedAt) &&
        date(r.quoteTracking.last?.observedAt) < date(r.kickoff)
      )
    )
      flag('trackingTime');
    const settled = ['won', 'lost'].includes(r.status),
      score = /^(\d+)\s*:\s*(\d+)$/.exec(r.score);
    if (
      !marketSpec(r.key) ||
      marketSpec(r.key)?.kind === 'period' ||
      (settled && (!score || scoreOutcome(r.key, +score[1], +score[2]) !== r.status))
    )
      flag('marketOrScore');
    if (settled && !(date(r.resultRevision) > date(r.kickoff))) flag('resultTime');
    const last = r.settlementHistory?.at(-1);
    if (
      settled &&
      r.resultRevision &&
      (!last ||
        last.after?.score !== r.score ||
        last.after?.status !== r.status ||
        last.providerRevision !== r.resultRevision ||
        !(date(last.at) >= date(r.resultRevision)))
    )
      flag('settlementMismatch');
    if (!idValid) continue;
    let j;
    try {
      j = await read(r.id);
    } catch {
      flag('unreadableJournal');
      continue;
    }
    const s = j?.snapshot;
    if (!s || s.legacy) {
      flag('noModernSnapshot');
      continue;
    }
    const proof = predictionChronology(r, j);
    if (
      proof.status !== 'published-before-known-kickoffs' ||
      !(
        date(s.createdAt) <= date(proof.firstPublishedAt) &&
        date(proof.firstPublishedAt) < date(r.kickoff)
      )
    )
      flag('unprovenPublication');
    if (
      s.matchId !== r.id ||
      s.createdAt !== r.capturedAt ||
      s.modelVersion !== r.modelVersion ||
      s.pick?.key !== r.key ||
      s.pick?.odd !== r.odd ||
      s.pick?.probability !== r.probability ||
      ['home', 'draw', 'away'].some((k, i) => s.probabilities?.[k] !== vector[i])
    )
      flag('snapshotMismatch');
    if (
      s.quoteEvidence &&
      (!isDeepStrictEqual(r.publication, publishedEvidence(j).evidence) ||
        s.quoteEvidence.key !== r.key ||
        !(s.quoteEvidence.bookmakerCount >= 10) ||
        !(date(s.quoteEvidence.oldestAt) <= date(s.createdAt)))
    )
      flag('quoteEvidence');
    if (ok && settled) verified.push(r);
  }
  return {
    checked: archive.length,
    counts: Object.fromEntries(Object.entries(issues).map(([k, a]) => [k, a.length])),
    issues,
    verified
  };
}
