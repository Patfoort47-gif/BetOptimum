// Étude hors site, sans dépendance d’exécution ni écriture de données.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { scoreOutcome } from '../../src/model/markets.js';
const mean = (a, f) => a.reduce((s, x) => s + f(x), 0) / a.length;
const logit = (p) => Math.log(Math.max(p, 1e-12) / Math.max(1 - p, 1e-12));
function logistic(rows) {
  // Régression sur logit(p), pénalité L2 unitaire sur la pente uniquement.
  let a = 0,
    b = 1;
  const predict = (p) => 1 / (1 + Math.exp(-a - b * logit(p)));
  for (let i = 0; i < 30; i++) {
    let u = 0,
      v = -b,
      A = 0,
      B = 0,
      C = 1;
    for (const { p, y } of rows) {
      const x = logit(p),
        q = predict(p),
        w = q * (1 - q);
      u += y - q;
      v += (y - q) * x;
      A += w;
      B += w * x;
      C += w * x * x;
    }
    const det = A * C - B * B;
    if (!(det > 0)) throw Error('Ajustement singulier');
    a += (C * u - B * v) / det;
    b += (A * v - B * u) / det;
  }
  return predict;
}
export function isotonic(rows) {
  const blocks = [];
  for (const { p, y } of [...rows].sort((a, b) => a.p - b.p)) {
    let r = { p, n: 1, s: y };
    while (blocks.length) {
      const l = blocks.at(-1);
      if (l.p !== p && l.s / l.n <= r.s / r.n) break;
      blocks.pop();
      r = { p, n: r.n + l.n, s: r.s + l.s };
    }
    blocks.push(r);
  }
  return (p) => {
    const r = blocks.find((b) => p <= b.p) ?? blocks.at(-1);
    return r.s / r.n;
  };
}
function metrics(rows, predict = (p) => p) {
  if (!rows.length) return null;
  const data = rows.map((r) => ({ ...r, q: predict(r.p) }));
  const bins = Array(10).fill(0);
  for (const { q, y } of data) bins[Math.min(9, Math.floor(q * 10))] += q - y;
  return {
    n: data.length,
    days: new Set(data.map((r) => r.date)).size,
    announced: mean(data, (r) => r.q),
    observed: mean(data, (r) => r.y),
    brier: mean(data, (r) => (r.q - r.y) ** 2),
    loss: mean(data, (r) => -Math.log(Math.max(1e-15, r.y ? r.q : 1 - r.q))),
    ece: bins.reduce((s, x) => s + Math.abs(x), 0) / data.length
  };
}
const time = (s) => (typeof s === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN);
export function study(archive, validation = '2026-12-11T00:00:00Z', test = '2026-12-19T00:00:00Z') {
  const start = time(validation),
    end = time(test);
  if (!(start < end)) throw Error('Dates invalides');
  const seen = new Set(),
    rows = [];
  for (const r of archive) {
    if (!r.id || seen.has(r.id)) throw Error('Identifiant absent ou répété');
    seen.add(r.id);
    const capture = time(r.capturedAt),
      kick = time(r.kickoff),
      result = time(r.resultRevision);
    if (!['won', 'lost'].includes(r.status) || !(capture < kick)) continue;
    const m = /^(\d+)\s*:\s*(\d+)$/.exec(r.score),
      p = r.probability;
    if (
      !Number.isFinite(p) ||
      p < 0 ||
      p > 1 ||
      !m ||
      scoreOutcome(r.key, +m[1], +m[2]) !== r.status
    )
      throw Error('Archive invalide ' + r.id);
    rows.push({ ...r, p, y: Number(r.status === 'won'), capture, kick, result });
  }
  const eligible = rows.filter(
    (r) => r.kick < r.result && time(r.settlementHistory?.at(-1)?.at) === r.result
  );
  const train = eligible.filter((r) => r.result < start);
  const val = eligible.filter((r) => r.capture >= start && r.result < end);
  const final = eligible.filter((r) => r.capture >= end);
  const report = {
    validation,
    test,
    all: metrics(rows),
    high: metrics(rows.filter((r) => r.p >= 0.9)),
    dated: eligible.length,
    train: metrics(train)
  };
  for (const [name, key] of Object.entries({
    month: (r) => r.date.slice(0, 7),
    side: (r) =>
      ['home', 'homeDraw'].includes(r.key)
        ? 'home'
        : ['away', 'drawAway'].includes(r.key)
          ? 'away'
          : 'other',
    tracking: (r) => (r.quoteTracking?.key === r.key ? 'same' : 'different'),
    market: (r) => r.key,
    competition: (r) => r.league,
    decile: (r) => Math.min(9, Math.floor(10 * r.p))
  })) {
    report[name] = Object.fromEntries(
      [...new Set(rows.map(key))].map((k) => [k, metrics(rows.filter((r) => key(r) === k))])
    );
  }
  if (new Set(train.map((r) => r.y)).size < 2 || !val.length || !final.length)
    return { ...report, insufficient: true };
  const methods = {
    published: (p) => p,
    historical: () => report.train.observed,
    logistic: logistic(train),
    isotonic: isotonic(train)
  };
  for (const [name, set] of [
    ['validationScores', val],
    ['testScores', final]
  ])
    report[name] = Object.fromEntries(
      Object.entries(methods).map(([k, f]) => [k, metrics(set, f)])
    );
  return report;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(
    JSON.stringify(
      study(
        JSON.parse(await readFile('data/predictions-history.json', 'utf8')),
        ...process.argv.slice(2)
      ),
      null,
      2
    )
  );
