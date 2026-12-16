/**
 * Machine-readable part of the export zip, and the merge that brings it back.
 *
 *   <root>/donnees.json  { format, schemaVersion, exportedAt, tables, files }
 *   <root>/sommes.json   { algorithm: 'SHA-256', files: { '<entry>': '<hex>' } } (written natively)
 *
 * The readable JSON files next to them are for people; only donnees.json is imported. Rows are
 * merged by id, so importing the same backup twice adds nothing and nothing local is overwritten.
 */
import { getDb, transaction, type Db, type SqlValue } from '@/infrastructure/database/db';
import { isMediaPath } from '@/shared/mediaPath';

export const BACKUP_FORMAT = 1;
export const DATA_FILE = 'donnees.json';
export const CHECKSUMS_FILE = 'sommes.json';

/** Insert order: parents before children. Settings and notification preferences stay per phone. */
export const BACKUP_TABLES = [
  'categories',
  'places',
  'tags',
  'memories',
  'media',
  'memory_tags',
  'tasks',
  'task_tags',
  'daily_reviews',
  'quotes',
  'favorite_quotes',
  'reminders',
] as const;
type Table = (typeof BACKUP_TABLES)[number];
type Row = Record<string, SqlValue>;

export interface Backup {
  format: number;
  schemaVersion: number;
  exportedAt: string;
  tables: Partial<Record<Table, Row[]>>;
  /** Private path (relative to Directory.Data) → zip entry, relative to the backup root. */
  files: Record<string, string>;
}

export async function schemaVersion(db: Db): Promise<number> {
  const [row] = await db.query<{ v: number | null }>(
    'SELECT MAX(version) AS v FROM schema_migrations',
  );
  return row?.v ?? 0;
}

export type BackupProblem = 'not_backup' | 'newer' | 'corrupt';

/**
 * Finds the backup in the extracted entries and checks every listed checksum. `sha256` maps each
 * entry name to the hash computed while extracting; `read` returns an entry's text.
 */
export async function openBackup(
  sha256: Record<string, string>,
  read: (entry: string) => Promise<string>,
  currentSchema: number,
): Promise<{ root: string; backup: Backup } | BackupProblem> {
  const dataEntry = Object.keys(sha256).find((n) => n === DATA_FILE || n.endsWith(`/${DATA_FILE}`));
  if (!dataEntry) return 'not_backup';
  const root = dataEntry.slice(0, -DATA_FILE.length);
  const sumsEntry = `${root}${CHECKSUMS_FILE}`;
  if (!(sumsEntry in sha256)) return 'corrupt';

  let sums: { files?: Record<string, string> };
  let backup: Backup;
  try {
    sums = JSON.parse(await read(sumsEntry)) as typeof sums;
    backup = JSON.parse(await read(dataEntry)) as Backup;
  } catch {
    return 'corrupt';
  }
  const listed = sums.files ?? {};
  if (!(dataEntry in listed)) return 'corrupt';
  for (const [name, hash] of Object.entries(listed)) {
    if (sha256[name] !== hash) return 'corrupt';
  }
  if (typeof backup.format !== 'number' || typeof backup.tables !== 'object') return 'corrupt';
  if (backup.format > BACKUP_FORMAT || backup.schemaVersion > currentSchema) return 'newer';
  for (const entry of Object.values(backup.files ?? {})) {
    if (!(`${root}${entry}` in listed)) return 'corrupt';
  }
  return { root, backup };
}

export interface ImportSummary {
  memories: number;
  newMemories: number;
  places: number;
  tasks: number;
}

/** What the import would add, for the confirmation. */
export async function previewImport(backup: Backup, db: Db = getDb()): Promise<ImportSummary> {
  const known = async (table: Table) =>
    new Set((await db.query<{ id: string }>(`SELECT id FROM ${table}`)).map((r) => r.id));
  const fresh = async (table: Table) => {
    const ids = await known(table);
    return (backup.tables[table] ?? []).filter((r) => !ids.has(String(r.id))).length;
  };
  return {
    memories: backup.tables.memories?.length ?? 0,
    newMemories: await fresh('memories'),
    places: await fresh('places'),
    tasks: await fresh('tasks'),
  };
}

