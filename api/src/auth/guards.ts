import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';

/** Starts the GitHub OAuth flow, and on callback stores the user in the session. */
@Injectable()
export class GithubLoginGuard extends AuthGuard('github') {
  async canActivate(ctx: ExecutionContext) {
    const ok = (await super.canActivate(ctx)) as boolean;
    await super.logIn(ctx.switchToHttp().getRequest());
    return ok;
  }
}

/** Lets a request through only when the session holds an allowed GitHub user. */
@Injectable()
export class SignedInGuard implements CanActivate {
  canActivate(ctx: ExecutionContext) {
    if (ctx.switchToHttp().getRequest<Request>().isAuthenticated()) return true;
    throw new UnauthorizedException('sign in with GitHub at /auth/github');
  }
}
