// BET-175 : recette locale uniquement, aucun pari envoyé au serveur.
const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
const base = process.env.BET_BASE_URL || 'http://127.0.0.1:4173';
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname));
(async () => {
  const now = Date.now(),
    date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(now),
    fixture = (id, odds, patch = {}) => ({
      id,
      date,
      time: '23:59',
      kickoff: new Date(now + 7200000).toISOString(),
      league: 'Ligue 1',
      home: 'Équipe ' + id,
      away: 'Visiteur',
      homeGoals: 1.6,
      analysisStatus: 'ready',
      awayGoals: 1,
      odds,
      realOddsMarkets: Object.keys(odds),
      oddsBookmakerCounts: Object.fromEntries(Object.keys(odds).map((k) => [k, 10])),
      oddsUpdatedByMarket: Object.fromEntries(
        Object.keys(odds).map((k) => [k, new Date(now - 60000).toISOString()])
      ),
      marketValidUntil: Object.fromEntries(
        Object.keys(odds).map((k) => [k, new Date(now + 3600000).toISOString()])
      ),
      ...patch
    });
  const matches = [
    fixture('different', { home: 2, btts: 1.9, under35: 1.16, under45: 1.14, homeDraw: 1.15 }),
    fixture('none', { home: 1.15, btts: 1.1 }, { priority: 95 }),
    fixture('extended', { under45: 1.25, score1_0: 6 }),
    fixture(
      'coverage',
      { home: 2, under35: 1.2 },
      { oddsBookmakerCounts: { home: 10, under35: 9 } }
    ),
    fixture(
      'past',
      { home: 2, under35: 1.2 },
      {
        completed: true,
        kickoff: new Date(now - 7200000).toISOString(),
        homeScore: 1,
        awayScore: 0,
        suggestedPick: { key: 'home', label: 'Choix archivé', odd: 2, probability: 0.4 }
      }
    )
  ];
  const browser = await chromium.launch({
    executablePath: process.env.BET_CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox']
  });
  for (const width of [390, 1366]) {
    const page = await browser.newPage({
        viewport: { width, height: 950 },
        reducedMotion: 'reduce'
      }),
      errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== new URL(base).origin) return r.abort();
      if (u.pathname.endsWith('/src/account/account.js'))
        return r.fulfill({
          contentType: 'text/javascript',
          body: 'export async function initAccountSync(c){c.onAuthChange(false);c.onCommunityStatus("off");return {configured:false,community:{ranking:async()=>({rows:[],total:0}),podium:async()=>({rows:[]})},auth:{}}}'
        });
      if (u.pathname.endsWith('/data/fixtures.json'))
        return r.fulfill({
          json: { generatedAt: new Date(now).toISOString(), matches, settlements: [] }
        });
      if (u.pathname.endsWith('/data/predictions-history.json')) return r.fulfill({ json: [] });
      return r.continue();
    });
    await page.goto(base);
    await page.locator('#match-different').waitFor();
    const choice = page.locator('#match-different .pc-option').first();
    const headline = page.locator('#match-list > article:first-child .headline-badge');
    await headline.waitFor();
    assert.equal(
      await page.locator('#match-list > article:first-child').getAttribute('id'),
      'match-none'
    );
    await choice.click();
    await page.waitForSelector('#match-different .pc-option[aria-pressed="true"]');
    await page.selectOption('#view-sort', 'high');
    await page.selectOption('#view-group', 'league');
    const heading = page.locator('.calendar-group').first();
    await heading.click();
    assert.ok(await headline.isVisible());
    assert.equal(await page.locator('#match-none').count(), 1);
    assert.ok(await page.locator('#match-extended').isHidden());
    await heading.click();
    await page.selectOption('#match-status', 'done');
    assert.equal(await page.locator('#match-list article').count(), 1);
    assert.equal(await page.locator('.headline-badge').count(), 0);
    await page.selectOption('#match-status', 'all');
    await page.selectOption('#view-group', 'date');
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('Calendrier et ticket vérifiés', width);
    await page.close();
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
