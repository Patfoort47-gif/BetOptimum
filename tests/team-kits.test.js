import test from 'node:test';
import assert from 'node:assert/strict';
import { teamKitIcon } from '../src/matches/team-kits.js';
test('Serie A : vingt maillots distincts', () => {
  const ids = [
    112, 110, 103, 104, 2572, 111, 4057, 107, 105, 114, 239, 4007, 2925, 3263, 3997, 113, 109, 118,
    17530, 115
  ];
  const icons = ids.map(teamKitIcon);
  assert.equal(new Set(icons).size, 20);
  assert.ok(icons.every((icon) => icon.includes('aria-hidden="true"')));
  assert.equal(teamKitIcon('111'), teamKitIcon(111));
});
test('Les maillots des championnats et des coupes sont associés au club', () => {
  for (const id of [132, 160, 382, 83, 175, 2250, 256, 393, 134120, 176]) {
    const icon = teamKitIcon(id);
    assert.match(icon, /class="team-kit"/);
    assert.equal(icon, teamKitIcon(String(id)));
    assert.doesNotMatch(icon, /undefined/);
  }
  assert.match(teamKitIcon(359), /fill="#ffffff"/);
  assert.notEqual(teamKitIcon(359), teamKitIcon(360));
});
test('Un identifiant inconnu conserve le maillot neutre sans injecter de texte', () => {
  assert.match(teamKitIcon(undefined), /team-kit neutral/);
  assert.equal(teamKitIcon('<script>'), teamKitIcon(undefined));
});
