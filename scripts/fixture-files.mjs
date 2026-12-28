import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { oldestOffer } from '../src/core/data-freshness.js';
import { selectionBookmakerCount } from '../src/model/quote-policy.js';
export function addQuoteMetadata(match, offers) {
  const keys = match.realOddsMarkets ?? [];
  if (!keys.length) return;
  const full = { ...match, bookmakerOffers: offers };
  match.oddsUpdatedByMarket = Object.fromEntries(
    keys.map((key) => [key, oldestOffer(offers, key)])
  );
  match.oddsBookmakerCounts = Object.fromEntries(
    keys.map((key) => [key, selectionBookmakerCount(full, key)])
  );
}
const compact = (value) => `${JSON.stringify(value)}\n`;
const smallLogo = (url) => {
  if (typeof url !== 'string') return url;
  const source = url.split('?')[0].replace('/96-dark/', '/500-dark/').replace('/96/', '/500/');
  return `${source}?h=96&w=96`;
};
// Une réponse vide est valide uniquement si le fournisseur renvoie le tableau attendu.
export async function fetchScoreboard(url, userAgent, fetcher = fetch) {
  const response = await fetcher(url, {
    headers: { 'User-Agent': userAgent },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`ESPN : HTTP ${response.status} (${url})`);
  const data = await response.json();
  if (!Array.isArray(data?.events)) throw new Error(`ESPN : réponse invalide (${url})`);
  return data;
}

const validDate = (date) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().startsWith(date);
};
const validScore = (score) => Number.isInteger(score) && score >= 0;

export function validateFixtureIndex(data) {
  if (
    !Array.isArray(data?.matches) ||
    !Array.isArray(data.settlements) ||
    !Number.isFinite(Date.parse(data.generatedAt))
  )
    throw new Error('Index du calendrier invalide');
  for (const [entries, label] of [
    [data.matches, 'Match'],
    [data.settlements, 'Résultat']
  ]) {
    const ids = new Set();
    for (const entry of entries) {
      if (
        !/^[a-zA-Z0-9_-]+$/.test(entry?.id ?? '') ||
        ids.has(entry.id) ||
        !validDate(entry.date) ||
        (entries === data.matches && (!entry.home || !entry.away || !entry.league)) ||
        (!entry.voided &&
          entry.completed &&
          (!validScore(entry.homeScore) || !validScore(entry.awayScore)))
      )
        throw new Error(`${label} invalide ou dupliqué : ${entry?.id ?? '?'}`);
      ids.add(entry.id);
    }
  }
}

export function splitFixtures(data) {
  const offersByDate = {};
  const matches = (data.matches ?? []).map((match) => {
    const { bookmakerOffers, ...light } = match;
    if (bookmakerOffers?.length) {
      addQuoteMetadata(light, bookmakerOffers);
      offersByDate[match.date] ??= {};
      offersByDate[match.date][match.id] = bookmakerOffers;
    }
    for (const key of ['homeLogo', 'awayLogo', 'leagueLogo', 'leagueLogoDark'])
      light[key] = smallLogo(light[key]);
    return light;
  });
  return { index: { ...data, matches }, offersByDate };
}
export async function writeFixtureIndex(data, file = 'data/fixtures.json') {
  validateFixtureIndex(data);
  await writeFile(file, compact(data));
  return Buffer.byteLength(compact(data));
}
export async function publishFixtures(
  data,
  { file = 'data/fixtures.json', offersDir = 'data/offers' } = {}
) {
  const { index, offersByDate } = splitFixtures(data);
  validateFixtureIndex(index);
  await rm(offersDir, { recursive: true, force: true });
  await mkdir(offersDir, { recursive: true });
  for (const [date, matches] of Object.entries(offersByDate))
    await writeFile(
      `${offersDir}/${date}.json`,
      compact({ generatedAt: data.generatedAt ?? null, matches })
    );
  return {
    indexBytes: await writeFixtureIndex(index, file),
    offerFiles: Object.keys(offersByDate).length
  };
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const data = JSON.parse(await readFile('data/fixtures.json', 'utf8')),
    before = Buffer.byteLength(JSON.stringify(data)),
    result = await publishFixtures(data);
  console.log(
    JSON.stringify({ before, indexBytes: result.indexBytes, offerFiles: result.offerFiles })
  );
}
