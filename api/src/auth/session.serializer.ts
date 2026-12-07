import { Injectable } from '@nestjs/common';
import { PassportSerializer } from '@nestjs/passport';
import { SessionUser } from './github.strategy';

@Injectable()
export class SessionSerializer extends PassportSerializer {
  serializeUser(user: SessionUser, done: (err: unknown, u?: SessionUser) => void) {
    done(null, user);
  }
  deserializeUser(payload: SessionUser, done: (err: unknown, u?: SessionUser) => void) {
    done(null, payload);
  }
}
