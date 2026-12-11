const assert = require('node:assert/strict');
const { browser, page, fixtures, match } = require('./ui-mobile-fixtures.cjs');
(async () => {
  const b = await browser();
  try {
    for (const dark of [false, true])
      for (const width of [320, 375, 390, 430, 767, 768, 1024, 1440]) {
        const p = await page(b, {
          width,
          dark,
          data: {
            ...fixtures,
            matches: fixtures.matches.map((m) => ({ ...m, analysisStatus: 'ready' }))
          }
        });
        await p.locator('#match-espn-1').waitFor();
        assert.ok(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `débordement ${width}`
        );
        if (width < 768) {
          assert.equal(await p.locator('.mobile-nav button:visible').count(), 3);
          const header = await p.locator('.topbar').boundingBox();
          assert.ok(header.height <= 56);
          assert.ok(await p.locator('#account-button').isVisible());
          for (const tab of ['predictions', 'bankroll', 'matches']) {
            await p.locator(`[data-mobile-target=${tab}]`).click();
            assert.equal(
              await p.locator(`[data-mobile-target=${tab}]`).getAttribute('aria-current'),
              'page'
            );
          }
        }
        if (width < 768) {
          const card = p.locator('#match-espn-1');
          const home = card.locator('.result-pick[data-market=home]');
          const draw = card.locator('.result-pick[data-market=draw]');
          assert.equal(await card.locator('.result-pick:visible').count(), 3);
          assert.ok((await home.boundingBox()).height >= 44);
          await home.click();
          assert.equal(await home.getAttribute('aria-pressed'), 'true');
          assert.equal(await p.locator('#ticket-items [data-remove]').count(), 1);
          await draw.click();
          assert.equal(await home.getAttribute('aria-pressed'), 'false');
          assert.equal(await draw.getAttribute('aria-pressed'), 'true');
          assert.equal(await p.locator('#ticket-items [data-remove]').count(), 1);
          await draw.click();
          assert.equal(await p.locator('#ticket-items [data-remove]').count(), 0);
          await home.click();
          const tickets = p.locator('[data-mobile-target=bankroll]');
          await tickets.click();
          assert.equal(await tickets.locator('#mobile-ticket-count').innerText(), '1');
          const ticket = p
            .locator('#bankroll')
            .getByRole('button', { name: 'Mon ticket', exact: true });
          const scroll = await p.evaluate(() => scrollY);
          await ticket.click();
          assert.equal(await p.locator('#builder').getAttribute('aria-modal'), 'true');
          await p.locator('.ticket-options > summary').click();
          await p.locator('[data-stake-percent="1"]').click();
          assert.ok(Math.abs(Number(await p.locator('#stake').inputValue()) - 10) < 0.01);
          await p.locator('#generator-tab').click();
          assert.ok(await p.locator('#generate-combo').isVisible());
          await p.locator('#ticket-tab').click();
          await p.keyboard.press('Escape');
          assert.ok(Math.abs((await p.evaluate(() => scrollY)) - scroll) < 2);
          await p.locator('[data-mobile-target=predictions]').click();
          assert.equal(await tickets.locator('#mobile-ticket-count').innerText(), '1');
          await tickets.click();
          await ticket.click();
          assert.ok(await p.locator('#place-bet').isVisible());
          const beforeBet = await p.evaluate(() => scrollY);
          await p.locator('#place-bet').click();
          assert.equal(await tickets.getAttribute('aria-current'), 'page');
          assert.ok(Math.abs((await p.evaluate(() => scrollY)) - beforeBet) < 2);
          assert.equal(await tickets.locator('#mobile-ticket-count').isVisible(), false);
        }
        assert.deepEqual(p.__errors, []);
        await p.close();
        console.log('OK navigation, choix et tiroir', width, dark ? 'sombre' : 'clair');
      }
    const partial = await page(b, {
      data: {
        ...fixtures,
        matches: [
          {
            ...match,
            analysisStatus: 'ready',
            bookmakerOffers: match.bookmakerOffers.map((offer, i) =>
              i < 9 ? offer : { ...offer, home: undefined }
            )
          }
        ]
      }
    });
    await partial.locator('.result-pick').first().waitFor();
    assert.equal(await partial.locator('.result-pick[data-market=home]').isDisabled(), true);
    assert.equal(await partial.locator('.result-pick[data-market=draw]').isEnabled(), true);
    await partial.close();
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
