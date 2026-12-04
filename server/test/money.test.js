import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, penaltyFor, dueItems } from '../src/money.js';

test('schedule sums exactly to financed, remainder on last', () => {
  const s = buildSchedule({ financed: 100_000_01, frequency: 'Monthly', years: 1, start: new Date(2026, 0, 10) });
  assert.equal(s.length, 12);
  assert.equal(s.reduce((a, i) => a + i.amount, 0), 100_000_01);
  assert.equal(s[0].amount, 8_333_33);
  assert.equal(s[11].amount, 8_333_38);
  assert.equal(s[0].status, 'due');
  assert.equal(s[0].no, 1);
});

test('due date clamps to month end', () => {
  const s = buildSchedule({ financed: 1200, frequency: 'Monthly', years: 1, start: new Date(2026, 0, 31) });
  assert.deepEqual([s[0].dueDate.getMonth(), s[0].dueDate.getDate()], [1, 28]);
  assert.deepEqual([s[1].dueDate.getMonth(), s[1].dueDate.getDate()], [2, 31]);
});

test('quarterly and annual counts', () => {
  assert.equal(buildSchedule({ financed: 400, frequency: 'Quarterly', years: 2, start: new Date(2026, 0, 1) }).length, 8);
  assert.equal(buildSchedule({ financed: 400, frequency: 'Annually', years: 2, start: new Date(2026, 0, 1) }).length, 2);
});

test('penalty 3% only when late', () => {
  const item = { amount: 10_000_00, dueDate: new Date(2026, 2, 10) };
  assert.equal(penaltyFor(item, new Date(2026, 2, 10, 18)), 0);
  assert.equal(penaltyFor(item, new Date(2026, 2, 11)), 300_00);
});

test('dueItems returns unpaid items up to a date', () => {
  const s = buildSchedule({ financed: 1200, frequency: 'Monthly', years: 1, start: new Date(2026, 0, 10) });
  s[0].status = 'paid';
  const d = dueItems(s, new Date(2026, 3, 30));
  assert.deepEqual(d.map(i => i.no), [2, 3]);
});
