import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const page of ['lexique-des-paris', 'bilan-des-pronostics']) {
  test(page + ' : publicité soumise au choix partagé', () => {
    const html = readFileSync(page + '/index.html', 'utf8');
    assert.doesNotMatch(html, /<script[^>]+src="https:\/\/pagead/i);
    for (const token of [
      'advertising-script',
      'editorial-ads.js',
      'id="ad-choice"',
      'data-ads="yes"',
      'data-ads="no"'
    ])
      assert.ok(html.includes(token), token);
  });
}
