import test from 'node:test';
import assert from 'node:assert/strict';
import { playerPortrait } from '../src/matches/details.js';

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
  assert.doesNotMatch(playerPortrait({ athlete: { id: '999999999' } }), /data-local-portrait/);
  assert.match(
    playerPortrait({ athleteId: 250166 }),
    /data-local-portrait="\.\/portraits\/250166\.webp"/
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
