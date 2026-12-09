import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(
  new URL('../src/core/audience-measurement.js', import.meta.url),
  'utf8'
);

function setup(choice = null) {
  const handlers = new Map();
  const scripts = [];
  const banner = {
    setAttribute() {},
    addEventListener(_type, listener) {
      this.click = listener;
    }
  };
  const window = { addEventListener: (type, listener) => handlers.set(type, listener) };
  const document = {
    createElement: (type) => (type === 'section' ? banner : {}),
    head: { append: (script) => scripts.push(script) },
    body: { append() {} },
    cookie: '',
    referrer: 'https://google.fr/search?q=PRIVATE',
    title: 'PronoSafe',
    querySelector: () => ({ href: 'https://pronosafe.fr/' }),
    querySelectorAll: () => []
  };
  runInNewContext(source, {
    document,
    window,
    URL,
    navigator: {},
    location: { href: 'https://pronosafe.fr/?token=PRIVATE', reload() {} },
    matchMedia: () => ({ matches: false }),
    localStorage: { getItem: () => JSON.stringify(choice), setItem() {} }
  });
  return {
    scripts,
    choose: (value) =>
      banner.click({ target: { closest: () => ({ dataset: { audienceChoice: value } }) } }),
    emit: (name) => handlers.get('pronosafe:' + name)?.({ detail: { token: 'PRIVATE' } }),
    events: () => (window.dataLayer ?? []).filter((entry) => entry[0] === 'event')
  };
}

test('la mesure attend l’accord et ne reçoit que les événements autorisés', () => {
  for (const choice of [
    null,
    { value: 'deny', until: Date.now() + 1000 },
    { value: 'allow', until: 0 }
  ]) {
    const site = setup(choice);
    site.emit('analysis_view');
    assert.equal(site.scripts.length, 0);
    site.choose('allow');
    site.choose('allow');
    site.emit('analysis_view');
    site.emit('login');
    assert.equal(site.scripts.length, 1);
    assert.deepEqual(
      Array.from(site.events(), (event) => event[1]),
      ['page_view', 'analysis_view']
    );
    assert.doesNotMatch(JSON.stringify(site.events()), /PRIVATE/);
    site.choose('deny');
    site.emit('simulation_create');
    assert.equal(site.events().length, 2);
  }
});
