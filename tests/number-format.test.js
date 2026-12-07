import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decimal, outcomePercentages, probabilityPercent } from '../src/core/number-format.js';
test('format français des cotes, points, pourcentages et ROI', () => {
  assert.equal(decimal(2.01), '2,01');
  assert.equal(decimal(59.4, 1), '59,4');
  assert.equal(decimal(5.2, 1), '5,2');
  assert.equal(decimal(-12.34, 1), '-12,3');
  assert.equal(decimal(2), '2,00');
  assert.equal(decimal(1234.5, 1), '1234,5');
  assert.equal(decimal('1.75'), '1,75');
  for (const value of [null, undefined, NaN, Infinity, '']) assert.equal(decimal(value), '-');
});

test('les trois pourcentages se partagent exactement 100 points', () => {
  assert.deepEqual(outcomePercentages({ home: 0.334, draw: 0.333, away: 0.333 }), {
    home: 34,
    draw: 33,
    away: 33
  });
  assert.deepEqual(outcomePercentages({ home: 0.335, draw: 0.335, away: 0.33 }), {
    home: 34,
    draw: 33,
    away: 33
  });
  assert.equal(outcomePercentages({ home: 0, draw: 0, away: 0 }), null);
  assert.equal(outcomePercentages({ home: 0.5, away: 0.5 }), null);
  assert.equal(probabilityPercent(0), 0);
  for (const value of [null, undefined, NaN, Infinity])
    assert.equal(probabilityPercent(value), null);
});
