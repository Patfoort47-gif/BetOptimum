import test from 'node:test';
import assert from 'node:assert/strict';
import { setupAds } from '../src/core/ad-consent.js';

test('Un choix AdSense distinct, révocable et conservé entre les visites', () => {
  const values = new Map();
  const scripts = [];
  let reloads = 0;
  let banner;
  const element = () => ({
    setAttribute() {},
    addEventListener(type, listener) {
      this[type] = listener;
    },
    querySelector() {
      return {};
    },
    clickChoice(ads) {
      this.click({ target: { closest: () => ({ dataset: { ads } }) } });
    }
  });
  const box = element();
  globalThis.window = element();
  globalThis.location = { reload: () => reloads++ };
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };
  const visit = () =>
    setupAds({
      querySelector: (selector) => (selector === '#ad-choice' ? box : { content: 'mock.js' }),
      createElement: element,
      body: {
        append: (node) => {
          banner = node;
        }
      },
      head: { append: (script) => scripts.push(script.src) }
    });
  visit();
  assert.equal(banner.hidden, false);
  banner.clickChoice('no');
  visit();
  assert.equal(banner.hidden, true);
  assert.deepEqual(scripts, []);
  box.clickChoice('yes');
  window.pageshow();
  assert.deepEqual(scripts, ['mock.js']);
  visit();
  assert.equal(banner.hidden, true);
  assert.equal(scripts.length, 2);
  box.clickChoice('no');
  assert.equal(reloads, 1);
  visit();
  assert.equal(scripts.length, 2);
});
