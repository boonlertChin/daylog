import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/merge.js';

const { groups, plan } = globalThis.DaylogMerge;
const e = (id, o) => ({ id, date: '2026-12-28', start: '01:30', hours: 0.5, title: 'a', cat: 'dev', jira: 'F2U-1', jiraSynced: false, ...o });
const apply = (list, p) => list.filter((x) => !p.remove.includes(x.id)).map((x) => (x.id === p.id ? { ...x, ...p.patch } : x));

test('same job becomes one card with every round in it', () => {
  const list = [e('c', { start: '01:31' }), e('a'), e('b')];
  const p = plan(groups(list)[0]);
  assert.equal(p.id, 'a');
  assert.equal(p.patch.hours, 1.5);
  assert.deepEqual(p.patch.records.map((r) => r.start), ['01:30', '01:30', '01:31']);
  assert.deepEqual(p.remove.sort(), ['b', 'c']);
});
test('other days, cards, categories and entries already in Jira stay apart', () => {
  const list = [e('a'), e('b', { date: '2026-12-29' }), e('c', { jira: 'F2U-2' }), e('d', { cat: 'meeting' }), e('f', { jiraSynced: true }), e('g', { jiraStale: true }), e('h', { jiraWorklogId: '9' })];
  assert.equal(groups(list).length, 0);
});
test('jobs without a Jira key match on title and project', () => {
  const list = [e('a', { jira: '' }), e('b', { jira: '' }), e('c', { jira: '', title: 'other' }), e('d', { jira: '', project: 'X' })];
  assert.deepEqual(groups(list).map((g) => g.map((x) => x.id)), [['a', 'b']]);
});
test('a later round can be merged into a merged card', () => {
  let list = [e('a'), e('b')];
  list = [...apply(list, plan(groups(list)[0])), e('c', { start: '03:00', hours: 1 })];
  const p = plan(groups(list)[0]);
  assert.equal(p.patch.hours, 2);
  assert.equal(p.patch.records.length, 3);
});
test('running an interrupted merge again does not add hours twice', () => {
  const list = [e('a'), e('b'), e('c')], p = plan(groups(list)[0]);
  const half = list.filter((x) => x.id !== 'b').map((x) => (x.id === p.id ? { ...x, ...p.patch } : x));
  const again = plan(groups(half)[0]);
  assert.equal(again.patch.hours, 1.5);
  assert.equal(again.patch.records.length, 3);
  assert.deepEqual(again.remove, ['c']);
});
