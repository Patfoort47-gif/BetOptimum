import test from 'node:test';
import assert from 'node:assert/strict';
import { freshness, scoreUpdateLabel } from '../src/core/data-freshness.js';
test('fraîcheur : dates absentes invalides futures et anciennes', () => {
  const now = Date.parse('2026-10-30T12:00:00Z');
  for (const stamp of [null, 'invalide', '2026-10-31T12:00:00Z'])
    assert.equal(freshness(stamp, now).status, 'unknown');
  assert.equal(freshness('2026-10-30T11:00:00Z', now).status, 'fresh');
  assert.equal(freshness('2026-10-29T11:00:00Z', now).status, 'stale');
  assert.match(freshness('2026-10-30T11:00:00Z', now).label, /Paris/);
});

const { sourceFreshness, offerFreshness, collectionDue } = await import(
  '../src/core/data-freshness.js'
);
test('créneaux Paris : rattrapage sans expiration des cotes', () => {
  const stamp = '2026-10-30T06:05:00Z';
  assert.equal(collectionDue(stamp, Date.parse('2026-10-30T17:44:59Z')), false);
  assert.equal(collectionDue(stamp, Date.parse('2026-10-30T17:45:00Z')), true);
  assert.equal(
    sourceFreshness('2026-10-30T06:05:00Z', 'odds', Date.parse('2026-10-30T17:20:00Z')).status,
    'fresh'
  );
  assert.equal(
    sourceFreshness('2026-10-30T06:05:00Z', 'odds', Date.parse('2026-10-30T17:50:00Z')).status,
    'fresh'
  );
  assert.equal(
    sourceFreshness('2026-10-29T18:05:00Z', 'odds', Date.parse('2026-10-30T04:00:00Z')).status,
    'fresh'
  );
  assert.equal(
    sourceFreshness('2026-03-29T05:05:00Z', 'odds', Date.parse('2026-03-29T06:00:00Z')).status,
    'fresh'
  );
  assert.equal(
    sourceFreshness('2026-10-25T06:05:00Z', 'odds', Date.parse('2026-10-25T07:00:00Z')).status,
    'fresh'
  );
  assert.equal(sourceFreshness(null, 'scores').status, 'unknown');
});
test('offres : date manquante ne devient pas fraîche après téléchargement', () => {
  const now = Date.parse('2026-10-30T17:50:00Z');
  assert.equal(offerFreshness([{ home: 2 }], 'home', now).status, 'unknown');
  assert.equal(
    offerFreshness([{ home: 2, homeUpdatedAt: '2026-10-22T12:00:00Z' }], 'home', now).status,
    'stale'
  );
});

test('BET-483 : distinguer un calendrier récent des scores périmés en aperçu', async () => {
  const { previewFreshness } = await import('../src/core/data-freshness.js');
  const now = Date.parse('2026-10-30T12:00:00Z');
  const at = '2026-10-30T10:00:00Z';
  assert.match(
    previewFreshness(at, at, now),
    /Calendrier · [^·]+ · [^·]+ · Scores · mise à jour en retard/
  );
  assert.match(
    previewFreshness(null, null, now),
    /Calendrier · date inconnue · Scores · date inconnue/
  );
});

test('BET-105 : le retard concerne la mise à jour des scores de 8 h 53 à Paris', () => {
  const stamp = '2026-11-29T07:53:00Z';
  const limit = Date.parse(stamp) + 90 * 60000;
  assert.match(scoreUpdateLabel(stamp, limit), /08:53.*Paris.*1 h 30 min$/);
  assert.match(scoreUpdateLabel(stamp, limit + 1), /08:53.*actualisation en retard$/);
  assert.equal(scoreUpdateLabel(null), 'Scores · date de mise à jour inconnue');
});
