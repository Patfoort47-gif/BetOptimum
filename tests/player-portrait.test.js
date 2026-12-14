import test from 'node:test';
import assert from 'node:assert/strict';
import { formationRows, playerFace, playerPortrait } from '../src/matches/details.js';

const portrait = 'https://a.espncdn.com/i/headshots/soccer/players/full/250166.png';

test('Compo : cherche le portrait via l’identifiant ESPN quand la photo manque', () => {
  const html = playerPortrait({ athlete: { id: '250166' } });
  assert.ok(html.includes(`src="${portrait}"`));
  assert.doesNotMatch(html, /data-portrait-fallback/);
  assert.equal(playerPortrait({ athleteId: 250166 }), html);
  assert.equal(playerPortrait({ athlete: { id: 250166, headshot: { href: portrait } } }), html);
});

test('Compo : conserve la photo fournie et prépare un seul repli distinct', () => {
  const photo = 'https://a1.espncdn.com/player.png';
  const html = playerPortrait({ athlete: { id: 250166, headshot: { href: photo } } });
  assert.ok(html.includes(`src="${photo}"`));
  assert.ok(html.includes(`data-portrait-fallback="${portrait}"`));
});

test('Compo : sans identifiant joueur fiable ni URL autorisée, conserve les initiales', () => {
  assert.equal(
    playerPortrait({ id: 42, athlete: { id: '../42', photo: 'https://example.org/a.png' } }),
    ''
  );
  assert.equal(playerPortrait({}), '');
});

import { portraits } from '../src/matches/player-catalog.js';
import { readFileSync } from 'node:fs';

test('Compo : le catalogue local utilise uniquement les identifiants ESPN vérifiés', () => {
  assert.doesNotMatch(playerPortrait({ athlete: { id: '999999999' } }), /data-alternate-portrait/);
  assert.match(
    playerPortrait({ athleteId: 250166 }, portraits),
    /src="\.\/portraits\/250166\.webp"/
  );
  for (const [id, credit] of Object.entries(portraits)) {
    assert.match(id, /^[1-9]\d{0,14}$/);
    assert.ok(credit.name && credit.artist && credit.license);
    assert.equal(new URL(credit.source).origin, 'https://commons.wikimedia.org');
    if (credit.license !== 'Public domain')
      assert.equal(new URL(credit.licenseUrl).origin, 'https://creativecommons.org');
    const file = readFileSync(new URL('../portraits/' + id + '.webp', import.meta.url));
    assert.equal(file.toString('ascii', 8, 12), 'WEBP');
  }
});

test('Compo : priorité à la photo explicite puis au WebP local avant le CDN déduit', () => {
  const local = './portraits/250166.webp';
  const player = { athlete: { id: 250166 } };
  const html = playerPortrait(player, portraits);
  assert.ok(html.includes(`src="${local}"`));
  assert.ok(html.includes(`data-portrait-fallback="${portrait}"`));
  assert.doesNotMatch(html, /data-alternate-portrait/);
  player.athlete.headshot = 'https://a.espncdn.com/explicit.png';
  const explicit = playerPortrait(player, portraits);
  assert.ok(explicit.includes('src="https://a.espncdn.com/explicit.png"'));
  assert.ok(explicit.includes(`data-alternate-portrait="${local}"`));
  assert.ok(explicit.includes(`data-portrait-fallback="${portrait}"`));
});

test('Compo : au moins un portrait vérifié par effectif des cinq championnats', () => {
  const clubs = JSON.parse(
    readFileSync(new URL('../config/portrait-roster.json', import.meta.url))
  );
  for (const [league, size] of Object.entries({
    'fra.1': 18,
    'eng.1': 20,
    'esp.1': 20,
    'ita.1': 20,
    'ger.1': 18
  })) {
    const group = Object.values(clubs).filter((club) => club.league === league);
    assert.equal(group.length, size, league);
    for (const club of group) {
      const ids = Object.keys(club.players);
      assert.ok(ids.length >= 11, club.club);
      assert.ok(
        ids.some((id) => Object.hasOwn(portraits, id)),
        club.club
      );
    }
  }
});

test('Compo : les postes et le schéma distinguent les latéraux, centraux et milieux', () => {
  const players = ['G', 'CD-L', 'CD-R', 'LB', 'RB', 'AM', 'LM', 'RM', 'F', 'AM-L', 'AM-R'].map(
    (abbreviation) => ({ position: { abbreviation } })
  );
  const rows = formationRows(players, '4-2-3-1');
  assert.deepEqual(
    rows.map((row) => row.map((p) => p.position.abbreviation)),
    [['G'], ['LB', 'CD-L', 'CD-R', 'RB'], ['LM', 'RM'], ['AM-L', 'AM', 'AM-R'], ['F']]
  );
  assert.equal(formationRows(players.slice(0, 8), '4-2-3-1').flat().length, 8);
});

test('Compo : en 3-5-2, les pistons restent devant les trois centraux', () => {
  const players = ['G', 'RWB', 'LWB', 'CD-L', 'CD-R', 'CD', 'CM', 'CM', 'CM', 'F', 'F'].map(
    (abbreviation) => ({ position: { abbreviation } })
  );
  const rows = formationRows(players, '3-5-2');
  assert.deepEqual(
    rows[1].map((p) => p.position.abbreviation),
    ['CD-L', 'CD', 'CD-R']
  );
  assert.deepEqual(
    rows[2].map((p) => p.position.abbreviation),
    ['LWB', 'CM', 'CM', 'CM', 'RWB']
  );
});

test('Listes : même portrait que sur le terrain et initiales si la photo manque', () => {
  const player = { athlete: { id: 250166, displayName: 'Kylian Mbappé' } };
  const face = playerFace(player, portraits);
  assert.ok(face.includes(playerPortrait(player, portraits)));
  assert.match(face, />KM<img/);
  const missing = playerFace({ athlete: { displayName: '<test> Nom' } });
  assert.match(missing, /&lt;N/);
  assert.doesNotMatch(missing, /<img|<test>/);
});
