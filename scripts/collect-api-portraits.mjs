import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { portraits } from '../src/matches/player-catalog.js';

const clubs = JSON.parse(
  await readFile(new URL('../config/portrait-roster.json', import.meta.url))
);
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
  if (!parts[0] || (parts[0].length === 1 && parts.length === 1)) return;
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
    if (bytes.length < 2500 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return;
    return createHash('sha256').update(bytes).digest('hex');
  } catch {
    return;
  }
}

const ids = JSON.parse(
  await readFile(new URL('../config/api-football-teams.json', import.meta.url))
);
export function linkSquad(squad, players) {
  const matches = squad
    .map((p) => ({ id: matchPlayer(p.name, players), remote: p.id, photo: p.photo }))
    .filter((p) => p.id && Number.isSafeInteger(p.remote) && p.remote > 0);
  const unique = matches.filter(
    (p) => matches.filter((m) => p.id === m.id || p.remote === m.remote).length === 1
  );
  // Plusieurs joueurs doivent confirmer le club, indépendamment de la correspondance des noms de clubs.
  return unique.length >= Math.max(6, Object.keys(players).length * 0.25) ? unique : [];
}

const countries = {
  'fra.1': 'France',
  'esp.1': 'Spain',
  'ger.1': 'Germany',
  'ita.1': 'Italy',
  'eng.1': 'England'
};
const aliases = {
  87: 'Racing Santander',
  90: 'Deportivo La Coruna',
  99: 'Malaga',
  10388: 'Elversberg',
  3307: 'Paderborn',
  2697: 'Le Mans',
  268: 'Monchengladbach',
  122: 'Koln'
};

export function selectClub(teams, search, country) {
  const short = (name) =>
    normalize(name)
      .replace(/^(afc |sc |sv |fc )/, '')
      .replace(/ (cf|fc|07)$/, '');
  const eligible = teams.filter(
    ({ team }) => team.country === country && !team.national && short(team.name) === short(search)
  );
  return eligible.length === 1 ? eligible[0].team.id : null;
}

export function mergePhotos(existing, rows) {
  const result = { ...existing };
  const used = new Set(Object.values(existing));
  const counts = new Map();
  for (const row of rows)
    for (const key of [row.hash, 'remote' + row.remote, 'espn' + row.espn])
      counts.set(key, (counts.get(key) || 0) + 1);
  for (const { id, espn, remote, hash } of rows) {
    if (
      !Object.hasOwn(clubs[id]?.players ?? {}, espn) ||
      !/^[1-9]\d{0,14}$/.test(espn) ||
      !Number.isSafeInteger(remote) ||
      remote <= 0 ||
      !/^[0-9a-f]{20,64}$/.test(hash)
    )
      throw Error('Correspondance invalide');
    if (portraits[espn] || result[espn] || used.has(remote)) continue;
    if (
      counts.get(hash) === 1 &&
      counts.get('espn' + espn) === 1 &&
      counts.get('remote' + remote) === 1
    )
      result[espn] = remote;
  }
  return result;
}
export async function savePhotos(photos) {
  await writeFile(
    new URL('../src/matches/api-player-photos.js', import.meta.url),
    '// Identifiant ESPN vers identifiant API-Football.\n// prettier-ignore\nexport const apiPhotos = ' +
      JSON.stringify(photos, null, 2) +
      ';\n'
  );
}

async function collect() {
  const key = process.env.API_FOOTBALL_KEY?.trim();
  if (!key) throw Error('Secret manquant');
  async function request(path) {
    const res = await fetch('https://v3.football.api-sports.io/' + path, {
      headers: { 'x-apisports-key': key },
      redirect: 'error',
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const data = await res.json();
    if (Object.keys(data.errors ?? {}).length) throw Error('Requête refusée');
    return data.response;
  }
  const status = await request('status');
  const budget = Math.min(
    process.argv.includes('--append') ? 10 : 96,
    Number(status.requests.limit_day) - Number(status.requests.current)
  );
  if (!Number.isInteger(budget) || budget <= 0) throw Error('Quota indisponible');
  const coverage = (id) =>
    Object.keys(clubs[id].players).filter((k) => portraits[k]).length /
    Object.keys(clubs[id].players).length;
  const order = Object.keys(ids).sort((a, b) => coverage(a) - coverage(b));
  const append = process.argv.includes('--append');
  const existing = append ? (await import('../src/matches/api-player-photos.js')).apiPhotos : {};
  const selected = append
    ? order.filter((id) => !Object.keys(clubs[id].players).some((k) => existing[k]))
    : process.env.CLUB_IDS
      ? process.env.CLUB_IDS.split(',').filter((id) => Object.hasOwn(ids, id))
      : order;
  if (!selected.length) return;
  const queue = [];
  let last = 0,
    calls = 0;
  async function limited(path) {
    if (calls >= budget) throw Error('Quota épuisé');
    await wait(Math.max(0, last + 8200 - Date.now()));
    calls++;
    last = Date.now();
    return request(path);
  }
  const candidates = [];
  const work = async (id, matched) => {
    for (const { id: espn, remote, photo } of matched) {
      if (
        portraits[espn] ||
        photo !== 'https://media.api-sports.io/football/players/' + remote + '.png'
      )
        continue;
      const hash = await picture(photo);
      if (hash) candidates.push({ id, espn, remote, hash });
      await wait(450);
    }
  };
  let downloads = Promise.resolve();
  for (const id of selected.slice(0, budget)) {
    try {
      let teamId = ids[id];
      if (!teamId) {
        const search = aliases[id] || clubs[id].club;
        const teams = await limited('teams?search=' + encodeURIComponent(search));
        teamId = selectClub(teams, search, countries[clubs[id].league]);
        if (!teamId) {
          console.log('Club à confirmer', id);
          continue;
        }
      }
      const [squad] = await limited('players/squads?team=' + teamId);
      const matched = linkSquad(squad?.players ?? [], clubs[id].players);
      console.log('CLUB', id, teamId, matched.length);
      if (!matched.length) continue;
      downloads = downloads.then(() => work(id, matched));
      queue.push(id);
    } catch {
      console.log('STOP', id);
      break;
    }
  }
  await downloads;
  if (append) {
    const updated = mergePhotos(existing, candidates);
    if (Object.keys(updated).length > Object.keys(existing).length) await savePhotos(updated);
  }
  const counts = new Map();
  for (const { hash } of candidates) counts.set(hash, (counts.get(hash) || 0) + 1);
  for (const id of queue) {
    const pairs = candidates.filter((p) => p.id === id && counts.get(p.hash) === 1);
    console.log(
      'MAP',
      id,
      JSON.stringify(pairs.map((p) => [p.espn, p.remote, p.hash.slice(0, 20)]))
    );
  }
  console.log('END', queue.length, candidates.length);
  if (!queue.length) throw Error('Aucun effectif vérifié');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await collect();
