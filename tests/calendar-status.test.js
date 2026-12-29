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
test('BET-482 : un changement de date remplace le match sans créer deux horaires concurrents', () => {
  const original = {
    id: 'espn-1',
    home: 'A',
    away: 'B',
    date: '2026-11-29',
    kickoff: '2026-11-29T22:30Z'
  };
  const moved = { ...original, date: '2026-11-30', kickoff: '2026-11-30T00:30Z' };
  const check = (matches) => validateFeed({ matches, generatedAt: fresh }, old, now);
  assert.throws(() => check([original, moved]), /dupliqué/);
  assert.throws(() => check([original, original]), /dupliqué/);
  assert.doesNotThrow(() => check([moved]));
  assert.doesNotThrow(() => check([original, { ...moved, id: 'espn-2' }]));
});
