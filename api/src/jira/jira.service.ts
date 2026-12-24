import { BadRequestException, HttpException, Injectable } from '@nestjs/common';
import { JiraOAuthService } from './jira-oauth.service';

const KEY = /^[A-Z][A-Z0-9_]*-\d+$/;
const NUM = /^\d+$/;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Plain text → Atlassian Document Format (Jira REST v3 needs ADF for comments). */
const adf = (text: string) => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

export interface WorklogInput {
  timeSpent?: string;
  timeSpentSeconds?: number;
  started?: string; // 2026-12-04T08:00:00.000+0700
  comment?: string;
}

/**
 * Jira Cloud REST v3 — OAuth 2.0 (3LO) or an API token (Basic auth).
 * Errors come back as 502 { code, message } so the browser never mistakes them for "session expired".
 *   code jira_auth      → not connected / token wrong or expired (401)
 *   code jira_error     → Jira refused the request (other 4xx, incl. 403 no permission)
 *   code upstream_error → Jira down / network — the write may or may not have happened
 */
@Injectable()
export class JiraService {
  constructor(private readonly oauth: JiraOAuthService) {}

  /**
   * Three ways to reach Jira, picked from api/.env:
   *  - JIRA_OAUTH_CLIENT_ID set → OAuth 2.0 (3LO), Bearer via api.atlassian.com/ex/jira/<cloudId> (connect at /auth/jira)
   *  - JIRA_CLOUD_ID set        → scoped API token, Basic via the same gateway
   *  - otherwise                → classic API token, Basic via https://<site>
   */
  private async credentials(force = false): Promise<{ base: string; authorization: string }> {
    if (JiraOAuthService.enabled()) return this.oauth.credentials(force);
    const { JIRA_EMAIL, JIRA_API_TOKEN, JIRA_CLOUD_ID } = process.env;
    if (!JIRA_EMAIL || !JIRA_API_TOKEN) {
      throw new HttpException({ code: 'jira_auth', message: 'ยังไม่ได้ตั้ง JIRA_EMAIL / JIRA_API_TOKEN ใน api/.env' }, 502);
    }
    return {
      base: JIRA_CLOUD_ID ? `https://api.atlassian.com/ex/jira/${JIRA_CLOUD_ID}` : `https://${process.env.JIRA_SITE || 'ff2u2.atlassian.net'}`,
      authorization: 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64'),
    };
  }

  private async call<T = any>(path: string, init: RequestInit = {}, retry = true, authRetry = true): Promise<T> {
    const { base, authorization } = await this.credentials(); // throws jira_auth when not configured / not connected
    let r: Response;
    try {
      r = await fetch(base + path, {
        ...init,
        headers: { Authorization: authorization, Accept: 'application/json', 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw new HttpException({ code: 'upstream_error', message: String((e as Error).message || e) }, 502);
    }
    if (r.status === 429 && retry) {
      const s = Number(r.headers.get('retry-after')) || 2;
      await sleep(Math.min(s, 30) * 1000);
      return this.call(path, init, false, authRetry);
    }
    // OAuth access token revoked/expired early: refresh once and retry (401 means Jira did nothing, so a retry is safe).
    if (r.status === 401 && authRetry && JiraOAuthService.enabled()) {
      await this.credentials(true);
      return this.call(path, init, retry, false);
    }
    const text = await r.text();
    let body: any = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!r.ok) {
      const msg =
        [...(body?.errorMessages || []), ...Object.values(body?.errors || {})].join('; ') || text.slice(0, 300) || r.statusText;
      // 403 is usually "no permission on this issue", not a bad token — let Jira's message through.
      const code = r.status === 401 ? 'jira_auth' : r.status >= 500 ? 'upstream_error' : 'jira_error';
      const hint = r.status === 401 ? (JiraOAuthService.enabled() ? ' — เชื่อม Jira ใหม่ที่ /auth/jira' : ' — แก้ token ใน api/.env แล้ว restart') : '';
      throw new HttpException({ code, message: `Jira ${r.status}: ${msg}${hint}` }, 502);
    }
    return body as T;
  }

  /** /search/jql pages with nextPageToken and returns no total. */
  async search(jql: string, fields: string[] = ['summary'], maxResults = 50) {
    if (!jql) throw new BadRequestException('jql required');
    const issues: any[] = [];
    let next: string | undefined;
    do {
      const q = new URLSearchParams({ jql, fields: fields.join(','), maxResults: String(Math.min(100, maxResults - issues.length)) });
      if (next) q.set('nextPageToken', next);
      const page = await this.call<{ issues?: any[]; nextPageToken?: string; isLast?: boolean }>(`/rest/api/3/search/jql?${q}`);
      issues.push(...(page.issues || []));
      next = page.isLast === false ? page.nextPageToken : undefined;
    } while (next && issues.length < maxResults);
    return { issues };
  }

  async myself() {
    const u = await this.call<{ accountId: string; displayName: string }>('/rest/api/3/myself');
    return { accountId: u.accountId, displayName: u.displayName };
  }

  async worklogs(key: string, startedAfter?: string, startedBefore?: string) {
    if (!KEY.test(key)) throw new BadRequestException('bad issue key');
    const q = new URLSearchParams({ maxResults: '5000' });
    for (const [k, v] of [['startedAfter', startedAfter], ['startedBefore', startedBefore]] as const) {
      if (v == null || v === '') continue;
      if (!NUM.test(v)) throw new BadRequestException(`${k} must be epoch ms`);
      q.set(k, v);
    }
    const r = await this.call<{ worklogs?: any[] }>(`/rest/api/3/issue/${key}/worklog?${q}`);
    return { worklogs: r.worklogs || [] };
  }

  async saveWorklog(key: string, input: WorklogInput, worklogId?: string) {
    if (!KEY.test(key)) throw new BadRequestException('bad issue key');
    if (worklogId && !NUM.test(worklogId)) throw new BadRequestException('bad worklog id');
    const body: Record<string, unknown> = {};
    if (input.timeSpentSeconds) body.timeSpentSeconds = Math.round(input.timeSpentSeconds);
    else if (input.timeSpent) body.timeSpent = input.timeSpent;
    else throw new BadRequestException('timeSpent or timeSpentSeconds required');
    if (input.started) body.started = input.started;
    if (input.comment) body.comment = adf(String(input.comment));
    const path = `/rest/api/3/issue/${key}/worklog${worklogId ? '/' + worklogId : ''}`;
    const r = await this.call<{ id: string }>(path, { method: worklogId ? 'PUT' : 'POST', body: JSON.stringify(body) });
    return { id: String(r.id) };
  }
}
