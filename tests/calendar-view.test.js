import test from 'node:test';
import assert from 'node:assert/strict';
import { calendarView } from '../src/model/calendar-model.js';

test('Tri du calendrier sans mutation et données absentes en dernier', () => {
  const matches = [
    { id: 1, league: 'B', time: 4, odd: 2, probability: 0.6, value: 0.2 },
    { id: 2, league: 'A', time: 3 },
    { id: 3, league: 'A', time: 5, odd: 1.5, probability: 0.7, value: 0.05 },
    { id: 4, league: 'B', time: 1, completed: true, odd: 3 }
  ];
  const ids = (sort, group, status) =>
    calendarView(matches, {
      sort,
      group,
      status,
      now: 2,
      kickoff: (m) => m.time,
      isLive: () => false,
      pick: (m) => ({ ...m, available: true })
    }).map((m) => m.id);
  assert.deepEqual(ids('time'), [4, 2, 1, 3]);
  assert.deepEqual(ids('high'), [1, 3, 2, 4]);
  assert.deepEqual(ids('low'), [3, 1, 2, 4]);
  assert.deepEqual(ids('probability'), [3, 1, 2, 4]);
  assert.deepEqual(ids('value'), [1, 3, 2, 4]);
  assert.deepEqual(ids('time', 'league', 'next'), [2, 3, 1]);
  assert.deepEqual(ids(), [1, 2, 3, 4]);
});
