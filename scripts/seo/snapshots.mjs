import { readFile, writeFile } from 'node:fs/promises';
import { forecastMatch } from '../../src/model/prediction-model.js';
import { competitions } from './content.mjs';

export const slug = (name) =>
  name
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const matchPath = (m) => `/analyses/${slug(m.home)}-${slug(m.away)}-${m.id}/`;
export const hasScore = (m) =>
  m.completed &&
  !m.voided &&
  [m.homeScore, m.awayScore].every((n) => Number.isInteger(n) && n >= 0);
const validProbability = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
const leagues = new Set(competitions.map(([name]) => name));

export function captureForecasts(archive, fixtures, capturedAt) {
  const forecasts = new Map(archive.map((entry) => [entry.id, entry]));
  const time = Date.parse(capturedAt);
  for (const match of fixtures.matches) {
    if (
      forecasts.has(match.id) ||
      !/^espn-\d+$/.test(match.id) ||
      !leagues.has(match.league) ||
      ![match.home, match.away].every((name) => typeof name === 'string' && name.trim()) ||
      match.completed ||
      match.voided ||
      !(time < Date.parse(match.kickoff)) ||
      !(match.featured || match.priority >= 70) ||
      match.analysisStatus !== 'ready' ||
      !match.statsSource ||
      ![match.homeStats, match.awayStats].every(
        (s) =>
          s?.sample >= 3 && [s.avgScored, s.avgConceded].every((n) => Number.isFinite(n) && n >= 0)
      ) ||
      ![match.homeGoals, match.awayGoals].every((n) => Number.isFinite(n) && n > 0 && n <= 10)
    )
      continue;
    const { probs } = forecastMatch(match);
    const probabilities = Object.fromEntries(
      ['home', 'draw', 'away', 'over', 'btts'].flatMap((key) => {
        const value = probs[key];
        return validProbability(value) ? [[key, value]] : [];
      })
    );
    if (!['home', 'draw', 'away'].every((key) => key in probabilities)) continue;
    const {
      id,
      home,
      away,
      homeId,
      awayId,
      league,
      kickoff,
      date,
      homeGoals,
      awayGoals,
      statsSource
    } = match;
    forecasts.set(id, {
      id,
      path: matchPath(match),
      home,
      away,
      homeId,
      awayId,
      league,
      kickoff,
      date,
      homeGoals,
      awayGoals,
      statsSource,
      homeStats: match.homeStats,
      awayStats: match.awayStats,
      neutralSite: Boolean(match.neutralSite),
      capturedAt,
      probabilities
    });
  }
  for (const match of [...(fixtures.settlements ?? []), ...fixtures.matches]) {
    const forecast = forecasts.get(match.id);
    if (!forecast || (!hasScore(match) && !match.voided)) continue;
    const result = match.voided
      ? { voided: true }
      : {
          completed: true,
          homeScore: match.homeScore,
          awayScore: match.awayScore
        };
    if (
      forecast.result &&
      ['voided', 'completed', 'homeScore', 'awayScore'].every(
        (key) => forecast.result[key] === result[key]
      )
    )
      continue;
    const verifiedAt = match.periodScores?.verifiedAt ?? fixtures.scoresUpdatedAt;
    forecasts.set(match.id, {
      ...forecast,
      result: {
        ...result,
        ...(Number.isFinite(Date.parse(verifiedAt)) ? { verifiedAt } : {})
      }
    });
  }
  return [...forecasts.values()];
}

const archiveFile = new URL('../../data/seo-forecasts.json', import.meta.url);

export async function readForecasts() {
  return JSON.parse(
    await readFile(archiveFile, 'utf8').catch((error) => {
      if (error.code !== 'ENOENT') throw error;
      return '[]';
    })
  );
}

export async function updateForecasts(fixtures, capturedAt) {
  const archive = await readForecasts();
  const updated = captureForecasts(archive, fixtures, capturedAt);
  if (JSON.stringify(archive) !== JSON.stringify(updated))
    await writeFile(archiveFile, JSON.stringify(updated) + '\n');
}
