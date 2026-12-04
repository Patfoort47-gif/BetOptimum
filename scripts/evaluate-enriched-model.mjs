import { readFile } from 'node:fs/promises';
import { opponentAdjustedGoals } from '../src/model/opponent-strength.js';
import { forecastMatch } from '../src/model/prediction-model.js';
import { sameTeam } from '../src/matches/team-match.js';
import { marketSpec, scoreOutcome } from '../src/model/markets.js';
import { quoteAvailable } from '../src/model/quote-policy.js';
import { scoreProbabilities } from '../src/model/xg-evaluation.js';

const [archivePath, signalsPath] = process.argv.slice(2);
if (!archivePath)
  throw new Error('Usage : node scripts/evaluate-enriched-model.mjs archive.json [signaux.json]');
const archive = JSON.parse(await readFile(archivePath, 'utf8'));
const signals = signalsPath ? JSON.parse(await readFile(signalsPath, 'utf8')) : {};
const rows = archive.rows
  .filter(
    (row) =>
      row.match.homeId &&
      row.match.awayId &&
      !row.match.knockout &&
      !/coupe|cup|copa|pokal|qualifications/i.test(row.match.league) &&
      Number.isFinite(row.resultSeenAt) &&
      row.resultSeenAt > row.kickoff &&
      row.captured < row.kickoff &&
      [row.homeScore, row.awayScore].every((value) => Number.isInteger(value) && value >= 0)
  )
  .sort((a, b) => a.captured - b.captured);

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const blend = (base, observed, weight) => base * (1 - weight) + observed * weight;
const bounded = (value) => Math.min(3.5, Math.max(0.3, value));
const knownBefore = (signal, row) =>
  typeof signal?.source === 'string' &&
  signal.source.trim() &&
  Date.parse(signal.availableAt) < row.captured * 1000;
const sides = ['home', 'away'];

function historicalSignals(row, past) {
  const match = row.match;
  const recent = (side) => {
    const id = match[side + 'Id'];
    return past
      .filter(
        ({ match: previous }) => previous.league === match.league && previous[side + 'Id'] === id
      )
      .slice(0, 6);
  };
  const home = recent('home');
  const away = recent('away');
  const meetings = past
    .filter(({ match: previous }) =>
      sides.every((side) => previous[side + 'Id'] === match[side + 'Id'])
    )
    .slice(0, 3);
  const xg = (history) =>
    history
      .map((previous) => {
        const observed = signals.xg?.[previous.match.id];
        if (
          knownBefore(observed, row) &&
          Date.parse(observed.availableAt) >= previous.kickoff * 1000 &&
          sides.every((side) => Number.isFinite(observed[side]) && observed[side] >= 0)
        )
          return observed;
        return null;
      })
      .filter(Boolean);
  const scoreHistory = (side, archived) => {
    const snapshotForm = (match[side + 'Stats']?.recent ?? []).filter((game) => {
      const kickoff = Date.parse(game.date) / 1000;
      return (
        kickoff < row.captured &&
        kickoff > row.captured - 90 * 86400 &&
        sameTeam(game[side], match[side]) &&
        sides.every((team) => Number.isInteger(game[team + 'Score']) && game[team + 'Score'] >= 0)
      );
    });
    return archived.length >= snapshotForm.length ? archived : snapshotForm;
  };
  const homeScores = scoreHistory('home', home);
  const awayScores = scoreHistory('away', away);
  const homeXg = xg(home);
  const awayXg = xg(away);
  const comparableXg = new Set([...homeXg, ...awayXg].map((value) => value.source)).size === 1;
  const absences = signals.absences?.[match.id];
  return {
    opponent: opponentAdjustedGoals(match, past, row.captured),
    venue:
      homeScores.length >= 2 && awayScores.length >= 2
        ? sides.map(
            (side) =>
              (mean(homeScores.map((game) => game[side + 'Score'])) +
                mean(awayScores.map((game) => game[side + 'Score']))) /
              2
          )
        : null,
    meetings:
      meetings.length >= 2
        ? sides.map((side) => mean(meetings.map((previous) => previous[side + 'Score'])))
        : null,
    xg:
      comparableXg && homeXg.length >= 3 && awayXg.length >= 3
        ? sides.map((side) => mean([...homeXg, ...awayXg].map((value) => value[side])))
        : null,
    absences:
      knownBefore(absences, row) &&
      sides.every((side) => Number.isInteger(absences[side]) && absences[side] >= 0)
        ? sides.map((side) => absences[side])
        : null
  };
}

