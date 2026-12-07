import { Controller, Get, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { GithubLoginGuard } from './guards';
import { SessionUser } from './github.strategy';

@Controller('auth')
export class AuthController {
  @Get('github')
  @UseGuards(GithubLoginGuard)
  login() {
    /* redirected to GitHub by the guard */
  }

  @Get('github/callback')
  @UseGuards(GithubLoginGuard)
  callback(@Res() res: Response) {
    res.redirect('/');
  }

  @Get('me')
  me(@Req() req: Request) {
    const u = req.user as SessionUser | undefined;
    return { signedIn: !!u, username: u?.username ?? null };
  }

  @Get('logout')
  logout(@Req() req: Request, @Res() res: Response) {
    req.logout(() => req.session.destroy(() => res.redirect('/auth/github')));
  }
}
