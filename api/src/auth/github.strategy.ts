import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-github2';

export interface SessionUser {
  id: string;
  username: string;
}

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor() {
    super({
      clientID: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      callbackURL: process.env.GITHUB_CALLBACK_URL!,
      scope: [], // public profile only
    });
  }

  validate(_accessToken: string, _refreshToken: string, profile: Profile): SessionUser {
    const allowed = (process.env.GITHUB_ALLOWED_USERS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const username = String(profile.username || '');
    if (!allowed.includes(username.toLowerCase())) {
      throw new UnauthorizedException(`GitHub user "${username}" is not allowed`);
    }
    return { id: String(profile.id), username };
  }
}
