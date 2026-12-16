import { describe, expect, it } from 'vitest';
import { settingsRepository } from '@/modules/settings/settingsRepository';
import { transaction } from './db';
import { migrate, migrations } from './migrations';
import { openSqlJsDb } from './sqljsDb';

const now = '2026-11-19T10:00:00.000Z';

async function freshDb() {
  const db = await openSqlJsDb();
  await migrate(db);
  return db;
}

describe('migrations', () => {
  it('applies once and is idempotent', async () => {
    const db = await openSqlJsDb();
    expect(await migrate(db)).toBe(migrations.length);
    expect(await migrate(db)).toBe(0);
    const rows = await db.query<{ version: number }>('SELECT version FROM schema_migrations');
    expect(rows.map((r) => r.version)).toEqual(migrations.map((m) => m.version));
  });

  it('rolls back a failing migration entirely', async () => {
    const db = await freshDb();
    const broken = [
      ...migrations,
      {
        version: 999,
        name: 'broken',
        sql: 'CREATE TABLE half_done (id TEXT); SELECT * FROM nope;',
      },
    ];
    await expect(migrate(db, broken)).rejects.toThrow();
    const t = await db.query("SELECT name FROM sqlite_master WHERE name = 'half_done'");
    expect(t).toHaveLength(0);
    const [v] = await db.query<{ v: number }>('SELECT MAX(version) AS v FROM schema_migrations');
    expect(v?.v).toBe(migrations.at(-1)!.version);
  });

  it('v2 keeps existing media and accepts videos', async () => {
    const db = await openSqlJsDb();
    await migrate(db, migrations.slice(0, 1));
    const now = '2026-01-01T00:00:00.000Z';
    await db.execute(`
      INSERT INTO categories VALUES ('c', NULL, 'C', '#000', 'ellipse', 0, '${now}', '${now}');
      INSERT INTO memories (id, category_id, local_date, local_time, timezone, created_at, updated_at)
        VALUES ('m', 'c', '2026-01-01', '10:00', 'UTC', '${now}', '${now}');
      INSERT INTO media (id, memory_id, type, file_path, mime_type, created_at)
        VALUES ('p', 'm', 'photo', 'media/photos/p.jpg', 'image/jpeg', '${now}');`);
    await migrate(db);
    await db.run(
      `INSERT INTO media (id, memory_id, type, file_path, mime_type, created_at)
       VALUES ('v', 'm', 'video', 'media/videos/v.mp4', 'video/mp4', ?)`,
      [now],
    );
    const rows = await db.query<{ id: string }>('SELECT id FROM media ORDER BY id');
    expect(rows.map((r) => r.id)).toEqual(['p', 'v']);
    // Cascade still holds on the rebuilt table.
    await db.run("DELETE FROM memories WHERE id = 'm'");
    expect(await db.query('SELECT id FROM media')).toHaveLength(0);
  });

  it('v4 keeps existing media as taken in the app, not yet copied to the gallery', async () => {
    const db = await openSqlJsDb();
    await migrate(db, migrations.slice(0, 3));
    await db.execute(`
      INSERT INTO categories VALUES ('c', NULL, 'C', '#000', 'ellipse', 0, '${now}', '${now}');
      INSERT INTO memories (id, category_id, local_date, local_time, timezone, created_at, updated_at)
        VALUES ('m', 'c', '2026-01-01', '10:00', 'UTC', '${now}', '${now}');
      INSERT INTO media (id, memory_id, type, file_path, mime_type, created_at)
        VALUES ('p', 'm', 'photo', 'media/photos/p.jpg', 'image/jpeg', '${now}');`);
    await migrate(db);
    expect(await db.query('SELECT id, file_path, origin, gallery_saved_at FROM media')).toEqual([
      { id: 'p', file_path: 'media/photos/p.jpg', origin: 'captured', gallery_saved_at: null },
    ]);
    await expect(db.run("UPDATE media SET origin = 'other'")).rejects.toThrow();
  });
});

