import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import type { Db, SqlValue } from './db';

const DB_NAME = 'ara_potona';
const sqlite = new SQLiteConnection(CapacitorSQLite);

async function initWebStore(): Promise<void> {
  const { defineCustomElements } = await import('jeep-sqlite/loader');
  await defineCustomElements(window);
  const el = document.createElement('jeep-sqlite');
  el.setAttribute('autoSave', 'false');
  document.body.appendChild(el);
  await customElements.whenDefined('jeep-sqlite');
  await sqlite.initWebStore();
}

/**
 * SQLCipher mode on Android. The random passphrase is created once and kept by the plugin in
 * Keystore-backed storage; a database from an earlier version is encrypted in place.
 */
async function encryptionMode(): Promise<'secret' | 'encryption'> {
  if (!(await sqlite.isSecretStored()).result) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    await sqlite.setEncryptionSecret(btoa(String.fromCharCode(...bytes)));
  }
  const plain =
    (await sqlite.isDatabase(DB_NAME)).result &&
    !(await sqlite.isDatabaseEncrypted(DB_NAME)).result;
  return plain ? 'encryption' : 'secret';
}

/** Open the app database (native SQLite on Android, IndexedDB-backed sql.js in the browser). */
export async function openCapacitorDb(): Promise<Db> {
  const isWeb = Capacitor.getPlatform() === 'web';
  if (isWeb) await initWebStore();

  await sqlite.checkConnectionsConsistency();
  const exists = (await sqlite.isConnection(DB_NAME, false)).result;
  const conn = exists
    ? await sqlite.retrieveConnection(DB_NAME, false)
    : await sqlite.createConnection(
        DB_NAME,
        !isWeb,
        isWeb ? 'no-encryption' : await encryptionMode(),
        1,
        false,
      );
  await conn.open();
  // Pass `false` everywhere: transactions are controlled explicitly by `transaction()`.
  await conn.execute('PRAGMA foreign_keys = ON;', false);

  const persist = isWeb ? () => sqlite.saveToStore(DB_NAME) : undefined;

  return {
    async execute(sql) {
      await conn.execute(sql, false);
    },
    async run(sql, params: SqlValue[] = []) {
      const res = await conn.run(sql, params, false);
      return { changes: res.changes?.changes ?? 0 };
    },
    async query<T>(sql: string, params: SqlValue[] = []) {
      const res = await conn.query(sql, params);
      return (res.values ?? []) as T[];
    },
    persist,
  };
}
