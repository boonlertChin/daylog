// Runs against the build: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const dir = mkdtempSync(join(tmpdir(), 'daylog-'));
process.env.DB_PATH = join(dir, 't.db');
const { DbService } = require('../dist-test/db/db.service');
const { SqliteSessionStore } = require('../dist-test/db/session.store');
const { ExportController } = require('../dist-test/db/export.controller');

test.after(() => rmSync(dir, { recursive: true, force: true }));

const call = (fn) => new Promise((ok, no) => fn((e, v) => (e ? no(e) : ok(v))));
const sess = (ms) => ({ cookie: { expires: new Date(Date.now() + ms) }, passport: { user: 'u' } });

test('session survives a restart, expires and can be destroyed', async () => {
  let db = new DbService();
  await call((d) => new SqliteSessionStore(db).set('a', sess(60000), d));
  await call((d) => new SqliteSessionStore(db).set('old', sess(-1000), d));
  db.onModuleDestroy();
  db = new DbService();
  const store = new SqliteSessionStore(db);
  assert.equal((await call((d) => store.get('a', d))).passport.user, 'u');
  assert.equal(await call((d) => store.get('old', d)), null);
  await call((d) => store.destroy('a', d));
  assert.equal(await call((d) => store.get('a', d)), null);
  db.onModuleDestroy();
});

test('export holds entries and tasks only', () => {
  const db = new DbService();
  db.set('entries', 'e1', { title: 'x' });
  db.kvSet('jira_oauth', { refreshToken: 'secret-token' });
  let body;
  new ExportController(db).download({ attachment() { return this; }, send(b) { body = b; } });
  assert.deepEqual(JSON.parse(body), { entries: [{ id: 'e1', title: 'x' }], tasks: [] });
  assert.ok(!body.includes('secret-token'));
  db.onModuleDestroy();
});
