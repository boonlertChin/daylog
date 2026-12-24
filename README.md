# daylog

Personal timesheet that syncs with **Jira worklogs** and plans the day with a **work queue**:
log time, reserve hours for Jira cards, see how full today / this week / this month is.

- Frontend: one page (`web/index.html`), built with Vite
- Backend: NestJS (`api/`) — SQLite storage, GitHub sign-in (single user), Jira Cloud REST v3 proxy

```
browser ── /api/db/*   ──► NestJS ──► SQLite (api/data/timesheet.db)
        ── /api/jira/* ──► NestJS ──► Jira Cloud REST v3 (OAuth 2.0 or API token)
        ── /auth/*     ──► GitHub OAuth (allow-listed usernames)
```

## Setup

1. **Node 20+**, then `npm run setup`
2. `cp api/.env.example api/.env` and fill in:
   - **GitHub OAuth App** — github.com/settings/developers → *New OAuth App*
     - Homepage URL: `http://localhost:5173`
     - Callback URL: `http://localhost:5173/auth/github/callback`
     - copy Client ID / Client Secret; set `GITHUB_ALLOWED_USERS` to your GitHub username
   - **Jira** — one of:
     - **OAuth 2.0 (3LO)** — use this when your admin blocks API tokens.
       developer.atlassian.com/console/myapps → *Create* → *OAuth 2.0 integration*
       - *Permissions* → Jira API → add `read:jira-work`, `write:jira-work`, `read:jira-user`
       - *Authorization* → callback URL `http://localhost:5173/auth/jira/callback`
       - *Settings* → copy Client ID / Secret → `JIRA_OAUTH_CLIENT_ID`, `JIRA_OAUTH_CLIENT_SECRET`
       - after the app is running, open `http://localhost:5173/auth/jira` once and accept.
         Tokens are kept in SQLite (`kv` table) and refresh themselves; `/auth/jira/status` shows the state,
         `/auth/jira/disconnect` forgets them. If your org restricts user-installed apps, an admin must approve it.
     - **API token** — id.atlassian.com/manage-profile/security/api-tokens
       → `JIRA_EMAIL`, `JIRA_API_TOKEN` (tokens expire — max 1 year; note the date)
       - if your admin allows only **"Create API token with scopes"**: pick scopes `read:jira-work`, `write:jira-work`, `read:jira-user`,
         and set `JIRA_CLOUD_ID` (from `https://<site>/_edge/tenant_info`) — requests then go through `api.atlassian.com/ex/jira/<cloudId>`
   - `SESSION_SECRET` — any long random string (`openssl rand -hex 32`)
3. Import existing data (optional): `npm run import -- ../seed/export-YYYY-MM-DD.json`

## Run (dev)

Two terminals:

```
npm run dev:api     # NestJS on :3000
npm run dev:web     # Vite on :5173  → open http://localhost:5173
```

## Run (prod, one process)

```
npm run build
NODE_ENV=production npm start   # serves web/dist + API on :PORT
```
Set `GITHUB_CALLBACK_URL=https://<host>/auth/github/callback` (and the same in the OAuth App).
SQLite is a file: host it where the disk persists (your machine, a VM, or Azure App Service with `DB_PATH=/home/data/timesheet.db`), not on serverless.

## Deploy (Railway)

`railway.json` sets the build, start and healthcheck. Mount a volume at `/data` and set `DB_PATH=/data/timesheet.db`,
`NODE_ENV=production` and the variables from `api/.env.example` with production callback URLs.
Back up with the download link at the bottom of the page (`/api/export`; tokens are not included).

## How the frontend talks to the backend

The page was first built as a Claude artifact and called `claude.use('db')` and `claude.use('mcp')`.
`web/public/runtime-shim.js` provides those same two objects on top of `/api/db` and `/api/jira`,
so the app code is unchanged. Replace those calls with plain `fetch` whenever convenient, then delete the shim.

## API

| Method | Path | |
|---|---|---|
| GET | `/api/db/:col` | list `entries` or `tasks` |
| POST | `/api/db/:col` | add (returns `{id}`) |
| PUT / PATCH / DELETE | `/api/db/:col/:id` | set / shallow-merge / delete |
| POST | `/api/jira/search` | `{jql, fields, maxResults}` → `/rest/api/3/search/jql` (follows `nextPageToken`) |
| GET | `/api/jira/myself` | accountId |
| GET | `/api/jira/issue/:key/worklog?startedAfter=&startedBefore=` | worklogs (ms epoch) |
| POST / PUT | `/api/jira/issue/:key/worklog[/:id]` | `{timeSpent, started, comment}` — comment sent as ADF |

Jira errors return `502 {code, message}`: `jira_auth` (not connected / token), `jira_error` (Jira refused), `upstream_error` (network/5xx — a write may or may not have landed; check Jira before retrying).

## License

MIT
