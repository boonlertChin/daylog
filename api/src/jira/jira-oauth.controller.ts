import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { SignedInGuard } from '../auth/guards';
import { JiraOAuthService } from './jira-oauth.service';

type Sess = { jiraOAuthState?: string };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Connect Jira with OAuth 2.0 (3LO). Only for the signed-in GitHub user. */
@Controller('auth/jira')
@UseGuards(SignedInGuard)
export class JiraOAuthController {
  constructor(private readonly oauth: JiraOAuthService) {}

  @Get()
  start(@Req() req: Request, @Res() res: Response) {
    const state = randomBytes(24).toString('base64url');
    (req.session as Sess).jiraOAuthState = state;
    req.session.save(() => res.redirect(this.oauth.authorizeUrl(state)));
  }

  @Get('callback')
  async callback(@Req() req: Request, @Res() res: Response, @Query() q: Record<string, string>) {
    const sess = req.session as Sess;
    const expected = sess.jiraOAuthState;
    delete sess.jiraOAuthState;
    const fail = (msg: string) =>
      res.status(400).type('html').send(`<meta charset="utf-8"><p>เชื่อม Jira ไม่สำเร็จ: ${esc(msg)}</p><p><a href="/auth/jira">ลองใหม่</a> · <a href="/">กลับหน้าแอป</a></p>`);
    if (q.error) return fail(`${q.error} ${q.error_description || ''}`);
    if (!q.code || !expected || q.state !== expected) return fail('state ไม่ตรง — เริ่มใหม่จาก /auth/jira');
    try {
      await this.oauth.exchange(q.code);
    } catch (e: any) {
      return fail(e?.response?.message || e?.message || String(e));
    }
    res.redirect('/');
  }

  @Get('status')
  status() {
    if (!JiraOAuthService.enabled()) return { mode: 'token', connected: !!process.env.JIRA_API_TOKEN, siteUrl: null };
    return this.oauth.status();
  }

  @Get('disconnect')
  disconnect(@Res() res: Response) {
    this.oauth.disconnect();
    res.redirect('/');
  }
}
