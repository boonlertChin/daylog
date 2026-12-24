import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/sync.js';

const { planWorklog } = globalThis.DaylogSync;
const w = { id: '10', key: 'F2U-1', date: '2026-12-25', start: '09:00', hours: 1 };
const e = (o) => ({ id: 'a', jira: 'F2U-1', date: '2026-12-25', start: '09:00', hours: 1, jiraSynced: true, jiraWorklogId: '10', title: 'mine', ...o });

test('unchanged worklog is skipped, empty start equals 09:00', () => {
  assert.equal(planWorklog([e()], w).type, 'skip');
  assert.equal(planWorklog([e({ start: '' })], w).type, 'skip');
});
test('synced entry takes only hours/start from Jira', () => {
  assert.deepEqual(planWorklog([e()], { ...w, hours: 2 }).patch, { hours: 2, start: '09:00' });
  assert.deepEqual(planWorklog([e({ start: '' })], { ...w, hours: 2 }).patch, { hours: 2, start: '' });
});
test('unsent local edit is kept and flagged', () => {
  assert.equal(planWorklog([e({ jiraSynced: false, hours: 3 })], w).reason, 'unsent');
});
test('same worklog id on another issue (old site) is not touched', () => {
  const r = planWorklog([e({ id: 'jw-10', jira: 'FF2U-9' })], w);
  assert.deepEqual(r, { type: 'add', id: 'jw-10-F2U-1' });
});
test('date moved in Jira is flagged', () => {
  assert.equal(planWorklog([e({ date: '2026-12-24' })], w).reason, 'date');
});
test('stale entry: no duplicate import, cleared once Jira matches', () => {
  const s = e({ jiraStale: true, jiraWorklogId: null, hours: 2 });
  assert.equal(planWorklog([s], w).reason, 'stale');
  assert.deepEqual(planWorklog([s], { ...w, hours: 2 }).patch, { jiraSynced: true, jiraStale: false, jiraWorklogId: '10' });
});
test('unknown worklog is added', () => {
  assert.deepEqual(planWorklog([], w), { type: 'add', id: 'jw-10' });
});
