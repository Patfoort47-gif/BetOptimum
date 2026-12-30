import { quality } from './forecast-quality.mjs';
// Lecture seule. Aucune reconstruction des probabilités à partir des résultats.
import { readFile } from 'node:fs/promises';
import { scoreOutcome } from '../src/model/markets.js';
import { calibrationReport } from '../src/history/prediction-calibration.js';
const archive = JSON.parse(
  await readFile(
    process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'data/predictions-history.json',
    'utf8'
  )
);
const { verified, ...audit } = await quality(archive);
if (process.argv.includes('--quality-only')) {
  console.log(JSON.stringify({ ...audit, verified: verified.length }, null, 2));
} else report();
function report() {
  const rows = [],
    triples = [],
    seen = new Set(),
    excluded = { pending: 0, timing: 0 };
  const valid = (p) => Number.isFinite(p) && p >= 0 && p <= 1;
  for (const r of archive) {
    if (!['won', 'lost'].includes(r.status)) {
      excluded.pending++;
      continue;
    }
    if (!(Date.parse(r.capturedAt) < Date.parse(r.kickoff))) {
      excluded.timing++;
      continue;
    }
    const score = /^(\d+)\s*:\s*(\d+)$/.exec(r.score);
    if (
      !r.id ||
      seen.has(r.id) ||
      !valid(r.probability) ||
      !score ||
      scoreOutcome(r.key, +score[1], +score[2]) !== r.status
    )
      throw Error('Archive incohérente ' + r.id);
    seen.add(r.id);
    const y = Number(r.status === 'won'),
      p = r.probability;
    rows.push({ ...r, y, brier: (p - y) ** 2, loss: -Math.log(Math.max(1e-15, y ? p : 1 - p)) });
    if (!r.matchProbabilities) continue;
    const keys = ['home', 'draw', 'away'],
      ps = keys.map((k) => r.matchProbabilities[k]);
    if (!ps.every(valid) || Math.abs(ps.reduce((a, b) => a + b) - 1) > 1e-9)
      throw Error('1N2 invalide ' + r.id);
    const i = +score[1] > +score[2] ? 0 : +score[1] === +score[2] ? 1 : 2;
    triples.push({
      ...r,
      brier: ps.reduce((s, p, j) => s + (p - Number(i === j)) ** 2, 0),
      loss: -Math.log(Math.max(1e-15, ps[i]))
    });
  }
  const mean = (a, k) => a.reduce((s, r) => s + r[k], 0) / a.length;
  function summary(a) {
    if (!a.length) return null;
    return {
      n: a.length,
      brier: mean(a, 'brier'),
      logLoss: mean(a, 'loss'),
      ...(a[0].y === undefined ? {} : { announced: mean(a, 'probability'), observed: mean(a, 'y') })
    };
  }
  function grouped(key) {
    return Object.fromEntries(
      [...new Set(rows.map(key))].sort().map((k) => [k, summary(rows.filter((r) => key(r) === k))])
    );
  }
  function uncertainty(a) {
    const days = [...new Set(a.map((r) => r.date))].map((d) => a.filter((r) => r.date === d));
    if (days.length < 2) return null;
    let seed = 481;
    const draws = Array.from({ length: 2000 }, () =>
      summary(
        days.flatMap(() => {
          seed = (seed * 16807) % 2147483647;
          return days[Math.floor((seed / 2147483647) * days.length)];
        })
      )
    );
    const bounds = (k) => {
      const values = draws.map((r) => r[k]).sort((a, b) => a - b);
      return [values[49], values[1949]];
    };
    return { days: days.length, brier: bounds('brier'), logLoss: bounds('logLoss') };
  }
  console.log(
    JSON.stringify(
      {
        quality: { checked: audit.checked, counts: audit.counts },
        verified: summary(rows.filter((r) => verified.some((v) => v.id === r.id))),
        excluded,
        binary: summary(rows),
        uniformBinary: { brier: 0.25, logLoss: Math.log(2) },
        ci95: uncertainty(rows),
        oneXtwo: summary(triples),
        uniform1N2: { brier: 2 / 3, logLoss: Math.log(3) },
        ci95oneXtwo: uncertainty(triples),
        competition: grouped((r) => r.league),
        market: grouped((r) => r.key),
        decile: grouped((r) => Math.min(9, Math.floor(r.probability * 10))),
        calibration: calibrationReport(rows).bins
      },
      (k, v) => (typeof v === 'number' ? +v.toFixed(6) : v),
      2
    )
  );
}
