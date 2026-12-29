import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { preparePages } from '../scripts/prepare-pages.mjs';
import { audit } from '../scripts/audit-pages.mjs';
import { escapeHtml } from '../src/core/html.js';
const base = 'https://pronosafe.fr/';
test('SEO PronoSafe présent dans le HTML initial et cohérent avec le canonique', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8'),
    meta = (key, attr = 'name') =>
      html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1],
    title = html.match(/<title>([^<]+)<\/title>/)[1];
  assert.match(title, /^Pronostics football gratuits et statistiques/);
  assert.equal(meta('og:title', 'property'), title);
  assert.equal(meta('twitter:title'), title);
  assert.equal(meta('description'), meta('og:description', 'property'));
  assert.equal(meta('twitter:description'), meta('description'));
  assert.match(html, new RegExp(`<link rel="canonical" href="${base}">`));
  assert.equal(meta('og:url', 'property'), base);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), meta('og:image', 'property'));
  const structuredData = Array.from(
    html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g),
    ([, json]) => JSON.parse(json)
  );
  const website = structuredData.find((entry) => entry['@type'] === 'WebSite');
  assert.equal(website.name, 'PronoSafe');
  assert.equal(website.alternateName, 'Prono Safe');
  assert.equal(website.url, base);
  const schema = structuredData.find((entry) => entry['@type'] === 'WebApplication');
  assert.equal(schema.name, 'PronoSafe');
  assert.equal(schema.url, base);
  assert.equal(schema.offers.price, '0');
  assert.equal(schema.inLanguage, 'fr');
  const image = await readFile(new URL('../icons/pronosafe-social.png', import.meta.url));
  assert.equal(image.readUInt32BE(16), 1200);
  assert.equal(image.readUInt32BE(20), 630);
});
test('publication avec sitemap sans ancres, robots et image sociale', async () => {
  const dir = await mkdtemp(tmpdir() + '/bet-seo-');
  try {
    await preparePages(pathToFileURL(dir + '/'));
    const inventory = audit(dir);
    assert.deepEqual(inventory.errors, []);
    assert.deepEqual(inventory.unreachable, ['/404.html']);
    for (const file of ['sitemap.xml', 'robots.txt', 'icons/pronosafe-social.png'])
      await access(dir + '/' + file);
    const html = await readFile(dir + '/index.html', 'utf8');
    assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
    assert.match(html, /<meta name="apple-mobile-web-app-title" content="PronoSafe">/);
    const manifestUrl = html.match(/<link rel="manifest" href="\.\/([^"]+)"/)[1];
    const manifest = JSON.parse(await readFile(dir + '/' + manifestUrl.split('?')[0], 'utf8'));
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, './');
    assert.equal(manifest.scope, './');
    const offline = JSON.parse(await readFile(dir + '/offline-assets.json', 'utf8'));
    assert.ok(offline.includes(manifestUrl));
    const sitemap = await readFile(dir + '/sitemap.xml', 'utf8');
    const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), ([, url]) => url);
    const paths = ['', 'bilan-des-pronostics/', 'lexique-des-paris/'];
    assert.equal(new Set(urls).size, urls.length);
    for (const path of [
      ...paths,
      'etudes/',
      'contact/',
      'politique-editoriale/',
      'a-propos/',
      'mentions-legales/',
      'prevention/',
      'performances/',
      'methodologie/',
      'conseils/',
      'analyses/',
      'competitions/'
    ]) {
      assert.ok(urls.includes(base + path));
    }
    const titles = new Set();
    const descriptions = new Set();
    for (const url of urls) {
      const path = new URL(url).pathname;
      const page = await readFile(dir + path + 'index.html', 'utf8');
      assert.ok(page.includes('<link rel="canonical" href="' + url + '">'));
      assert.doesNotMatch(page, /<meta name="robots" content="noindex/);
      assert.equal((page.match(/<h1\b/g) || []).length, 1);
      if (!paths.includes(path.slice(1))) assert.doesNotMatch(page, /adsbygoogle\.js/);
      if (path === '/etudes/') assert.match(page, /predictions-history\.json/);
      if (path === '/equipes/' || path === '/conseils/') {
        assert.match(page, /<section><h2>[^<]+<\/h2><ul>/, url);
      }
      const title = page.match(/<title>([^<]+)<\/title>/)[1];
      assert.ok(!titles.has(title), title);
      titles.add(title);
      const description = page.match(/<meta name="description" content="([^"]+)"/)[1];
      assert.ok(!descriptions.has(description), description);
      descriptions.add(description);
      assert.ok(page.includes(`<meta property="og:url" content="${url}">`));
      assert.ok(page.includes(`<meta property="og:title" content="${title}">`));
      assert.ok(page.includes(`<meta name="twitter:title" content="${title}">`));
      assert.ok(page.includes(`<meta property="og:description" content="${description}">`));
      assert.ok(page.includes(`<meta name="twitter:description" content="${description}">`));
      assert.match(page, /<meta name="twitter:card" content="summary_large_image">/);
      for (const [, json] of page.matchAll(
        /<script type="application\/ld\+json">([^<]+)<\/script>/g
      )) {
        const data = JSON.parse(json);
        assert.ok(data['@type']);
        assert.doesNotMatch(json, /AggregateRating|ratingValue/);
        if (data['@type'] === 'Article') {
          assert.ok(page.includes(`<h1>${escapeHtml(data.headline)}</h1>`), url);
          assert.equal(data.mainEntityOfPage, url);
        }
      }
    }
    const missing = await readFile(dir + '/404.html', 'utf8');
    assert.match(missing, /noindex,follow/);
    assert.doesNotMatch(missing, /rel="canonical"|application\/ld\+json|http-equiv="refresh"/);
    const privacy = await readFile(dir + '/confidentialite/index.html', 'utf8');
    assert.match(privacy, /<meta name="robots" content="noindex">/);
    assert.match(privacy, /<h2 id="stockage">/);
    assert.ok(!urls.includes(base + 'confidentialite/'));
    for (const path of paths) {
      const page = await readFile(dir + '/' + path + 'index.html', 'utf8');
      assert.ok(page.includes('<link rel="canonical" href="' + base + path + '">'));
      const linkedPath = path === 'lexique-des-paris/' ? path + '#paris-safe' : path;
      if (path) assert.ok(html.includes('href="./' + linkedPath + '"'));
      if (path === 'bilan-des-pronostics/') {
        assert.match(page, /le bilan compte \d+ pronostics réglés sur cotes vérifiées/);
        assert.match(page, /<dt>ROI simulé<\/dt><dd>/);
        assert.match(page, /<tbody><tr><td>/);
        assert.match(page, /Un exemple où le modèle s’est trompé/);
        assert.doesNotMatch(page, /<!-- prediction-results -->/);
      }
      if (path === 'lexique-des-paris/') assert.match(page, /<h2 id="paris-safe">/);
    }
    assert.match(await readFile(dir + '/robots.txt', 'utf8'), /User-agent: \*\nAllow: \/\n/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('un seul h1 initial avec la proposition de valeur', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /<h1 id="home-title">Pronostics de football et simulation gratuite<\/h1>/);
  assert.match(html, /<h2 id="predictions-title">Résultats modèle<\/h2>/);
  assert.match(html, /<h2>Votre espace PronoSafe<\/h2>/);
});

