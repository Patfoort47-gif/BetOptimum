import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarStatus, validateFeed } from '../src/core/calendar-status.js';
import { parseLiveEvent } from '../src/matches/live.js';
const now = Date.parse('2026-11-29T04:15Z');
const fresh = '2026-11-28T22:00Z',
  old = '2026-11-26T14:00Z';
test('Calendrier vide, chargement, erreur réseau, péremption et fournisseur restent distincts', () => {
  assert.match(calendarStatus(null, 'loading', now), /Chargement/);
  assert.match(calendarStatus(null, 'error', now), /indisponibles/);
  assert.equal(calendarStatus({ calendar: fresh }, 'ready', now), '');
  assert.match(calendarStatus({ calendar: fresh }, 'error', now), /Actualisation impossible/);
  assert.match(calendarStatus({ calendar: old }, 'ready', now), /périmé/);
  assert.match(calendarStatus({ calendar: fresh, calendarFailures: 1 }, 'ready', now), /ESPN/);
  assert.throws(() => validateFeed({ matches: [], generatedAt: old }, fresh, now));
  assert.throws(() => validateFeed({ matches: [], providerStatus: 'error' }, null, now));
  assert.doesNotThrow(() => validateFeed({ matches: [], generatedAt: fresh }, null, now));
});
test('Un score absent ne devient pas un zéro en direct', () => {
  assert.equal(
    parseLiveEvent({
      id: 'm',
      competitions: [{ competitors: [{ homeAway: 'home' }, { homeAway: 'away', score: '0' }] }]
    }),
    null
  );
});
