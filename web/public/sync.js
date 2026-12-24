// Jira sync rules, kept free of DOM/db so they can be unit-tested (web/test/sync.test.mjs).
(function (root) {
  const sameHours = (a, b) => Math.abs((+a || 0) - b) < 0.01;
  // An entry without a start time is pushed to Jira as 09:00.
  const sameStart = (a, b) => (a || '') === b || (!a && b === '09:00');

  /**
   * Decide what one Jira worklog w {id,key,date,start,hours} means for the local entries.
   * → {type:'add', id} | {type:'update', entry, patch} | {type:'skip'} | {type:'check', entry, reason}
   */
  function planWorklog(entries, w) {
    // Worklog ids are only unique per Jira site, so the issue key has to match as well.
    const ex = entries.find((e) => e.jira === w.key && (e.jiraWorklogId === w.id || e.id === 'jw-' + w.id));
    if (ex) {
      if (ex.date !== w.date) return { type: 'check', entry: ex, reason: 'date' };
      const hoursOk = sameHours(ex.hours, w.hours), startOk = sameStart(ex.start, w.start);
      if (hoursOk && startOk) {
        return ex.jiraSynced && !ex.jiraStale ? { type: 'skip' } : { type: 'update', entry: ex, patch: { jiraSynced: true, jiraStale: false } };
      }
      // Jira wins only for entries that were in sync; unsent local edits are kept.
      if (!ex.jiraSynced || ex.jiraStale) return { type: 'check', entry: ex, reason: 'unsent' };
      return { type: 'update', entry: ex, patch: { hours: w.hours, start: startOk ? ex.start || '' : w.start } };
    }
    const here = entries.filter((e) => e.jira === w.key && e.date === w.date);
    const dup = here.find((e) => sameStart(e.start, w.start) && sameHours(e.hours, w.hours));
    if (dup) return dup.jiraStale ? { type: 'update', entry: dup, patch: { jiraSynced: true, jiraStale: false, jiraWorklogId: w.id } } : { type: 'skip' };
    // An entry still waiting to be fixed in Jira: its old worklog must not be imported as a second entry.
    const stale = here.find((e) => e.jiraStale);
    if (stale) return { type: 'check', entry: stale, reason: 'stale' };
    const id = 'jw-' + w.id;
    return { type: 'add', id: entries.some((e) => e.id === id) ? id + '-' + w.key : id };
  }

  root.DaylogSync = { planWorklog };
})(globalThis);