/** References checked before each insert: a missing parent nulls the column or skips the row. */
const REFS: Partial<Record<Table, [string, Table, 'null' | 'skip'][]>> = {
  memories: [
    ['category_id', 'categories', 'skip'],
    ['place_id', 'places', 'null'],
  ],
  media: [['memory_id', 'memories', 'skip']],
  memory_tags: [
    ['memory_id', 'memories', 'skip'],
    ['tag_id', 'tags', 'skip'],
  ],
  tasks: [
    ['parent_task_id', 'tasks', 'skip'],
    ['memory_id', 'memories', 'null'],
    ['place_id', 'places', 'null'],
  ],
  task_tags: [
    ['task_id', 'tasks', 'skip'],
    ['tag_id', 'tags', 'skip'],
  ],
  daily_reviews: [['highlight_memory_id', 'memories', 'null']],
  favorite_quotes: [['quote_id', 'quotes', 'skip']],
  reminders: [
    ['memory_id', 'memories', 'skip'],
    ['task_id', 'tasks', 'skip'],
  ],
};

/** File path columns: a value outside the media folders nulls the column or skips the row. */
const PATHS: Partial<Record<Table, [string, 'null' | 'skip'][]>> = {
  places: [['cover_media_path', 'null']],
  media: [
    ['file_path', 'skip'],
    ['thumbnail_path', 'null'],
  ],
};

/** Merges a backup into the database in one transaction. Returns the number of memories added. */
export function applyImport(backup: Backup, db: Db = getDb()): Promise<number> {
  return transaction(db, async () => {
    // Ids of every table, kept up to date while inserting: duplicate and reference checks stay
    // in memory instead of one query per row.
    const ids = {} as Record<Table, Set<string>>;
    for (const table of BACKUP_TABLES) {
      const key = table === 'favorite_quotes' ? 'quote_id' : 'id';
      const rows = table.includes('_tags')
        ? []
        : await db.query<{ id: string }>(`SELECT ${key} AS id FROM ${table}`);
      ids[table] = new Set(rows.map((r) => r.id));
    }

    // Same system category or same tag name under another id: point to the local one.
    const remap = new Map<string, string>();
    for (const c of await db.query<{ id: string; system_key: string }>(
      'SELECT id, system_key FROM categories WHERE system_key IS NOT NULL',
    )) {
      for (const r of backup.tables.categories ?? []) {
        if (r.system_key === c.system_key && r.id !== c.id) remap.set(String(r.id), c.id);
      }
    }
    for (const tag of await db.query<{ id: string; name: string }>('SELECT id, name FROM tags')) {
      for (const r of backup.tables.tags ?? []) {
        if (String(r.name).toLowerCase() === tag.name.toLowerCase() && r.id !== tag.id) {
          remap.set(String(r.id), tag.id);
        }
      }
    }
    const reviewDates = new Set(
      (await db.query<{ d: string }>('SELECT local_date AS d FROM daily_reviews')).map((r) => r.d),
    );
    const [last] = await db.query<{ n: number | null }>(
      'SELECT MAX(notification_id) AS n FROM reminders',
    );
    let notificationId = Math.max(last?.n ?? 0, 999);

    let added = 0;
    for (const table of BACKUP_TABLES) {
      const columns = new Set(
        (await db.query<{ name: string }>(`PRAGMA table_info(${table})`)).map((c) => c.name),
      );
      let rows = backup.tables[table] ?? [];
      if (table === 'tasks') {
        rows = [...rows].sort(
          (a, b) => Number(a.parent_task_id != null) - Number(b.parent_task_id != null),
        );
      }
      for (const source of rows) {
        const row: Row = { ...source };
        const id = String(table === 'favorite_quotes' ? row.quote_id : row.id);
        if (!table.includes('_tags') && (ids[table].has(id) || remap.has(id))) continue;
        if (table === 'daily_reviews' && reviewDates.has(String(row.local_date))) continue;
        if (table === 'reminders') row.notification_id = ++notificationId;
        // Copied to the old phone's gallery, not to this one's.
        if (table === 'media') row.gallery_saved_at = null;

        let skip = false;
        for (const [column, bad] of PATHS[table] ?? []) {
          const value = row[column];
          if (value == null || isMediaPath(String(value))) continue;
          if (bad === 'null') row[column] = null;
          else skip = true;
        }
        for (const [column, parent, missing] of REFS[table] ?? []) {
          const value = row[column];
          if (value == null) continue;
          const target = remap.get(String(value)) ?? String(value);
          if (ids[parent].has(target)) row[column] = target;
          else if (missing === 'null') row[column] = null;
          else skip = true;
        }
        if (skip) continue;

        const keys = Object.keys(row).filter((k) => columns.has(k));
        const { changes } = await db.run(
          `INSERT OR IGNORE INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k] ?? null),
        );
        if (!changes) continue;
        ids[table].add(id);
        if (table === 'memories') added++;
        if (table === 'daily_reviews') reviewDates.add(String(row.local_date));
      }
    }
    return added;
  });
}
