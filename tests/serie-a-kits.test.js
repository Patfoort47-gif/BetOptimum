import test from 'node:test';
import assert from 'node:assert/strict';
import { serieAIcon } from '../src/matches/serie-a-kits.js';
test('Serie A : vingt maillots distincts et repli pour les autres équipes', () => {
  const ids = [
    112, 110, 103, 104, 2572, 111, 4057, 107, 105, 114, 239, 4007, 2925, 3263, 3997, 113, 109, 118,
    17530, 115
  ];
  const icons = ids.map(serieAIcon);
  assert.equal(new Set(icons).size, 20);
  assert.ok(icons.every((icon) => icon.includes('aria-hidden="true"')));
  assert.equal(serieAIcon('111'), serieAIcon(111));
  assert.equal(serieAIcon(undefined), '');
  assert.equal(serieAIcon('393'), '');
});
