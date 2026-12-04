import { readFile } from 'node:fs/promises';
import { scoreOutcome } from '../src/model/markets.js';

const [historyFile, ...snapshotFiles] = process.argv.slice(2);
if (!historyFile || !snapshotFiles.length)
  throw new Error(
    'Usage : node scripts/score-shadow-model.mjs historique.json snapshot1.json [snapshot2.json ...]'
  );
const history = JSON.parse(await readFile(historyFile, 'utf8'));
const results = new Map(history.rows.map((row) => [row.match.id, row]));
const snapshots = await Promise.all(
  snapshotFiles.map(async (file) => JSON.parse(await readFile(file, 'utf8')))
);
const selections = new Map();
for (const snapshot of snapshots.sort(
  (a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt)
)) {
  if (snapshot.schema !== 1 || snapshot.candidate !== 'opponent-strength-50-v1') continue;
  const captured = Date.parse(snapshot.capturedAt);
  for (const match of snapshot.matches) {
    const result = results.get(match.id);
    // Garder uniquement la dernière collecte au moins une heure avant le coup d’envoi réel.
    if (!result || !(captured <= result.kickoff * 1000 - 3600000)) continue;
    const { regulation } = result;
    const home = regulation?.extraTime ? regulation.home : result.homeScore;
    const away = regulation?.extraTime ? regulation.away : result.awayScore;
    if (![home, away].every((score) => Number.isInteger(score) && score >= 0)) continue;
    for (const market of match.markets) {
      const outcome = scoreOutcome(market.key, home, away);
      if (outcome)
        selections.set(JSON.stringify([match.id, market.key]), {
          ...market,
          outcome,
          adjusted: match.adjusted
        });
    }
  }
}
const byMarket = new Map();
for (const { key, outcome, baseline, candidate, adjusted } of selections.values()) {
  const market = byMarket.get(key) ?? {
    key,
    count: 0,
    adjusted: 0,
    refunded: 0,
    referenceError: 0,
    candidateError: 0
  };
  byMarket.set(key, market);
  if (outcome === 'void') {
    market.refunded++;
    continue;
  }
  market.count++;
  market.adjusted += Number(adjusted);
  market.referenceError += (baseline - Number(outcome === 'won')) ** 2;
  market.candidateError += (candidate - Number(outcome === 'won')) ** 2;
}
console.log(
  JSON.stringify(
    [...byMarket.values()].map(({ referenceError, candidateError, ...market }) => ({
      ...market,
      referenceBrier: market.count ? referenceError / market.count : null,
      candidateBrier: market.count ? candidateError / market.count : null
    })),
    null,
    2
  )
);
