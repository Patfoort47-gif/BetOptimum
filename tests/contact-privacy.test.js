import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
test('Contact public séparé des droits et aucune publicité chargée par le HTML', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const contact = html.match(/<dialog id="contact-dialog"[\s\S]*?<\/dialog>/)[0];
  assert.match(contact, /Réglages du compte/);
  assert.match(contact, /sans email/);
  assert.match(contact, /BetOptimum\/issues\/new/);
  assert.doesNotMatch(html, /prono_patfoort|précisez l'adresse email|<script[^>]+adsbygoogle/);
});
