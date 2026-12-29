// Hors production : snapshots strictement antérieurs au coup d'envoi, résultats séparés.
import { readFile } from 'node:fs/promises';
import { forecastMatch } from '../src/model/prediction-model.js';
import { evaluateCalibration } from '../src/history/prediction-calibration.js';
if (process.argv[2] === '--archive') {
  const archive = JSON.parse(
    await readFile(process.argv[3] || 'data/predictions-history.json', 'utf8')
  );
  console.log(JSON.stringify(evaluateCalibration(archive), null, 2));
  process.exit(0);
}
if (!process.argv[2])
  throw new Error('Usage : node scripts/evaluate-prediction-model.mjs historique.json');
const source = JSON.parse(await readFile(process.argv[2], 'utf8')),
  rows = source.rows.slice().sort((a, b) => a.kickoff - b.kickoff);
if (rows.length < 30) throw new Error('Historique insuffisant');
for (const r of rows)
  if (
    ![r.captured, r.kickoff].every(Number.isFinite) ||
    !(r.captured < r.kickoff) ||
    r.match.completed ||
    !['homeScore', 'awayScore'].every((k) => Number.isInteger(r[k]) && r[k] >= 0)
  )
    throw new Error('Snapshot non prématch');
const cut = rows[Math.floor(rows.length * 0.7)].match.date,
  valid = rows.filter((r) => r.match.date < cut),
  test = rows.filter((r) => r.match.date >= cut),
  variants = [
    { name: 'Poisson', options: {} },
    { name: 'Poisson régularisé 25 %', options: { shrink: 0.25 } },
    { name: 'Poisson régularisé 50 %', options: { shrink: 0.5 } },
    { name: 'Dixon-Coles -0,10', options: { rho: -0.1 } },
    { name: 'Poisson + marché 50 %', options: { marketWeight: 0.5 } },
    {
      name: 'Régularisé + Dixon-Coles + marché',
      options: { shrink: 0.25, rho: -0.1, marketWeight: 0.5 }
    }
  ];
function score(row, options) {
  const p = forecastMatch(row.match, options).probs,
    result =
      row.homeScore > row.awayScore ? 'home' : row.homeScore < row.awayScore ? 'away' : 'draw',
    observed = {
      home: result === 'home',
      draw: result === 'draw',
      away: result === 'away',
      over: row.homeScore + row.awayScore > 2,
      btts: row.homeScore > 0 && row.awayScore > 0
    },
    brier1N2 = ['home', 'draw', 'away'].reduce((s, k) => s + (p[k] - Number(observed[k])) ** 2, 0);
  return {
    brier1N2,
    logLoss: -Math.log(Math.max(1e-15, p[result])),
    brierOver: (p.over - Number(observed.over)) ** 2,
    brierBtts: (p.btts - Number(observed.btts)) ** 2
  };
}
function evaluate(data, options) {
  const sum = { brier1N2: 0, logLoss: 0, brierOver: 0, brierBtts: 0 };
  for (const r of data) {
    const s = score(r, options);
    for (const k of Object.keys(sum)) sum[k] += s[k] / data.length;
  }
  return {
    count: data.length,
    ...sum,
    meanBrier: (sum.brier1N2 / 3 + sum.brierOver + sum.brierBtts) / 3
  };
}
const validation = variants.map((v) => ({ ...v, metrics: evaluate(valid, v.options) })),
  selected = validation.slice().sort((a, b) => a.metrics.meanBrier - b.metrics.meanBrier)[0],
  baseline = evaluate(test, {}),
  candidate = evaluate(test, selected.options),
  deltas = test.map((r) => {
    const b = score(r, {}),
      c = score(r, selected.options);
    return (
      ((c.brier1N2 - b.brier1N2) / 3 + c.brierOver - b.brierOver + c.brierBtts - b.brierBtts) / 3
    );
  });
let seed = 115;
const random = () => {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
};
const days = [...new Set(test.map((r) => r.match.date))],
  dayRows = days.map((d) => deltas.filter((_, i) => test[i].match.date === d)),
  boot = Array.from({ length: 2000 }, () => {
    let sum = 0,
      n = 0;
    for (let i = 0; i < days.length; i++)
      for (const delta of dayRows[Math.floor(random() * days.length)]) {
        sum += delta;
        n++;
      }
    return sum / n;
  }).sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      snapshots: source.snapshots,
      total: rows.length,
      dateRange: [rows[0].match.date, rows.at(-1).match.date],
      testStart: cut,
      validation,
      selected: selected.name,
      test: { baseline, candidate },
      deltaMeanBrier: candidate.meanBrier - baseline.meanBrier,
      dayBootstrapCI95: [boot[50], boot[1949]],
      testDays: days.length,
      activation: false,
      limitations: [
        'Historique court du site ; aucune preuve de généralisation',
        'Choix sur validation uniquement, test séparé par dates',
        'Snapshots avant-match ; cotes synthétiques exclues du consensus',
        'Bootstrap par journée ; incertitude peu fiable avec si peu de journées',
        'Aucun rendement estimé à partir de cotes synthétiques'
      ]
    },
    null,
    2
  )
);
