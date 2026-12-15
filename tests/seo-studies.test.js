import test from 'node:test';
import assert from 'node:assert/strict';
import { matchReading, studies } from '../scripts/seo/studies.mjs';

const row = {
  id: 'espn-1',
  match: 'A < B',
  date: '2026-12-10',
  league: 'Ligue 1',
  capturedAt: '2026-12-09T12:00Z',
  kickoff: '2026-12-10T12:00Z',
  probability: 0.7,
  status: 'lost',
  odd: 2,
  oddsSource: 'bookmaker',
  label: 'Victoire'
};
const match = {
  ...row,
  home: 'A',
  away: 'B',
  probabilities: { home: 0.45, draw: 0.3, away: 0.25 },
  result: { completed: true, homeScore: 1, awayScore: 1 }
};
test('Les études excluent les captures tardives, les probabilités invalides et les matchs en attente', () => {
  const html = studies(
    [
      row,
      { ...row, capturedAt: row.kickoff },
      { ...row, probability: 2 },
      { ...row, status: 'pending' }
    ],
    [match]
  );
  assert.match(html, /0 sélections sur 1/);
  assert.match(html, /A &lt; B/);
  assert.match(html, /Wilson/);
  assert.match(html, /gagné dans 0\s% des cas, pour 45\s%/);
  assert.doesNotMatch(studies([], []), /NaN|Infinity|<meter/);
});
test('La comparaison des cotes exclut les prix synthétiques et distingue le score final', () => {
  const html = matchReading({ ...match, ...match.result }, row);
  assert.match(html, /seuil de 50\s%/);
  assert.match(html, /issue observée \(le nul\)/);
  assert.doesNotMatch(
    matchReading(match, { ...row, oddsSource: 'synthetic' }),
    /cote réelle|issue observée/
  );
  assert.equal(matchReading({ ...match, capturedAt: match.kickoff }, row), '');
});
