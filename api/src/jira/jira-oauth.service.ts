import { HttpException, Injectable } from '@nestjs/common';
import { DbService } from '../db/db.service';

const AUTH = 'https://auth.atlassian.com';
const API = 'https://api.atlassian.com';
const SCOPES = ['read:jira-work', 'write:jira-work', 'read:jira-user', 'offline_access'];
const KV_KEY = 'jira_oauth';

interface Stored {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
  cloudId: string;
  siteUrl: string;
}

const authErr = (message: string) => new HttpException({ code: 'jira_auth', message }, 502);

/**
 * Jira Cloud OAuth 2.0 (3LO) — used when JIRA_OAUTH_CLIENT_ID is set.
 * Connect once at /auth/jira; tokens live in SQLite (kv table) and refresh themselves.
 * Atlassian rotates refresh tokens, so every refresh saves the new one.
 */
@Injectable()
export class JiraOAuthService {
  private refreshing: Promise<Stored> | null = null;

  constructor(private readonly db: DbService) {}

  static enabled() {
    return !!process.env.JIRA_OAUTH_CLIENT_ID;
  }

  private cfg() {
    const { JIRA_OAUTH_CLIENT_ID: id, JIRA_OAUTH_CLIENT_SECRET: secret, JIRA_OAUTH_CALLBACK_URL: callback } = process.env;
    if (!id || !secret || !callback) throw authErr('ตั้ง JIRA_OAUTH_CLIENT_ID / JIRA_OAUTH_CLIENT_SECRET / JIRA_OAUTH_CALLBACK_URL ใน api/.env ให้ครบ');
    return { id, secret, callback };
  }

  authorizeUrl(state: string) {
    const { id, callback } = this.cfg();
    const q = new URLSearchParams({
      audience: 'api.atlassian.com',
      client_id: id,
      scope: SCOPES.join(' '),
      redirect_uri: callback,
      state,
      response_type: 'code',
      prompt: 'consent',
    });
    return `${AUTH}/authorize?${q}`;
  }

  private async token(body: Record<string, string>) {
    const { id, secret } = this.cfg();
    let r: Response;
    try {
      r = await fetch(`${AUTH}/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ client_id: id, client_secret: secret, ...body }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (e) {
      throw new HttpException({ code: 'upstream_error', message: String((e as Error).message || e) }, 502);
    }
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      throw authErr(`Atlassian OAuth ${r.status}: ${j.error_description || j.error || 'token request failed'} — เชื่อม Jira ใหม่ที่ /auth/jira`);
    }
    return j as { access_token: string; refresh_token?: string; expires_in: number };
  }

  /** Callback step: code → tokens → pick the site matching JIRA_SITE → save. */
  async exchange(code: string) {
    const t = await this.token({ grant_type: 'authorization_code', code, redirect_uri: this.cfg().callback });
    if (!t.refresh_token) throw authErr('Atlassian ไม่ส่ง refresh token มา (ต้องมี scope offline_access)');
    const r = await fetch(`${API}/oauth/token/accessible-resources`, {
      headers: { Authorization: `Bearer ${t.access_token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    const sites = ((await r.json().catch(() => [])) as { id: string; url: string }[]) || [];
    const want = (process.env.JIRA_SITE || 'ff2u2.atlassian.net').toLowerCase();
    const site = sites.find((s) => s.url.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '') === want);
    if (!site) {
      throw authErr(`token นี้เข้า ${want} ไม่ได้ (เข้าได้: ${sites.map((s) => s.url).join(', ') || 'ไม่มี'}) — admin อาจยังไม่อนุมัติแอป`);
    }
    const s: Stored = {
      accessToken: t.access_token,
      refreshToken: t.refresh_token,
      expiresAt: Date.now() + t.expires_in * 1000,
      cloudId: site.id,
      siteUrl: site.url,
    };
    this.db.kvSet(KV_KEY, s);
    return { siteUrl: s.siteUrl };
  }

  status() {
    const s = this.db.kvGet<Stored>(KV_KEY);
    return { mode: 'oauth', connected: !!s, siteUrl: s?.siteUrl ?? null };
  }

  disconnect() {
    this.db.kvDelete(KV_KEY);
  }

  private stored() {
    const s = this.db.kvGet<Stored>(KV_KEY);
    if (!s) throw authErr('ยังไม่ได้เชื่อม Jira — เปิด /auth/jira เพื่อเชื่อม');
    return s;
  }

  private refresh(): Promise<Stored> {
    // One refresh at a time: the old refresh token dies once it has been used.
    this.refreshing ??= (async () => {
      try {
        const cur = this.stored();
        const t = await this.token({ grant_type: 'refresh_token', refresh_token: cur.refreshToken });
        const next: Stored = {
          ...cur,
          accessToken: t.access_token,
          refreshToken: t.refresh_token || cur.refreshToken,
          expiresAt: Date.now() + t.expires_in * 1000,
        };
        this.db.kvSet(KV_KEY, next);
        return next;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  /** Base URL + Authorization header; refreshes when the access token is about to expire (or `force`). */
  async credentials(force = false) {
    let s = this.stored();
    if (force || s.expiresAt - Date.now() < 60_000) s = await this.refresh();
    return { base: `${API}/ex/jira/${s.cloudId}`, authorization: `Bearer ${s.accessToken}` };
  }
}