describe('constraints', () => {
  it('enforces foreign keys and business relations', async () => {
    const db = await freshDb();
    await db.run(
      `INSERT INTO categories VALUES ('c1', 'joyeux', 'Joyeux', '#FFB627', 'happy', 0, ?, ?)`,
      [now, now],
    );
    await db.run(
      `INSERT INTO places (id, name, importance, created_at, updated_at) VALUES ('p1', 'Maison', 5, ?, ?)`,
      [now, now],
    );
    await db.run(
      `INSERT INTO memories (id, category_id, place_id, local_date, local_time, timezone, created_at, updated_at)
       VALUES ('m1', 'c1', 'p1', '2026-11-19', '13:45', 'Indian/Antananarivo', ?, ?)`,
      [now, now],
    );
    await db.run(
      `INSERT INTO media (id, memory_id, type, file_path, mime_type, created_at)
       VALUES ('md1', 'm1', 'photo', 'photos/a.jpg', 'image/jpeg', ?)`,
      [now],
    );

    // Unknown category rejected.
    await expect(
      db.run(
        `INSERT INTO memories (id, category_id, local_date, local_time, timezone, created_at, updated_at)
         VALUES ('m2', 'nope', '2026-11-19', '10:00', 'UTC', ?, ?)`,
        [now, now],
      ),
    ).rejects.toThrow();
    // Category in use cannot be deleted (BR-003: reassign first).
    await expect(db.run(`DELETE FROM categories WHERE id = 'c1'`)).rejects.toThrow();
    // Deleting a place keeps the memory, just unlinks it.
    await db.run(`DELETE FROM places WHERE id = 'p1'`);
    const [m] = await db.query<{ place_id: string | null }>(
      `SELECT place_id FROM memories WHERE id = 'm1'`,
    );
    expect(m?.place_id).toBeNull();
    // Deleting a memory cascades to its media.
    await db.run(`DELETE FROM memories WHERE id = 'm1'`);
    expect(await db.query(`SELECT id FROM media`)).toHaveLength(0);
    // Place importance limited to 1..5.
    await expect(
      db.run(
        `INSERT INTO places (id, name, importance, created_at, updated_at) VALUES ('p2', 'X', 9, ?, ?)`,
        [now, now],
      ),
    ).rejects.toThrow();
    // One daily review per date.
    const review = `INSERT INTO daily_reviews (id, local_date, summary_json, created_at, updated_at) VALUES (?, '2026-11-19', '{}', ?, ?)`;
    await db.run(review, ['r1', now, now]);
    await expect(db.run(review, ['r2', now, now])).rejects.toThrow();
  });
});

describe('transactions', () => {
  it('rolls back every write when the callback throws', async () => {
    const db = await freshDb();
    await expect(
      transaction(db, async () => {
        await db.run(`INSERT INTO settings VALUES ('a', '1', ?)`, [now]);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.query(`SELECT key FROM settings`)).toHaveLength(0);
  });

  it('serialises concurrent transactions', async () => {
    const db = await freshDb();
    const repo = settingsRepository(db);
    await Promise.all([repo.set('a', 1), repo.set('b', 2), repo.set('c', 3)]);
    expect(await repo.get('b', 0)).toBe(2);
  });
});

describe('persistence', () => {
  it('survives close and reopen', async () => {
    const db = await freshDb();
    await settingsRepository(db).set('theme', 'dark');
    const bytes = db.raw.export(); // what is on disk
    db.raw.close();

    const reopened = await openSqlJsDb(bytes);
    expect(await migrate(reopened)).toBe(0);
    expect(await settingsRepository(reopened).get('theme', 'system')).toBe('dark');
    const prefs = await reopened.query(`SELECT kind FROM notification_preferences`);
    expect(prefs).toHaveLength(5);
  });
});
