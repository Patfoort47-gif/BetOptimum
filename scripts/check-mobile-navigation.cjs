const assert = require('node:assert/strict');
const { browser, page, fixtures, mock } = require('./ui-mobile-fixtures.cjs');

(async () => {
  const b = await browser();
  try {
    for (const width of [320, 360, 390, 430, 767, 768, 1440]) {
      const p = await page(b, {
        accountMock: mock.replace(
          "c.onCommunityStatus('off');",
          "c.onCommunityStatus('off');c.registerCloudSave(state=>{window.__cloudState=state});"
        ),
        width,
        touch: true,
        data: {
          ...fixtures,
          matches: fixtures.matches.map((match) => ({ ...match, analysisStatus: 'ready' }))
        }
      });
      await p.locator('#match-espn-1').waitFor();
      const nav = p.locator('.mobile-nav');
      await p.selectOption('#match-status', 'done');
      assert.equal(await p.locator('.match-card').count(), 0);
      await p.click('#reset-match-filters');
      await p.fill('#match-search', 'deuxieme');
      assert.equal(await p.locator('.match-card').count(), 1);
      await p.click('#reset-match-filters');
      await p.locator('#match-espn-1').waitFor();
      assert.equal(await nav.isVisible(), width < 768);
      if (width < 768) {
        const buttons = await nav.getByRole('button').all();
        assert.equal(buttons.length, 4);
        for (const [index, label] of ['Matchs', 'Pronostics', 'Simulations', 'Bilan'].entries()) {
          assert.equal(await buttons[index].innerText(), label);
          assert.equal(await nav.getByRole('button', { name: label, exact: true }).count(), 1);
        }
        if (width === 390) {
          const cdp = await p.context().newCDPSession(p);
          await cdp.send('Emulation.setSafeAreaInsetsOverride', {
            insets: { bottom: 34, left: 12, right: 12 }
          });
          assert.equal(await nav.evaluate((el) => getComputedStyle(el).paddingBottom), '38px');
        }
        const tickets = nav.getByRole('button', { name: 'Simulations' });
        const model = nav.getByRole('button', { name: 'Bilan' });
        const ticket = p
          .locator('#bankroll')
          .getByRole('button', { name: 'Mon ticket', exact: true });
        const navBox = await nav.boundingBox();
        assert.equal(navBox.x, 0);
        assert.equal(navBox.width, width);
        assert.equal(navBox.y + navBox.height, await p.evaluate(() => innerHeight));
        for (const button of buttons) {
          const box = await button.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44);
        }
        const dates = await p.locator('#date-navigator').boundingBox();
        const prev = await p.getByRole('button', { name: 'Dates précédentes' }).boundingBox();
        const next = await p.getByRole('button', { name: 'Dates suivantes' }).boundingBox();
        assert.ok(prev.x + prev.width <= dates.x + 1 && dates.x + dates.width <= next.x + 1);
        await tickets.click();
        assert.equal(new URL(p.url()).hash, '#bankroll');
        assert.equal(await tickets.getAttribute('aria-current'), 'page');
        await p.locator('#bankroll').getByRole('button', { name: 'Générer un ticket' }).click();
        await p.locator('#generate-combo').waitFor();
        await p.locator('#close-builder').click();
        await ticket.click();
        assert.ok(await p.locator('#ticket-panel').isVisible());
        await p.locator('#close-builder').click();
        await model.click();
        await p.locator('.ticket-access').click();
        await p.locator('#ticket-panel').waitFor();
        await p.locator('#close-builder').click();
        assert.equal(new URL(p.url()).hash, '#bilan-pronos');
        assert.equal(await model.getAttribute('aria-current'), 'page');
        assert.ok(
          await p
            .locator('#predictions')
            .getByRole('link', { name: 'Méthodologie du modèle' })
            .isVisible()
        );
        await p.goBack();
        assert.equal(await tickets.getAttribute('aria-current'), 'page');
        await p.goBack();
        assert.ok(await p.locator('#matches').isVisible());
        await p.getByRole('button', { name: 'Pronostics', exact: true }).click();
        await p.waitForURL('**/#analyses');
        assert.ok(await p.locator('#conseils-du-jour').isVisible());
        assert.equal(
          await nav.getByRole('button', { name: 'Pronostics' }).getAttribute('aria-current'),
          'page'
        );
        assert.equal(
          await p.locator('#analyses').evaluate((el) => el === document.activeElement),
          true
        );
        await p.goBack();
        await p
          .getByRole('navigation', { name: 'Dans Matchs' })
          .getByRole('button', { name: 'Classement' })
          .click();
        assert.ok(await p.locator('#standings').isVisible());
        assert.equal(
          await nav.getByRole('button', { name: 'Matchs' }).getAttribute('aria-current'),
          'page'
        );
        await p.goBack();
        assert.ok(await p.locator('#matches').isVisible());
        await p.locator('#match-espn-1 .result-pick[data-market=home]').click();
        assert.equal(await p.locator('#ticket-count').innerText(), '1');
        await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        const footerText = await p.locator('.footer-bottom > span').last().boundingBox();
        assert.ok(footerText.y + footerText.height < navBox.y);
        if (width === 360) {
          await tickets.click();
          await ticket.click();
          await p.locator('#close-builder').click();
          assert.equal(await ticket.evaluate((el) => el === document.activeElement), true);
          await ticket.click();
          await p.locator('#ticket-items [data-remove]').click();
          await p.locator('#close-builder').click();
          assert.equal(await p.locator('#ticket-count').isVisible(), false);
          await nav.locator('[data-mobile-target=matches]').click();
          await p.locator('#match-espn-1 .result-pick[data-market=home]').click();
          await tickets.click();
          await ticket.click();
          await p.locator('#stake').fill('20,50');
          const potential = await p.locator('#potential-win').innerText();
          await p.locator('#place-bet').click();
          await nav.locator('[data-mobile-target=bankroll]').click();
          const guestReturn = p.locator('#bankroll-guest .ticket-figures dd').nth(2);
          assert.equal((await guestReturn.innerText()).split('\n')[0], potential);
          await p.reload();
          assert.equal((await guestReturn.innerText()).split('\n')[0], potential);
          await p.evaluate(() => {
            window.__logged = true;
          });
          await p.locator('#account-button').click();
          await p.locator('#account-menu [data-menu=login]').click();
          await p.locator('#join-email').fill('recette@example.test');
          await p.locator('#join-password').fill('recette-sans-compte-reel');
          await p
            .locator('#rejoindre')
            .getByRole('button', { name: 'Se connecter', exact: true })
            .click();
          await p.locator('[data-save-guest]').click();
          const saved = await p.evaluate(() => window.__cloudState.guestSimulation);
          assert.equal(saved.history[0].stake, 20.5);
          assert.equal(saved.history[0].certified, false);
          assert.equal(saved.bankroll, 979.5);
          await nav.locator('[data-mobile-target=matches]').click();
          await p.locator('#match-espn-1 .result-pick[data-market=home]').click();
          await tickets.click();
          await ticket.click();
          await p.locator('#place-bet').click();
          await p.waitForFunction(() => window.__betCalls?.length === 1);
        }
        await p.addStyleTag({ content: 'html { font-size: 150%; }' });
      } else {
        assert.ok(await p.locator('.topbar > .tabs').isVisible());
        assert.deepEqual(await p.locator('.topbar > .tabs button:visible').allInnerTexts(), [
          'Matchs',
          'Pronostics',
          'Simulations',
          'Bilan'
        ]);
        await p.locator('.topbar [data-tab=bankroll]').click();
        assert.ok(await p.locator('#bankroll').isVisible());
        assert.equal(await p.locator('#bankroll .mobile-section-actions').isVisible(), false);
      }
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `overflow ${width}`
      );
      assert.deepEqual(p.__errors, []);
      if (width === 390) {
        for (const [hash, view, label] of [
          ['#bankroll', '#bankroll', 'Simulations'],
          ['#bilan-pronos', '#predictions', 'Bilan'],
          ['#classements', '#standings', 'Matchs'],
          ['#analyses', '#analyses', 'Pronostics'],
          ['#match-espn-1', '#detail-dialog[open]', 'Matchs']
        ]) {
          await p.goto(new URL('/?recette=' + view.slice(1) + hash, p.url()).href);
          await p.locator(view).waitFor();
          assert.equal(await nav.locator('[aria-current=page]').count(), 1);
          assert.equal(
            await nav
              .getByRole('button', { name: label, exact: true })
              .getAttribute('aria-current'),
            'page'
          );
        }
      }
      await p.close();
      console.log('OK navigation', width);
    }
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
