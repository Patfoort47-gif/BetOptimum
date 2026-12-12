import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { portraits } from '../src/matches/player-catalog.js';

const clubs = JSON.parse(
  await readFile(new URL('../config/portrait-roster.json', import.meta.url))
);
const sample = [
  ['113', 'Lecce', 'Italy'],
  ['2697', 'Le Mans', 'France'],
  ['3307', 'Paderborn', 'Germany'],
  ['1538', 'Levante', 'Spain'],
  ['349', 'Bournemouth', 'England']
];
const normalize = (s) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function matchPlayer(name, players) {
  if (!name) return;
  const parts = normalize(name).split(' ');
  const found = Object.entries(players).filter(([, full]) => {
    const tokens = normalize(full).split(' ');
    return (
      tokens.join(' ') === parts.join(' ') ||
      (parts.length > 1 &&
        parts[0].length === 1 &&
        tokens[0].startsWith(parts[0]) &&
        tokens.slice(1).join(' ') === parts.slice(1).join(' '))
    );
  });
  if (found.length === 1) return found[0][0];
}

export async function picture(url) {
  if (!/^https:\/\/media\.api-sports\.io\/football\/players\/[1-9]\d*\.png$/.test(url)) return;
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!res.ok || !res.headers.get('content-type')?.startsWith('image/')) return;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length < 100 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return;
    return createHash('sha256').update(bytes).digest('hex');
  } catch {
    return;
  }
}

async function audit() {
  const key = process.env.API_FOOTBALL_KEY?.trim();
  if (!key) {
    console.log('::error::Secret API_FOOTBALL_KEY absent');
    process.exitCode = 1;
    return;
  }
  let count = 0;
  async function query(route, params) {
    if (count >= 10) throw Error('Limite du diagnostic atteinte');
    if (count++) await wait(8500);
    const res = await fetch(
      'https://v3.football.api-sports.io/' + route + '?' + new URLSearchParams(params),
      { headers: { 'x-apisports-key': key }, redirect: 'error', signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) throw Error('API-Football HTTP ' + res.status);
    const remaining = res.headers.get('x-ratelimit-requests-remaining');
    if (remaining && /^\d+$/.test(remaining))
      console.log('::notice::Quota restant après appel ' + count + ' : ' + remaining);
    const data = await res.json();
    if (Object.keys(data.errors ?? {}).length || !Array.isArray(data.response))
      throw Error(
        'Requête refusée par API-Football (' +
          Object.keys(data.errors ?? {})
            .filter((k) =>
              ['token', 'plan', 'rateLimit', 'requests', 'access', 'key', 'ip', 'limit'].includes(k)
            )
            .join(',') +
          ').'
      );
    return data.response;
  }
  const reports = [];
  const hashes = new Map();
  for (const [id, search, country] of sample) {
    const { club, players } = clubs[id];
    const teams = (await query('teams', { search })).filter(
      ({ team }) =>
        team.country === country &&
        normalize(team.name)
          .replace(/^(afc |sc )/, '')
          .replace(/ 07$/, '') === normalize(search)
    );
    if (teams.length !== 1) {
      console.log('::notice::' + club + ' : club à confirmer');
      continue;
    }
    const [squad] = await query('players/squads', { team: teams[0].team.id });
    if (!squad?.players?.length) {
      console.log('::notice::' + club + ' : aucun effectif disponible');
      continue;
    }
    const matches = squad.players
      .map((p) => ({ id: matchPlayer(p.name, players), photo: p.photo }))
      .filter((p) => p.id);
    const missing = Object.keys(players).filter((k) => !portraits[k]);
    const candidates = [];
    let matched = 0;
    for (const p of matches) {
      if (!missing.includes(p.id) || matches.filter((m) => m.id === p.id).length !== 1) continue;
      matched++;
      const hash = await picture(p.photo);
      if (hash) {
        hashes.set(hash, (hashes.get(hash) ?? 0) + 1);
        candidates.push(hash);
      }
      await wait(400);
    }
    console.log(
      '::notice::' +
        club +
        ' : ' +
        matched +
        ' correspondances sur ' +
        missing.length +
        ' joueurs manquants, ' +
        candidates.length +
        ' PNG téléchargés.'
    );
    reports.push({ club, missing: missing.length, candidates });
  }
  for (const r of reports) {
    const unique = r.candidates.filter((h) => hashes.get(h) === 1).length;
    console.log(
      '::notice::' +
        r.club +
        ' : ' +
        unique +
        ' PNG distincts sur ' +
        r.missing +
        ' joueurs sans portrait local. Contrôle visuel requis.'
    );
  }
  if (!reports.length) throw Error('Aucun effectif comparable');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await audit().catch((error) => {
    console.log(
      '::error::' +
        (/^(Requête refusée|API-Football HTTP|Aucun effectif)/.test(error.message)
          ? error.message
          : 'Échec du diagnostic réseau')
    );
    process.exitCode = 1;
  });
