import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/focus.js';

const F = globalThis.DaylogFocus;
const M = 60000, T0 = Date.UTC(2026, 11, 28, 3);
const mk = () => F.start({ id: 'F2U-1', title: 'a', jira: 'F2U-1' }, T0);

test('one full slot is 25+5 = 0.5 h, and waiting afterwards is not counted', () => {
  const s = mk();
  assert.equal(F.advance(s, T0 + 24 * M), '');
  assert.equal(F.advance(s, T0 + 25 * M), 'break');
  assert.equal(F.advance(s, T0 + 30 * M), 'wait');
  F.finish(s, T0 + 50 * M);
  const t = F.totals(s, T0 + 90 * M);
  assert.deepEqual([t.work, t.rest, t.idle].map((x) => x / M), [25, 5, 20]);
  assert.equal(F.toHours(t.slot), 0.5);
});
test('a tab asleep for hours still counts a single slot', () => {
  const s = mk();
  assert.equal(F.advance(s, T0 + 600 * M), 'wait');
  assert.equal(F.totals(s, T0 + 600 * M).slot, 30 * M);
  assert.equal(s.rounds, 1);
});
test('two slots make 1 h', () => {
  const s = mk();
  F.advance(s, T0 + 40 * M); F.next(s, T0 + 40 * M); F.advance(s, T0 + 80 * M);
  assert.equal(s.rounds, 2);
  assert.equal(F.toHours(F.totals(s, T0 + 80 * M).slot), 1);
});
test('paused time is not counted and the countdown holds', () => {
  const s = mk();
  F.pause(s, T0 + 10 * M);
  assert.equal(F.remaining(s, T0 + 60 * M), 15 * M);
  F.resume(s, T0 + 60 * M);
  assert.equal(F.advance(s, T0 + 74 * M), '');
  assert.equal(F.advance(s, T0 + 75 * M), 'break');
});
test('skipping a break counts only the part that was used', () => {
  const s = mk();
  F.advance(s, T0 + 27 * M); F.next(s, T0 + 27 * M);
  assert.equal(F.totals(s, T0 + 27 * M).slot, 27 * M);
  assert.equal(s.phase, 'work');
});
test('ending a slot early logs the whole slot', () => {
  const hoursAt = (min, act) => { const s = mk(); F.advance(s, T0 + min * M); if (act) act(s); F.finish(s, T0 + min * M); return F.toHours(F.billable(s, s.end)); };
  assert.equal(hoursAt(1), 0.5);
  assert.equal(hoursAt(25), 0.5);
  assert.equal(hoursAt(27), 0.5);
  assert.equal(hoursAt(90), 0.5);
  assert.equal(hoursAt(10, (s) => F.pause(s, T0 + 10 * M)), 0.5);
  const s = mk();
  F.advance(s, T0 + 30 * M); F.next(s, T0 + 30 * M); F.finish(s, T0 + 33 * M);
  assert.equal(F.toHours(F.billable(s, s.end)), 1);
});
test('going back from the log form stays paused; hours never drop below 0.25', () => {
  const s = mk();
  F.finish(s, T0 + 3 * M); F.reopen(s);
  assert.equal(s.running, false);
  assert.equal(F.remaining(s, T0 + 99 * M), 22 * M);
  assert.equal(F.toHours(3 * M), 0.25);
});
