import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cutouts } from '../src/matches/thesportsdb-photos.js';
import { playerPortrait } from '../src/matches/details.js';
import { portraits } from '../src/matches/player-catalog.js';
import { apiPhotos } from '../src/matches/api-player-photos.js';

test('TheSportsDB : 159 portraits distincts avec repli ESPN et sans référent', () => {
  const roster = JSON.parse(
    readFileSync(new URL('../config/portrait-roster.json', import.meta.url))
  );
  const ids = new Set(Object.values(roster).flatMap((team) => Object.keys(team.players)));
  assert.equal(Object.keys(cutouts).length, 159);
  assert.equal(new Set(Object.values(cutouts)).size, 159);
  for (const [id, file] of Object.entries(cutouts)) {
    assert.match(id, /^[1-9]\d{0,14}$/);
    assert.match(file, /^[a-zA-Z0-9_-]+\.(png|webp)$/);
    if (!ids.has(id) || portraits[id] || apiPhotos[id]) continue;
    const url = `https://r2.thesportsdb.com/images/media/player/cutout/${file}`;
    const html = playerPortrait({ athlete: { id } }, portraits);
    assert.ok(html.includes(`src="${url}"`));
    assert.ok(html.includes('referrerpolicy="no-referrer"'));
    assert.ok(
      html.includes(
        `data-portrait-fallback="https://a.espncdn.com/i/headshots/soccer/players/full/${id}.png"`
      )
    );
    const explicit = playerPortrait(
      { athlete: { id, headshot: 'https://a.espncdn.com/explicit.png' } },
      portraits
    );
    assert.ok(explicit.includes('src="https://a.espncdn.com/explicit.png"'));
    assert.ok(explicit.includes(`data-alternate-portrait="${url}"`));
    assert.ok(
      playerPortrait({ athleteId: id }, { [id]: {} }).includes(`src="./portraits/${id}.webp"`)
    );
  }
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /img-src [^;]*https:\/\/r2\.thesportsdb\.com /);
});
