const assert = require('node:assert/strict');
const { browser, page, fixtures } = require('./ui-mobile-fixtures.cjs');

(async () => {
  const b = await browser();
  try {
    for (const width of [320, 390, 767]) {
      const p = await page(b, {
        width,
        data: {
          ...fixtures,
          matches: fixtures.matches.map((m) => ({ ...m, analysisStatus: 'ready' }))
        }
      });
      p.setDefaultTimeout(3500);
      if (width !== 320) await p.emulateMedia({ reducedMotion: 'no-preference' });
      const bubble = p.locator('.mobile-ticket-action');
      const pick = p.locator('#match-espn-1 [data-market=home]').first();
      await pick.waitFor();
      assert.equal(await p.locator('.mobile-nav button:visible').count(), 3);
      assert.ok(await bubble.isHidden());
      await pick.click();
      assert.ok(await bubble.isVisible());
      assert.equal(await p.locator('.ticket-coin').count(), width === 320 ? 0 : 1);
      const odds = bubble.locator('#mobile-ticket-odds');
      const badge = bubble.locator('#mobile-ticket-count');
      assert.equal(await odds.textContent(), '2.50');
      assert.equal(await badge.textContent(), '1');
      const second = p.locator('#match-espn-2 [data-market=home]').first();
      await second.click();
      assert.equal(await odds.textContent(), '6.25');
      assert.equal(await badge.textContent(), '2');
      await p.locator('#match-espn-2 .pc-odds > summary').click();
      const draw = p.locator('#match-espn-2 [data-market=draw]').first();
      await draw.click();
      assert.equal(await odds.textContent(), '9.50');
      assert.equal(await badge.textContent(), '2');
      await draw.click();
      assert.equal(await odds.textContent(), '2.50');
      assert.equal(await badge.textContent(), '1');
      const rect = await bubble.boundingBox();
      assert.ok(rect.y + rect.height <= (await p.locator('.mobile-nav').boundingBox()).y);
      await bubble.click();
      assert.ok(await p.locator('#ticket-panel').isVisible());
      await p.keyboard.press('Escape');
      await pick.click();
      assert.ok(await bubble.isHidden());
      assert.deepEqual(p.__errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
