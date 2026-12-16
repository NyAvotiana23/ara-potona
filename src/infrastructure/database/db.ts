import { reportError } from '@/shared/errors';

export type SqlValue = string | number | null | Uint8Array;

/** Minimal SQLite port. Two adapters: Capacitor (app) and sql.js (tests). */
export interface Db {
  /** Run one or more statements without parameters. */
  execute(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  query<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /** Called after a committed write; lets the web adapter flush to IndexedDB. */
  persist?(): Promise<void>;
}

// ponytail: one global queue serialises transactions on the single connection; per-table
// locking is pointless with SQLite's single writer anyway. A lone `run` outside transaction()
// is not queued: issued while a transaction is open, it joins it (and its rollback). Long
// transactions (backup import) therefore block the UI; pass a tx handle to `fn` if that grows.
let queue: Promise<unknown> = Promise.resolve();

/** Run `fn` atomically: COMMIT on success, ROLLBACK on any error (the original is rethrown). */
export function transaction<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  const next = queue.then(async () => {
    await db.execute('BEGIN IMMEDIATE');
    let result: T;
    try {
      result = await fn();
      await db.execute('COMMIT');
    } catch (error) {
      // A failed ROLLBACK must not hide why the transaction failed.
      await db.execute('ROLLBACK').catch(() => undefined);
      throw error;
    }
    // Committed: a failed flush (web dev only) must not report the write as lost.
    await db.persist?.().catch(reportError);
    return result;
  });
  queue = next.catch(() => undefined);
  return next;
}

let current: Db | null = null;

export function setDb(db: Db): void {
  current = db;
}

export function getDb(): Db {
  if (!current) throw new Error('Database not initialised');
  return current;
}
