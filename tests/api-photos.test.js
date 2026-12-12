import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  matchPlayer,
  linkSquad,
  mergePhotos,
  picture,
  selectClub
} from '../scripts/collect-api-portraits.mjs';
import { apiPhotos } from '../src/matches/api-player-photos.js';
import { portraits } from '../src/matches/player-catalog.js';
import { playerPortrait } from '../src/matches/details.js';

const clubs = JSON.parse(readFileSync(new URL('../config/portrait-roster.json', import.meta.url)));
test('API-Football : rejeter les homonymes, les doublons et les mauvais effectifs', () => {
  assert.equal(matchPlayer('A. Perez', { 1: 'Alex Pérez' }), '1');
  assert.equal(matchPlayer('A. Perez', { 1: 'Alex Pérez', 2: 'Alain Pérez' }), undefined);
  assert.equal(
    selectClub(
      [{ team: { id: 5, country: 'Germany', name: 'SC Paderborn 07' } }],
      'Paderborn',
      'Germany'
    ),
    5
  );
  const team = Object.entries(clubs['113'].players).map(([id, name]) => ({ name, id: Number(id) }));
  assert.equal(linkSquad(team.slice(0, 3), clubs['113'].players).length, 0);
  assert.equal(linkSquad(team.concat(team), clubs['113'].players).length, 0);
  assert.ok(linkSquad(team, clubs['113'].players).length >= 10);
  const [one, two] = Object.keys(clubs['113'].players).filter((k) => !portraits[k]);
  const row = { id: '113', espn: one, remote: 100, hash: 'abcde'.repeat(4) };
  assert.deepEqual(mergePhotos({}, [row, { ...row, espn: two, remote: 101 }]), {});
  assert.deepEqual(mergePhotos({ [one]: 101 }, [row]), { [one]: 101 });
  assert.throws(() => mergePhotos({}, [{ ...row, remote: '../x' }]));
});
test('API-Football : ne jamais transmettre de clé au serveur des portraits', async (t) => {
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests++;
    assert.equal(options.headers, undefined);
    return new Response('error', { status: 404 });
  });
  await picture('https://example.com/1.png');
  await picture('https://media.api-sports.io/football/players/123.png');
  assert.equal(requests, 1);
});
test('API-Football : catalogue sans doublon et repli ESPN pour les photos inaccessibles', () => {
  const ids = Object.keys(apiPhotos);
  assert.ok(ids.length);
  assert.equal(new Set(Object.values(apiPhotos)).size, ids.length);
  const valid = new Set(Object.values(clubs).flatMap((c) => Object.keys(c.players)));
  for (const id of ids) {
    assert.ok(valid.has(id) && !portraits[id]);
    const player = { athlete: { id } };
    const url = 'https://media.api-sports.io/football/players/' + apiPhotos[id] + '.png';
    const html = playerPortrait(player, portraits);
    assert.ok(html.includes('src="' + url + '"'));
    assert.ok(html.includes('referrerpolicy="no-referrer"'));
    assert.ok(
      html.includes(
        'data-portrait-fallback="https://a.espncdn.com/i/headshots/soccer/players/full/' +
          id +
          '.png"'
      )
    );
    player.athlete.headshot = 'https://a.espncdn.com/a.png';
    assert.ok(playerPortrait(player, portraits).includes('data-alternate-portrait="' + url + '"'));
  }
});
