const assert = require('node:assert/strict');
const { browser, page, fixtures } = require('./ui-mobile-fixtures.cjs');
const date = (offset) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(Date.now() + offset * 86400000);
(async () => {
  const b = await browser();
  try {
    for (const width of [320, 360, 390, 430, 768, 1440])
      for (const dark of [false, true]) {
        const ready = fixtures.matches.map((m) => ({ ...m, analysisStatus: 'ready' }));
        const tomorrow = ready.map((m) => ({
          ...m,
          date: date(1),
          kickoff: new Date(Date.now() + 26 * 3600000).toISOString()
        }));
        const p = await page(b, {
          width,
          dark,
          query: `/?date=${date(0)}`,
          data: { ...fixtures, matches: tomorrow }
        });
        const next = p.locator('#next-match-day');
        await next.waitFor();
        assert.match(await next.innerText(), /Voir les matchs du/);
        const explore = p.locator('#explore-today');
        await explore.focus();
        await p.keyboard.press('Enter');
        assert.equal(
          await p.locator('#matches').evaluate((el) => el === document.activeElement),
          true
        );
        await next.scrollIntoViewIfNeeded();
        const nextBox = await next.boundingBox();
        assert.ok(nextBox.y >= 0 && nextBox.y + nextBox.height <= p.viewportSize().height);
        assert.equal(await p.locator('#reset-match-filters').isVisible(), false);
        assert.equal(await p.locator('#conseils-du-jour').isVisible(), false);
        assert.equal(await p.locator('#home-probability-preview').isVisible(), false);
        await next.click();
        await p.locator('.match-card').first().waitFor();
        assert.ok(await p.locator(`[data-date="${date(1)}"].active`).count());
        await p.locator('[data-filter=Favoris]').click();
        assert.ok(await p.locator('#reset-match-filters').isVisible());
        assert.match(await p.locator('#match-list').innerText(), /Aucun match favori/);
        await p.locator('[data-leave-favorites]').click();
        assert.ok(await p.locator(`[data-date="${date(1)}"].active`).count());
        assert.equal(await p.locator('#reset-match-filters').isVisible(), false);
        await p.locator(`[data-date="${date(-1)}"]`).click();
        assert.match(await p.locator('#match-list').innerText(), /Aucun match sur cette période/);
        assert.equal(await p.locator('[data-empty-challenges]').count(), 0);
        await p.close();

        const q = await page(b, { width, dark, data: { ...fixtures, matches: ready } });
        await q.locator('.match-card').first().waitFor();
        assert.equal(await q.locator('#conseils-du-jour').isVisible(), false);
        await q.evaluate(() => (location.hash = '#conseils-du-jour'));
        await q.locator('#conseils-du-jour').waitFor();
        assert.equal(await q.locator('#today-empty').isVisible(), false);
        assert.equal(await q.locator('#home-probability-preview dd').count(), 3);
        assert.deepEqual(q.__errors, []);
        await q.close();
        console.log('OK accueil et filtres', width, dark);
      }
    const future = {
      ...fixtures.matches[0],
      id: 'espn-3',
      date: date(1),
      kickoff: new Date(Date.now() + 26 * 3600000).toISOString()
    };
    const noOdds = { ...fixtures.matches[0], odds: {}, realOddsMarkets: [], bookmakerOffers: [] };
    const initial = await page(b, { data: { ...fixtures, matches: [noOdds, future] } });
    const noOddsCard = initial.locator('#match-espn-1.match-card');
    await noOddsCard.waitFor();
    assert.match(await noOddsCard.innerText(), /Indisponible/);
    assert.equal(await noOddsCard.locator('[data-result-pick]:enabled').count(), 0);
    assert.equal(await noOddsCard.locator('.match-selection').count(), 0);
    assert.equal(await initial.locator('[data-date].active').getAttribute('data-date'), date(0));
    assert.match(await initial.locator('#match-period-title').innerText(), /^Les matchs du jour/);
    assert.match(await initial.locator('#home-title').innerText(), /Sans miser un euro/);
    assert.equal(await initial.locator('#today-empty').isVisible(), false);
    await initial.locator(`[data-date="${date(1)}"]`).click();
    await initial.locator('#match-espn-3.match-card').waitFor();
    await initial.reload();
    await noOddsCard.waitFor();
    assert.equal(await initial.locator('[data-date].active').getAttribute('data-date'), date(0));
    await initial.locator(`[data-date="${date(1)}"]`).click();
    await initial.locator('#match-espn-3.match-card').waitFor();
    assert.equal(await initial.locator('[data-date].active').getAttribute('data-date'), date(1));
    await initial.locator('#explore-today').click();
    await noOddsCard.waitFor();
    assert.equal(await initial.locator('[data-date].active').getAttribute('data-date'), date(0));
    await initial.close();

    const nextDay = await page(b, { data: { ...fixtures, matches: [future] } });
    await nextDay.locator('#match-espn-3.match-card').waitFor();
    assert.equal(await nextDay.locator('[data-date].active').getAttribute('data-date'), date(1));
    await nextDay.close();

    const badLink = await page(b, { query: '/#joueur-%ZZ' });
    await badLink.locator('.match-card').first().waitFor();
    assert.deepEqual(badLink.__errors, []);
    await badLink.close();
    const noUpcoming = await page(b, { data: { ...fixtures, matches: [] } });
    await noUpcoming.locator('#today-empty').waitFor();
    assert.equal(await noUpcoming.locator('#next-match-day').isVisible(), false);
    const report = noUpcoming.locator('#today-empty-report');
    await report.waitFor();
    await report.click();
    await noUpcoming.locator('#predictions').waitFor();
    await noUpcoming.close();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const loading = await page(b, {
      delay: gate,
      data: {
        ...fixtures,
        matches: fixtures.matches.map((m) => ({ ...m, analysisStatus: 'ready' }))
      }
    });
    await loading.locator('.match-skeleton, .match-preview-card').first().waitFor();
    assert.equal(await loading.locator('#match-list .guided-empty').count(), 0);
    assert.equal(await loading.locator('#conseils-du-jour').isVisible(), false);
    release();
    await loading.locator('.match-card').first().waitFor();
    await loading.close();
    const failed = await page(b, { network: true });
    await failed.locator('#match-list [data-retry-matches]').waitFor();
    assert.equal(await failed.locator('#match-list .guided-empty').count(), 0);
    assert.equal(await failed.locator('#conseils-du-jour').isVisible(), false);
    await failed.close();

    const odds = await page(b, {
      data: {
        ...fixtures,
        matchOffersSchema: 1,
        matches: fixtures.matches.map(({ bookmakerOffers, ...match }) => ({
          ...match,
          bookmakerCount: bookmakerOffers.length,
          oddsBookmakerCounts: { home: bookmakerOffers.length },
          offerVersion: 'recette',
          analysisStatus: 'ready'
        }))
      }
    });
    let resolveOffers;
    const offersResponse = new Promise((resolve) => (resolveOffers = resolve));
    await odds.route('**/data/match-offers/**', async (route) => {
      await offersResponse;
      await route.fulfill({ status: 503, body: 'Indisponible' });
    });
    await odds.locator('#match-espn-1 .match-explanation > summary').click();
    await odds.locator('#match-espn-1 .bookmaker-comparison > summary').click();
    await odds.getByText('Chargement des offres…', { exact: true }).waitFor();
    resolveOffers();
    await odds.getByText('Impossible de charger le détail des cotes.').waitFor();
    await odds.route('**/data/match-offers/**', (route) => route.fulfill({ json: [] }));
    await odds.locator('[data-retry-bookmakers]').click();
    await odds.getByText('Aucune offre détaillée admissible pour ce match.').waitFor();
    await odds.close();

    const archive = await page(b);
    let resolveArchive;
    const archiveResponse = new Promise((resolve) => (resolveArchive = resolve));
    await archive.route('**/data/predictions-history.json', async (route) => {
      await archiveResponse;
      await route.fulfill({ status: 503, body: 'Indisponible' });
    });
    await archive.evaluate(() => (location.hash = '#bilan-pronos'));
    await archive.getByText('Chargement des résultats du modèle…', { exact: true }).waitFor();
    assert.equal(await archive.locator('#prediction-content').isVisible(), false);
    assert.equal(await archive.locator('#retry-predictions').isDisabled(), true);
    resolveArchive();
    await archive.getByText('Bilan indisponible : réessayez le chargement.').waitFor();
    assert.equal(await archive.locator('#prediction-content').isVisible(), false);
    await archive.route('**/data/predictions-history.json', (route) => route.fulfill({ json: [] }));
    await archive.locator('#retry-predictions').click();
    await archive.locator('#prediction-content').waitFor();
    assert.match(
      await archive.locator('#prediction-history').innerText(),
      /premiers matchs réglés/
    );
    await archive.close();
    console.log('OK chargement et erreur distincts');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
