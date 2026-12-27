// Focus timer rules, kept free of DOM/db so they can be unit-tested (web/test/focus.test.mjs).
// All times are ms timestamps passed in as `now`, so a throttled, reloaded or sleeping tab stays correct.
(function (root) {
  const MIN = 60000, WORK = 25 * MIN, REST = 5 * MIN;

  /** phase: work → break → wait. `left` is what remained of the phase at `mark`. */
  const start = (task, now) => ({
    id: 'fc-' + now.toString(36), taskId: task.id, title: task.title, project: task.project || '', jira: task.jira || '',
    start: now, phase: 'work', left: WORK, mark: now, running: true, work: 0, rest: 0, rounds: 0, end: null,
  });

  const ran = (s, now) => (s.running ? Math.max(0, now - s.mark) : 0);
  const remaining = (s, now) => Math.max(0, s.left - ran(s, now));

  /** One slot is 25+5: the break counts as work time. Paused and waiting time does not. */
  function totals(s, now) {
    const work = s.work + (s.phase === 'work' ? ran(s, now) : 0);
    const rest = s.rest + (s.phase === 'break' ? ran(s, now) : 0);
    return { work, rest, slot: work + rest, idle: Math.max(0, (s.end || now) - s.start - work - rest) };
  }

  /** Time to log: ending a slot early still counts that slot as a full 25+5. */
  function billable(s, now) {
    const rest = s.phase === 'work' ? remaining(s, now) + REST : s.phase === 'break' ? remaining(s, now) : 0;
    return totals(s, now).slot + rest;
  }

  /** Moves past every phase that has ended. Returns the phase it is in now, or '' if nothing ended. */
  function advance(s, now) {
    let hit = '';
    while (s.running && now - s.mark >= s.left) {
      const end = s.mark + s.left;
      if (s.phase === 'work') {
        s.work += s.left; s.rounds++;
        Object.assign(s, { phase: 'break', left: REST, mark: end });
      } else {
        // After a break wait for a click, so time away from the desk is never counted.
        s.rest += s.left;
        Object.assign(s, { phase: 'wait', left: 0, running: false });
      }
      hit = s.phase;
    }
    return hit;
  }

  function pause(s, now) {
    if (!s.running) return;
    const d = ran(s, now);
    s[s.phase === 'work' ? 'work' : 'rest'] += d;
    s.left -= d;
    s.running = false;
  }
  function resume(s, now) { if (s.phase !== 'wait') Object.assign(s, { mark: now, running: true }); }
  function next(s, now) { pause(s, now); Object.assign(s, { phase: 'work', left: WORK, mark: now, running: true }); }
  /** Stops the clock for the log form; `end` marks that the form is open. */
  function finish(s, now) { pause(s, now); s.end = now; }
  function reopen(s) { s.end = null; }

  /** Entries use 0.25 h steps: total first, round once, never below one step. */
  const toHours = (ms) => Math.max(0.25, Math.round(ms / MIN / 15) / 4);

  root.DaylogFocus = { WORK, REST, start, remaining, totals, billable, advance, pause, resume, next, finish, reopen, toHours };
})(globalThis);
