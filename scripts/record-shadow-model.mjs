import { readFile, writeFile } from 'node:fs/promises';
import { forecastMatch } from '../src/model/prediction-model.js';
import { marketSpec } from '../src/model/markets.js';
import { opponentAdjustedGoals } from '../src/model/opponent-strength.js';
import { quoteAvailable } from '../src/model/quote-policy.js';

const [fixturesFile, historyFile, output] = process.argv.slice(2);
if (!fixturesFile || !historyFile || !output)
  throw new Error(
    'Usage : node scripts/record-shadow-model.mjs fixtures.json historique.json sortie.json'
  );
const fixtures = JSON.parse(await readFile(fixturesFile, 'utf8'));
const history = JSON.parse(await readFile(historyFile, 'utf8')).rows.filter(
  ({ match }) => !match.knockout && !/coupe|cup|copa|pokal|qualifications/i.test(match.league)
);
const now = Date.now();
const capturedAt = new Date(now).toISOString();
if (!(Date.parse(fixtures.generatedAt) <= now)) throw new Error('Flux de matchs non horodaté');
const matches = [];

for (const match of fixtures.matches) {
  if (
    match.completed ||
    match.voided ||
    match.analysisStatus === 'unavailable' ||
    !(Date.parse(match.kickoff) > now) ||
    ![match.homeGoals, match.awayGoals].every(
      (goals) => Number.isFinite(goals) && goals > 0 && goals <= 10
    )
  )
    continue;
  const keys = [...new Set(match.realOddsMarkets ?? [])].filter(
    (key) => marketSpec(key) && quoteAvailable(match, key, now)
  );
  if (!keys.length) continue;
  const expected = opponentAdjustedGoals(match, history, now / 1000);
  const reference = forecastMatch(match, { includeExtended: true }).probs;
  const candidate = expected
    ? forecastMatch(
        {
          ...match,
          homeGoals: (match.homeGoals + expected[0]) / 2,
          awayGoals: (match.awayGoals + expected[1]) / 2
        },
        { includeExtended: true }
      ).probs
    : reference;
  const markets = keys.flatMap((key) => {
    const dnb = marketSpec(key).dnb;
    const baseline = dnb ? reference[key] / (1 - reference.draw) : reference[key];
    const adjusted = dnb ? candidate[key] / (1 - candidate.draw) : candidate[key];
    if (![baseline, adjusted].every(Number.isFinite)) return [];
    return [{ key, odd: match.odds[key], baseline, candidate: adjusted }];
  });
  if (markets.length)
    matches.push({
      id: match.id,
      kickoff: match.kickoff,
      league: match.league,
      adjusted: Boolean(expected),
      markets
    });
}
await writeFile(
  output,
  JSON.stringify({
    schema: 1,
    candidate: 'opponent-strength-50-v1',
    capturedAt,
    fixtureGeneratedAt: fixtures.generatedAt,
    matches
  })
);
console.log(
  `${matches.length} matchs archivés, dont ${matches.filter((match) => match.adjusted).length} avec ajustement aux adversaires.`
);
