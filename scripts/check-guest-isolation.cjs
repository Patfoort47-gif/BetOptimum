const assert = require('node:assert/strict');
const { browser, page, mock } = require('./ui-mobile-fixtures.cjs');
const wallet = (bankroll, label) => ({
  version: 1,
  bankroll,
  history: [
    {
      guest: true,
      stake: 10,
      odds: 2,
      status: 'lost',
      date: new Date().toISOString(),
      items: [{ matchId: label, key: 'home', odd: 2, match: label, label }]
    }
  ]
});

(async () => {
  const local = wallet(990, 'Ticket local');
  const stored = wallet(880, 'Ticket privé A');
  const accountMock = mock.replace(
    'if(window.__logged)login();',
    `
      window.__states = [];
      c.registerCloudSave((payload) => {
        window.__states.push(payload);
        return true;
      });
      window.__switchB = () => {
        c.onAuthChange(false);
        c.resetState();
        c.onAuthChange(true, { id: 'test-B' });
        c.applyState({});
      };
      window.__signOut = () => {
        c.onAuthChange(false);
        c.resetState();
      };
      if (window.__logged) {
        login();
        c.applyState({ guestSimulation: ${JSON.stringify(stored)} });
      }
    `
  );
  const b = await browser();
  try {
    const p = await page(b, {
      logged: true,
      query: '/#bankroll',
      accountMock,
      init: `
        localStorage.setItem('sb-recipe-auth-token', '{}');
        localStorage.setItem('betoptimum-guest-wallet-v1', ${JSON.stringify(JSON.stringify(local))});
      `
    });
    const panel = p.locator('#bankroll-guest');
    const readLocal = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('betoptimum-guest-wallet-v1')));
    await p.getByText('Copie privée sauvegardée dans votre compte.', { exact: false }).waitFor();
    assert.match(await panel.innerText(), /Ticket privé A/);
    assert.deepEqual(await readLocal(), local);
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem('betmaster-state-v1')).guestSimulation
      ),
      undefined
    );

    await p.evaluate(() => window.__switchB());
    assert.match(await panel.innerText(), /Ticket local/);
    assert.doesNotMatch(await panel.innerText(), /Ticket privé A/);
    assert.ok(
      (await p.evaluate(() => window.__states)).every(
        (payload) => payload.guestSimulation?.bankroll !== local.bankroll
      ),
      'Le portefeuille local ne part pas au compte lors de la synchronisation ordinaire'
    );
    await p.locator('[data-save-guest]').click();
    assert.deepEqual(await p.evaluate(() => window.__states.at(-1).guestSimulation), local);
    await p.evaluate(() => window.__signOut());
    assert.match(await panel.innerText(), /Mode invité/);
    assert.deepEqual(await readLocal(), local);
    assert.deepEqual(p.__errors, []);
    console.log('OK séparation invité, compte A, compte B et sauvegarde explicite');
  } finally {
    await b.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
