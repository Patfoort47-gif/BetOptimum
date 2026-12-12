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
