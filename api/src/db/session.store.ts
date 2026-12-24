import { SessionData, Store } from 'express-session';
import { DbService } from './db.service';

type Done = (err?: unknown) => void;

/** Sessions in the same SQLite file as the data, so a restart or deploy keeps you signed in. */
export class SqliteSessionStore extends Store {
  constructor(private readonly db: DbService) {
    super();
  }

  get(sid: string, done: (err: unknown, s?: SessionData | null) => void) {
    try {
      done(null, this.db.sessionGet<SessionData>(sid));
    } catch (e) {
      done(e);
    }
  }

  set(sid: string, s: SessionData, done?: Done) {
    try {
      const expires = s.cookie.expires ? new Date(s.cookie.expires).getTime() : Date.now() + 24 * 3600 * 1000;
      this.db.sessionSet(sid, s, expires);
      done?.();
    } catch (e) {
      done?.(e);
    }
  }

  touch(sid: string, s: SessionData, done?: () => void) {
    this.set(sid, s, done);
  }

  destroy(sid: string, done?: Done) {
    try {
      this.db.sessionDelete(sid);
      done?.();
    } catch (e) {
      done?.(e);
    }
  }
}
