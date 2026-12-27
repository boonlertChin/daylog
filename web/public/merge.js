// Merging log entries of the same job, kept free of DOM/db so it can be unit-tested (web/test/merge.test.mjs).
(function (root) {
  // Entries already in Jira stay out: the app cannot delete their worklogs, so the hours would count twice.
  const mergeable = (e) => !e.jiraSynced && !e.jiraStale && !e.jiraWorklogId;
  const keyOf = (e) => JSON.stringify([e.date, e.cat, e.jira ? ['jira', e.jira] : ['title', e.title, e.project || '']]);
  const recordsOf = (e) => (e.records && e.records.length ? e.records : [{ id: e.id, start: e.start || '', hours: +e.hours || 0, title: e.title }]);
  const byStart = (a, b) => (a.start || '99').localeCompare(b.start || '99');
  // The card to keep: earliest start, then one that was merged before, then a stable id order.
  const order = (a, b) => byStart(a, b) || (b.records ? 1 : 0) - (a.records ? 1 : 0) || a.id.localeCompare(b.id);

  /** Groups of two or more entries that can become one, each sorted with the entry to keep first. */
  function groups(entries) {
    const g = {};
    entries.filter(mergeable).forEach((e) => (g[keyOf(e)] = g[keyOf(e)] || []).push(e));
    return Object.values(g).filter((l) => l.length > 1).map((l) => [...l].sort(order));
  }

  /**
   * What to write for one group: update `id` with `patch`, then delete `remove`.
   * An entry already listed in the kept card's records is only deleted, so an interrupted merge can be run again.
   */
  function plan(group) {
    const [keep, ...rest] = group;
    const records = [...recordsOf(keep)], seen = new Set(records.map((r) => r.id));
    let hours = +keep.hours || 0;
    for (const e of rest) {
      if (seen.has(e.id)) continue;
      hours += +e.hours || 0;
      for (const r of recordsOf(e)) { records.push(r); seen.add(r.id); }
    }
    return { id: keep.id, patch: { hours: Math.round(hours * 100) / 100, records: records.sort(byStart) }, remove: rest.map((e) => e.id) };
  }

  root.DaylogMerge = { groups, plan };
})(globalThis);
