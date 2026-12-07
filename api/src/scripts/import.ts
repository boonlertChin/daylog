/** Usage: npm run import -- ../seed/export-2026-12-06.json */
import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { COLLECTIONS, DbService } from '../db/db.service';

const file = process.argv[2];
if (!file) {
  console.error('usage: npm run import -- <export.json>');
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { id: string }[]>;
const db = new DbService();
for (const col of COLLECTIONS) {
  const docs = data[col] || [];
  for (const d of docs) db.set(col, d.id, d);
  console.log(`${col}: ${docs.length} imported`);
}
db.onModuleDestroy();
