// Test adapter only (Node). Never imported by app code.
import initSqlJs, { type Database } from 'sql.js';
import type { Db } from './db';

export async function openSqlJsDb(bytes?: Uint8Array): Promise<Db & { raw: Database }> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database(bytes);
  raw.exec('PRAGMA foreign_keys = ON;');
  return {
    raw,
    async execute(sql) {
      raw.exec(sql);
    },
    async run(sql, params = []) {
      raw.run(sql, params);
      return { changes: raw.getRowsModified() };
    },
    async query<T>(sql: string, params: (string | number | null | Uint8Array)[] = []) {
      const stmt = raw.prepare(sql, params);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
  };
}