const variants = [
  { name: 'Référence', venue: 0 },
  { name: 'Poisson ajusté aux adversaires · mélange 50 %', opponent: 0.5 },
  { name: 'Poisson ajusté aux adversaires · remplacement', opponent: 1 },
  { name: 'Poisson ajusté aux adversaires + xG', opponent: 1, xg: 0.25 },
  { name: 'Historique domicile/extérieur', venue: 0.25 },
  { name: 'Historique et confrontations', venue: 0.25, meetings: 0.1 },
  { name: 'Historique et xG', venue: 0.25, xg: 0.25 },
  { name: 'Historique et absences confirmées', venue: 0.25, absences: 0.03 },
  {
    name: 'Historique, confrontations, xG et absences',
    venue: 0.25,
    meetings: 0.1,
    xg: 0.25,
    absences: 0.03
  }
];
const dates = [...new Set(rows.map(({ match }) => match.date))].sort();
if (dates.length < 10) throw new Error('Archive insuffisante : au moins dix dates requises');
const validationStart = dates[Math.floor(dates.length * 0.4)];
const testStart = dates[Math.floor(dates.length * 0.7)];
const scored = [];
for (const row of rows) {
  if (row.match.date < validationStart) continue;
  const past = rows
    .filter((previous) => previous.resultSeenAt < row.captured)
    .sort((a, b) => b.kickoff - a.kickoff);
  const features = historicalSignals(row, past);
  const outcome =
    row.homeScore > row.awayScore ? 'home' : row.homeScore < row.awayScore ? 'away' : 'draw';
  const quotedKeys = [...new Set(row.match.realOddsMarkets ?? [])];
  const quotes = quotedKeys.flatMap((key) => {
    const spec = marketSpec(key);
    if (!spec) return [];
    const exclusion = spec.period
      ? 'score de mi-temps requis'
      : !quoteAvailable(row.match, key, row.captured * 1000)
        ? 'cote non admissible au moment du pronostic'
        : null;
    return [
      {
        key,
        odd: row.match.odds[key],
        exclusion,
        outcome: exclusion ? null : scoreOutcome(key, row.homeScore, row.awayScore, spec)
      }
    ];
  });
  const scores = variants.map((variant) => {
    const [homeGoals, awayGoals] = sides.map((side, index) => {
      const base = row.match[side + 'Goals'];
      let goals = base;
      for (const key of ['opponent', 'venue', 'meetings', 'xg'])
        if (features[key] && variant[key]) goals = blend(goals, features[key][index], variant[key]);
      if (features.absences && variant.absences)
        goals *= 1 - variant.absences * Math.min(features.absences[index], 5);
      return goals === base ? base : bounded(goals);
    });
    const { probs } = forecastMatch(
      { ...row.match, homeGoals, awayGoals },
      { includeExtended: true }
    );
    return { ...scoreProbabilities(probs, outcome), probs };
  });
  scored.push({
    date: row.match.date,
    outcome,
    over: Number(row.homeScore + row.awayScore >= 3),
    btts: Number(row.homeScore > 0 && row.awayScore > 0),
    scores,
    quotes,
    features
  });
}
const summarize = (sample, variant) => {
  const bins = Array.from({ length: 10 }, () => 0);
  for (const row of sample)
    for (const key of ['home', 'draw', 'away']) {
      const probability = row.scores[variant].probs[key];
      bins[Math.min(9, Math.floor(probability * 10))] += probability - Number(row.outcome === key);
    }
  return {
    count: sample.length,
    brier: mean(sample.map((row) => row.scores[variant].brier)),
    logLoss: mean(sample.map((row) => row.scores[variant].logLoss)),
    calibrationError: bins.reduce((sum, value) => sum + Math.abs(value), 0) / (3 * sample.length),
    brierOver25: mean(sample.map((row) => (row.scores[variant].probs.over - row.over) ** 2)),
    brierBtts: mean(sample.map((row) => (row.scores[variant].probs.btts - row.btts) ** 2))
  };
};
const validation = scored.filter((row) => row.date < testStart);
const test = scored.filter((row) => row.date >= testStart);
if (!validation.length || !test.length) throw new Error('Découpage chronologique insuffisant');
const eligible = variants
  .map((variant, index) => ({
    index,
    name: variant.name,
    ...summarize(validation, index)
  }))
  .filter(({ index }) =>
    ['opponent', 'venue', 'meetings', 'xg', 'absences'].every(
      (key) => !variants[index][key] || validation.some((row) => row.features[key])
    )
  );
const composite = (item) => (item.brier / 3 + item.brierOver25 + item.brierBtts) / 3;
const selected = eligible.slice().sort((a, b) => composite(a) - composite(b))[0];
function marketBreakdown(sample, candidate) {
  const groups = new Map();
  for (const row of sample)
    for (const quote of row.quotes) {
      const spec = marketSpec(quote.key);
      const group = groups.get(quote.key) ?? {
        count: 0,
        voided: 0,
        scored: 0,
        odds: 0,
        scores: [0, 0],
        excluded: {}
      };
      groups.set(quote.key, group);
      if (quote.exclusion) {
        group.excluded[quote.exclusion] = (group.excluded[quote.exclusion] ?? 0) + 1;
        continue;
      }
      group.count++;
      group.odds += quote.odd;
      if (quote.outcome === 'void') {
        group.voided++;
        continue;
      }
      const probabilities = [0, candidate].map((index) => {
        const { probs } = row.scores[index];
        return spec.dnb ? probs[quote.key] / (1 - probs.draw) : probs[quote.key];
      });
      if (!probabilities.every(Number.isFinite)) continue;
      group.scored++;
      for (const [index, probability] of probabilities.entries())
        group.scores[index] += (probability - Number(quote.outcome === 'won')) ** 2;
    }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, group]) => {
      const spec = marketSpec(key);
      return {
        key,
        label: spec.label,
        family: spec.family,
        manual: Boolean(spec.manual),
        quotes: group.count,
        settled: group.scored,
        refunded: group.voided,
        averageOdds: group.count ? group.odds / group.count : null,
        excluded: group.excluded,
        referenceBrier: group.scored ? group.scores[0] / group.scored : null,
        candidateBrier: group.scored ? group.scores[1] / group.scored : null
      };
    });
}
console.log(
  JSON.stringify(
    {
      validationStart,
      testStart,
      validation: eligible,
      test: {
        reference: summarize(test, 0),
        selected: selected.name,
        result: summarize(test, selected.index)
      },
      quotedMarkets: {
        validation: marketBreakdown(validation, selected.index),
        test: marketBreakdown(test, selected.index)
      },
      coverage: Object.fromEntries(
        ['opponent', 'venue', 'meetings', 'xg', 'absences'].map((key) => [
          key,
          {
            validation: validation.filter((row) => row.features[key]).length,
            test: test.filter((row) => row.features[key]).length
          }
        ])
      )
    },
    null,
    2
  )
);
