import { BadRequestException, Injectable, NotFoundException, OnModuleDestroy } from '@nestjs/common';
import Database from 'better-sqlite3';
import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const COLLECTIONS = ['entries', 'tasks'] as const;
export type Doc = Record<string, unknown> & { id: string };

/** Tiny document store on SQLite: one row per document, JSON in `data`. */
@Injectable()
export class DbService implements OnModuleDestroy {
  private readonly db: Database.Database;

  constructor() {
    const path = process.env.DB_PATH || './data/timesheet.db';
    mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.db.pragma('journal_mode = WAL');
    this.db.exec(`CREATE TABLE IF NOT EXISTS docs (
      col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY (col, id))`);
    // Server-only key/value (e.g. Jira OAuth tokens) — never exposed through /api/db.
    this.db.exec(`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at TEXT NOT NULL)`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL)`);
  }

  kvGet<T = unknown>(k: string): T | null {
    const r = this.db.prepare('SELECT v FROM kv WHERE k = ?').get(k) as { v: string } | undefined;
    return r ? (JSON.parse(r.v) as T) : null;
  }

  kvSet(k: string, v: unknown) {
    this.db
      .prepare(`INSERT INTO kv (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at`)
      .run(k, JSON.stringify(v), new Date().toISOString());
  }

  kvDelete(k: string) {
    this.db.prepare('DELETE FROM kv WHERE k = ?').run(k);
  }

  sessionGet<T>(sid: string): T | null {
    const r = this.db.prepare('SELECT data FROM sessions WHERE sid = ? AND expires > ?').get(sid, Date.now()) as { data: string } | undefined;
    return r ? (JSON.parse(r.data) as T) : null;
  }

  sessionSet(sid: string, data: unknown, expires: number) {
    this.db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    this.db
      .prepare(`INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?) ON CONFLICT (sid) DO UPDATE SET data = excluded.data, expires = excluded.expires`)
      .run(sid, JSON.stringify(data), expires);
  }

  sessionDelete(sid: string) {
    this.db.prepare('DELETE FROM sessions WHERE sid = ?').run(sid);
  }

  onModuleDestroy() {
    this.db.close();
  }

  private check(col: string) {
    if (!(COLLECTIONS as readonly string[]).includes(col)) throw new BadRequestException(`unknown collection ${col}`);
  }

  private clean(data: unknown): Record<string, unknown> {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new BadRequestException('body must be an object');
    const { id: _id, ...rest } = data as Record<string, unknown>;
    return rest;
  }

  list(col: string): Doc[] {
    this.check(col);
    const rows = this.db.prepare('SELECT id, data FROM docs WHERE col = ?').all(col) as { id: string; data: string }[];
    return rows.map((r) => ({ id: r.id, ...JSON.parse(r.data) }));
  }

  get(col: string, id: string): Doc | null {
    this.check(col);
    const r = this.db.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').get(col, id) as { data: string } | undefined;
    return r ? { id, ...JSON.parse(r.data) } : null;
  }

  set(col: string, id: string, data: unknown) {
    this.check(col);
    this.db
      .prepare(
        `INSERT INTO docs (col, id, data, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
      )
      .run(col, id, JSON.stringify(this.clean(data)), new Date().toISOString());
    return { id };
  }

  /** Shallow merge, like Firestore update() with top-level fields. */
  update(col: string, id: string, patch: unknown) {
    const cur = this.get(col, id);
    if (!cur) throw new NotFoundException(`${col}/${id} not found`);
    const { id: _id, ...rest } = cur;
    return this.set(col, id, { ...rest, ...this.clean(patch) });
  }

  delete(col: string, id: string) {
    this.check(col);
    this.db.prepare('DELETE FROM docs WHERE col = ? AND id = ?').run(col, id);
    return { id };
  }

  add(col: string, data: unknown) {
    const id = randomBytes(15).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    return this.set(col, id, data);
  }
}
