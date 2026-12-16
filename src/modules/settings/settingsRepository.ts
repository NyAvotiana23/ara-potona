import { getDb, transaction, type Db } from '@/infrastructure/database/db';

export const LOCALE_SETTING = 'locale';

/** Key/value app preferences. Values are JSON-encoded. */
export function settingsRepository(db: Db = getDb()) {
  return {
    async get<T>(key: string, fallback: T): Promise<T> {
      const [row] = await db.query<{ value: string }>('SELECT value FROM settings WHERE key = ?', [
        key,
      ]);
      return row ? (JSON.parse(row.value) as T) : fallback;
    },

    set(key: string, value: unknown): Promise<void> {
      return transaction(db, async () => {
        await db.run(
          `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
          [key, JSON.stringify(value), new Date().toISOString()],
        );
      });
    },
  };
}
