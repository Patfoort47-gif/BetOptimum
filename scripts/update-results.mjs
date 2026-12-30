import { updateForecasts } from './seo/snapshots.mjs';
import {
  publishedEvidence,
  espnSchedule,
  recordMatchPrediction,
  retainLegacyPrediction
} from './prediction-audit.mjs';
import { readFile } from 'node:fs/promises';
import { enrichHalfTimeResults, RESULT_SLUGS } from './h1-results.mjs';
import {
  applyMatchResult,
  mergeResults,
  officialResult,
  reconcilePredictions,
  writeArchive
} from './historical-settlement.mjs';
import { fetchScoreboard, validateFixtureIndex } from './fixture-files.mjs';

const now = new Date();
const observedAt = now.toISOString();
const dayAt = (offset) => {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};
const requestedDays = process.argv.slice(2);
if (
  requestedDays.some((day) => {
    const date = new Date(day);
    return (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(+date) ||
      date.toISOString().slice(0, 10) !== day ||
      day > dayAt(0)
    );
  })
)
  throw new Error('Dates de reprise attendues au format AAAA-MM-JJ, au plus tard aujourd’hui.');

const fixtureFile = 'data/fixtures.json';
const historyFile = 'data/predictions-history.json';
const data = JSON.parse(await readFile(fixtureFile, 'utf8'));
const history = JSON.parse(await readFile(historyFile, 'utf8'));
if (!Array.isArray(history)) throw new Error('Archive de pronostics invalide.');

const days = requestedDays.length
  ? [...new Set(requestedDays)].sort()
  : Array.from({ length: 4 }, (_, index) => dayAt(index - 3));
const observations = new Map();
const schedules = new Map();
for (const [league, slug] of Object.entries(RESULT_SLUGS)) {
  for (const day of days) {
    const payload = await fetchScoreboard(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${day.replaceAll('-', '')}&limit=100`,
      'PronoSafe-Results/1.0'
    );
    for (const event of payload.events) {
      if (/^\d+$/.test(String(event.id))) schedules.set(`espn-${event.id}`, espnSchedule(event));
      const result = officialResult(event, league);
      if (result) observations.set(result.id, result);
    }
  }
}
const results = [...observations.values()];
if (process.env.PROPLINE_H1_ENABLED === 'true') {
  console.info(
    'Résultats H1 :',
    JSON.stringify(await enrichHalfTimeResults(results, data.settlements ?? [], { now: +now }))
  );
}
data.settlements = mergeResults(data.settlements ?? [], results, observedAt);
const byId = new Map(data.settlements.map((result) => [result.id, result]));
const fixtureIds = new Set();
const eligible = [];
const published = new Map();
for (const match of data.matches ?? []) {
  fixtureIds.add(match.id);
  if (!match.completed && !match.voided) await retainLegacyPrediction(match, Date.now());
  applyMatchResult(match, byId.get(match.id));
  const journal = await recordMatchPrediction(match, match, {
    schedule: schedules.get(match.id),
    now: Date.now()
  });
  if (
    journal &&
    !journal.snapshot.legacy &&
    journal.events.some((event) => event.type === 'publication')
  )
    published.set(match.id, publishedEvidence(journal));
  if (
    !journal ||
    journal.snapshot.legacy ||
    journal.events.some((event) => event.type === 'publication')
  )
    eligible.push(match);
}
for (const [id, schedule] of schedules) {
  if (!fixtureIds.has(id)) await recordMatchPrediction({ id }, null, { schedule, now: Date.now() });
}
const archive = reconcilePredictions(history, eligible, data.settlements, observedAt, published);
data.scoresUpdatedAt = observedAt;
data.coverage = { ...data.coverage, settlements: data.settlements.length };
validateFixtureIndex(data);
await writeArchive(fixtureFile, data);
await writeArchive(historyFile, archive);
await updateForecasts(data);
console.log(`${results.length} observations, ${data.settlements.length} matchs dans le registre.`);