import { prerenderSeo } from '../scripts/prerender-seo.mjs';
test('HTML public lisible sans JS, échappé et sans match ancien ni donnée privée', () => {
  const now = Date.parse('2026-11-10T08:00Z'),
    m = {
      id: 'm',
      date: '2026-11-10',
      time: '21:00',
      kickoff: '2026-11-10T20:00Z',
      home: '<script>alert(1)</script>',
      away: 'Visiteurs',
      league: 'Ligue 1',
      priority: 100,
      homeGoals: 1.5,
      awayGoals: 1.1,
      odds: { home: 2 },
      realOddsMarkets: ['home'],
      bookmakerOffers: Array.from({ length: 10 }, (_, i) => ({ key: `b${i}`, home: 2 }))
    },
    data = {
      generatedAt: new Date(now).toISOString(),
      matches: [
        m,
        { ...m, id: 'ineligible', home: 'Match sans cote', bookmakerOffers: [] },
        { ...m, id: 'old', date: '2026-11-09', home: 'Ancien' }
      ],
      accounts: [{ email: 'private@example.org' }]
    },
    html = prerenderSeo(
      '<div id="match-list" class="match-list" aria-live="polite"></div>',
      data,
      now
    );
  assert.match(html, /Probabilités du modèle/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>|Ancien|private@example/);
  assert.match(html, /Match sans cote/);
  assert.match(html, /18\+/);
  const unavailable = prerenderSeo(
    '<div id="match-list" class="match-list" aria-live="polite"></div>',
    { ...data, matches: [{ ...m, analysisStatus: 'unavailable' }] },
    now
  );
  assert.match(unavailable, /Probabilités d’avant-match indisponibles/);
  assert.doesNotMatch(unavailable, /NaN|Probabilités du modèle/);

  assert.throws(() => prerenderSeo('', data, now), /Conteneur/);
});
