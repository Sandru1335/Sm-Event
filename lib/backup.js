// Copie de siguranță a bazei de date: toate tabelele într-un fișier JSON comprimat (.json.gz).
// Merge la fel pe SQLite și pe PostgreSQL. Pozele și video-urile din data/uploads nu intră aici.

import zlib from 'node:zlib';
import { getDb } from './db.js';

export const BACKUP_TABLES = [
  'schema_migrations',
  'settings',
  'members',
  'site_media',
  'leads',
  'activity',
  'packages',
  'offers',
  'offer_items',
  'counters',
  'contracts',
  'events',
  'event_notes',
  'equipment',
  'event_gear',
  'event_pay',
  'expenses',
  'event_depreciation',
];

export async function exportAll() {
  const db = await getDb();
  const tables = {};
  for (const t of BACKUP_TABLES) tables[t] = await db.all(`SELECT * FROM ${t}`);
  return { app: 'soundmasters', version: 1, exportedAt: new Date().toISOString(), tables };
}

export async function backupFile() {
  const data = await exportAll();
  const stamp = data.exportedAt.slice(0, 16).replace(/[:T]/g, '-');
  const buffer = zlib.gzipSync(Buffer.from(JSON.stringify(data), 'utf8'));
  const rows = Object.values(data.tables).reduce((s, t) => s + t.length, 0);
  return { name: `soundmasters-${stamp}.json.gz`, buffer, rows };
}
