import test from 'node:test';
import assert from 'node:assert/strict';
import { captureForecasts } from '../scripts/seo/snapshots.mjs';
import { seoPages } from '../scripts/seo/pages.mjs';
import { renderPage } from '../scripts/seo/render.mjs';
import { normalizeStandings } from '../scripts/seo/standings.mjs';

const before = '2026-12-07T10:00:00Z';
const match = {
  id: 'espn-42',
  date: '2026-12-07',
  kickoff: '2026-12-07T19:00:00Z',
  home: 'Équipe <1>',
  away: 'Équipe 2',
  homeId: '10',
  awayId: '20',
  league: 'Ligue 1',
  featured: true,
  analysisStatus: 'ready',
  statsSource: 'ESPN',
  homeGoals: 1.6,
  awayGoals: 0.9,
  homeStats: { sample: 3, avgScored: 1.3, avgConceded: 0.9, source: 'ESPN' },
  awayStats: { sample: 3, avgScored: 1.1, avgConceded: 1.2, source: 'ESPN' }
};
const feed = (item) => ({ matches: [item], generatedAt: before });

test('capture horodatée pré-match et URL conservée malgré un changement de libellé et de paramètres', () => {
  const [snapshot] = captureForecasts([], feed(match), before);
  assert.match(snapshot.path, /equipe-1-equipe-2-espn-42/);
  const { home, draw, away, over } = snapshot.probabilities;
  assert.ok(Math.abs(home + draw + away - 1) < 1e-10);
  assert.ok(over > 0 && over < 1);
  const revised = { ...match, home: 'Nouveau libellé', homeGoals: 3.2 };
  assert.deepEqual(captureForecasts([snapshot], feed(revised), '2026-12-07T12:00:00Z'), [snapshot]);
  const result = { ...revised, completed: true, homeScore: 0, awayScore: 2 };
  const [archived] = captureForecasts([snapshot], feed(result));
  assert.deepEqual(archived, {
    ...snapshot,
    result: { completed: true, homeScore: 0, awayScore: 2 }
  });
  const page = seoPages(feed(result), [archived], [], Date.parse('2026-12-08')).find(
    (p) => p.path === snapshot.path
  );
  assert.equal(page.index, true);
  const html = renderPage(page);
  const schemas = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map(
    ([, json]) => JSON.parse(json)
  );
  assert.deepEqual(
    schemas.map((schema) => schema['@type']),
    ['BreadcrumbList', 'Article']
  );
  assert.equal(schemas[1].headline, page.title);
  assert.equal(schemas[1].description, page.description);
  assert.equal(schemas[1].mainEntityOfPage, 'https://pronosafe.fr' + page.path);
  assert.match(html, /Score final ESPN : 0 – 2/);
  assert.doesNotMatch(html, /Équipe <1>/);
  assert.match(html, /Équipe &lt;1&gt;/);
});

test('pas de rétrocalcul ni d’indexation sans données avant le coup d’envoi', () => {
  for (const item of [match, { ...match, completed: true }, { ...match, homeStats: { sample: 1 } }])
    assert.deepEqual(captureForecasts([], feed(item), match.kickoff), []);
  const sparse = { ...match, homeStats: { sample: 1 } };
  assert.deepEqual(captureForecasts([], feed(sparse), before), []);
  const page = seoPages(feed(sparse), [], [], Date.parse(before)).find((p) =>
    p.path.endsWith('-espn-42/')
  );
  assert.equal(page.index, false);
  assert.match(renderPage(page), /noindex,follow/);
  assert.match(renderPage(page), /Probabilités d’avant-match indisponibles/);
});

test('un classement ESPN conserve le rang et les valeurs manquantes', () => {
  const stand = normalizeStandings({
    standings: {
      entries: [
        { team: { id: '42', displayName: 'Équipe' }, stats: [{ name: 'rank', value: 2 }] },
        { team: { id: '43', displayName: 'Équipe sans rang' }, stats: [] }
      ]
    }
  });
  assert.deepEqual(stand, [{ name: '', rows: [{ id: '42', name: 'Équipe', rank: 2 }] }]);
});
