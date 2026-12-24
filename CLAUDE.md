# daylog — notes for Claude Code

- Personal timesheet + Jira worklog sync. UI text is Thai; keep it Thai.
- `web/index.html` holds the whole UI (HTML + CSS + one inline script). `web/public/runtime-shim.js` maps the old artifact runtime (`claude.use('db'|'mcp')`) onto the NestJS API.
- `api/` NestJS: `db/` (SQLite doc store, collections `entries` and `tasks` only), `jira/` (REST v3 proxy), `auth/` (GitHub OAuth, allow-list in `GITHUB_ALLOWED_USERS`).
- Timezone is fixed to +07:00 in the UI code; day capacity is 8 h (`CAP`).
- Never write real Jira worklogs while testing unless the user asks. Never commit `api/.env` or `seed/`.
- Data model:
  - entries: {date, start, hours, title, cat(meeting|dev|poc|internal|travel|leave), project, jira, jiraSynced, jiraWorklogId, source}
  - tasks: {title, est, due, pri, project, jira, status(todo|done), res{date:hours}, jiraStatus, jiraDone, keepOpen, doneDate, source}
