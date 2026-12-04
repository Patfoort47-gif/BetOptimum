import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { scoreOutcome } from '../src/model/markets.js';

const outcomes = ['home', 'draw', 'away'];
const models = ['baseline', 'candidate'];
const bins = () => Array.from({ length: 10 }, () => ({ count: 0, error: 0 }));

export function scoreSnapshots(history, snapshots) {
  const results = new Map(history.rows.map((row) => [row.match.id, row]));
  const selections = new Map();
  const completeResults = new Map();

  for (const snapshot of [...snapshots].sort(
    (a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt)
  )) {
    if (snapshot.schema !== 1 || snapshot.candidate !== 'opponent-strength-50-v1') continue;
    const captured = Date.parse(snapshot.capturedAt);
    for (const match of snapshot.matches) {
      const result = results.get(match.id);
      if (!result || !(captured <= result.kickoff * 1000 - 3600000)) continue;
      const { regulation } = result;
      const home = regulation?.extraTime ? regulation.home : result.homeScore;
      const away = regulation?.extraTime ? regulation.away : result.awayScore;
      if (![home, away].every((score) => Number.isInteger(score) && score >= 0)) continue;
      const settled = new Map();
      for (const market of match.markets) {
        const outcome = scoreOutcome(market.key, home, away);
        if (!outcome || !models.every((model) => Number.isFinite(market[model]))) continue;
        const entry = { ...market, outcome, adjusted: match.adjusted };
        selections.set(JSON.stringify([match.id, market.key]), entry);
        settled.set(market.key, entry);
      }
      if (outcomes.every((key) => settled.has(key)))
        completeResults.set(
          match.id,
          outcomes.map((key) => settled.get(key))
        );
    }
  }

  const createGroup = (key) => ({
    key,
    count: 0,
    adjusted: 0,
    refunded: 0,
    errors: { baseline: 0, candidate: 0 },
    calibration: { baseline: bins(), candidate: bins() }
  });
  const measure = (group, entries) => {
    group.count++;
    group.adjusted += Number(Boolean(entries[0].adjusted));
    for (const entry of entries)
      for (const model of models) {
        const actual = Number(entry.outcome === 'won');
        const probability = entry[model];
        const bin = group.calibration[model][Math.min(9, Math.floor(probability * 10))];
        group.errors[model] += (probability - actual) ** 2;
        bin.count++;
        bin.error += probability - actual;
      }
  };
  const byMarket = new Map();
  for (const entry of selections.values()) {
    const group = byMarket.get(entry.key) ?? createGroup(entry.key);
    byMarket.set(entry.key, group);
    if (entry.outcome === 'void') group.refunded++;
    else measure(group, [entry]);
  }
  const combined = createGroup('1N2');
  for (const entries of completeResults.values()) measure(combined, entries);

  const summarize = ({ errors, calibration, ...group }, classes = 1) => ({
    ...group,
    referenceBrier: group.count ? errors.baseline / group.count : null,
    candidateBrier: group.count ? errors.candidate / group.count : null,
    referenceCalibrationError: group.count
      ? calibration.baseline.reduce((sum, bin) => sum + Math.abs(bin.error), 0) /
        (group.count * classes)
      : null,
    candidateCalibrationError: group.count
      ? calibration.candidate.reduce((sum, bin) => sum + Math.abs(bin.error), 0) /
        (group.count * classes)
      : null
  });
  return {
    result1N2: summarize(combined, 3),
    markets: [...byMarket.values()].map((market) => summarize(market))
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [historyFile, ...snapshotFiles] = process.argv.slice(2);
  if (!historyFile || !snapshotFiles.length)
    throw new Error(
      'Usage : node scripts/score-shadow-model.mjs historique.json snapshot1.json [snapshot2.json ...]'
    );
  const history = JSON.parse(await readFile(historyFile, 'utf8'));
  const snapshots = await Promise.all(
    snapshotFiles.map(async (file) => JSON.parse(await readFile(file, 'utf8')))
  );
  console.log(JSON.stringify(scoreSnapshots(history, snapshots).markets, null, 2));
}
