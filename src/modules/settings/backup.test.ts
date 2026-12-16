import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { applyImport, DATA_FILE, openBackup, previewImport, type Backup } from './backup';
import { buildExport } from './exportData';

async function freshDb() {
  const db = await openSqlJsDb();
  await migrate(db);
  await categoriesRepository(db).ensureSystem();
  return db;
}

async function addMemory(db: Awaited<ReturnType<typeof freshDb>>, localDate: string) {
  const [cat] = await categoriesRepository(db).list();
  return memoriesRepository(db).create({
    title: 'Plage',
    description: null,
    categoryId: cat!.id,
    placeId: null,
    localDate,
    localTime: '09:05',
    timezone: 'Indian/Antananarivo',
    isFavorite: false,
    importance: null,
    tags: ['mer'],
    photos: [
      {
        id: crypto.randomUUID(),
        filePath: `media/photos/${localDate}.jpg`,
        thumbnailPath: `media/thumbnails/${localDate}.jpg`,
        mimeType: 'image/jpeg',
        sizeBytes: 1,
      },
    ],
    videos: [],
    audios: [],
  });
}

const backupOf = async (entries: { name: string; text?: string }[]) =>
  JSON.parse(entries.find((e) => e.name.endsWith(DATA_FILE))!.text!) as Backup;

describe('backup', () => {
  it('restores an export into another phone, and a second import adds nothing', async () => {
    const source = await freshDb();
    const id = await addMemory(source, '2026-12-01');
    const backup = await backupOf(
      (await buildExport({ name: 'Ny', appVersion: '1' }, source)).entries,
    );
    expect(backup.files['media/thumbnails/2026-12-01.jpg']).toBe(
      'donnees/media/thumbnails/2026-12-01.jpg',
    );

    // The other phone has its own system categories (other ids) and an existing "Mer" tag.
    const target = await freshDb();
    await addMemory(target, '2026-11-01');
    await target.run("UPDATE tags SET name = 'Mer'");

    expect(await previewImport(backup, target)).toMatchObject({ memories: 1, newMemories: 1 });
    expect(await applyImport(backup, target)).toBe(1);
    const [row] = await target.query<{ title: string; tags: number; media: number }>(
      `SELECT title, (SELECT COUNT(*) FROM memory_tags WHERE memory_id = m.id) AS tags,
         (SELECT COUNT(*) FROM media WHERE memory_id = m.id) AS media FROM memories m WHERE id = ?`,
      [id],
    );
    expect(row).toEqual({ title: 'Plage', tags: 1, media: 1 });
    expect((await target.query('SELECT id FROM tags')).length).toBe(1);

    expect(await applyImport(backup, target)).toBe(0);
    expect((await target.query('SELECT id FROM memories')).length).toBe(2);
  });

  it('exports only the chosen period', async () => {
    const db = await freshDb();
    await addMemory(db, '2026-01-10');
    await addMemory(db, '2026-06-10');
    const out = await buildExport({ name: null, appVersion: '1' }, db, new Date(), {
      from: '2026-06-01',
      to: '2026-06-30',
    });
    const backup = await backupOf(out.entries);
    expect(backup.tables.memories!.map((m) => m.local_date)).toEqual(['2026-06-10']);
    expect(Object.keys(backup.files)).toEqual([
      'media/photos/2026-06-10.jpg',
      'media/thumbnails/2026-06-10.jpg',
    ]);
  });

  it('never imports a file path outside the media folders', async () => {
    const source = await freshDb();
    const id = await addMemory(source, '2026-12-02');
    const backup = await backupOf(
      (await buildExport({ name: null, appVersion: '1' }, source)).entries,
    );
    const [photo] = backup.tables.media!;
    const other = {
      ...photo!,
      id: 'm2',
      file_path: 'media/photos/ok.jpg',
      thumbnail_path: 'media/thumbnails/../../x',
    };
    photo!.file_path = '../databases/ara_potonaSQLite.db';
    backup.tables.media!.push(other);

    const target = await freshDb();
    await applyImport(backup, target);
    expect(
      await target.query('SELECT id, file_path, thumbnail_path FROM media WHERE memory_id = ?', [
        id,
      ]),
    ).toEqual([{ id: 'm2', file_path: 'media/photos/ok.jpg', thumbnail_path: null }]);
  });

  it('refuses a damaged, foreign or newer file', async () => {
    const data = JSON.stringify({
      format: 1,
      schemaVersion: 3,
      exportedAt: '',
      tables: {},
      files: {},
    });
    const read = (sums: object) => async (name: string) =>
      name.endsWith(DATA_FILE) ? data : JSON.stringify({ files: sums });
    const good = { 'r/donnees.json': 'aa', 'r/sommes.json': 'x' };

    expect(await openBackup({ 'a.txt': 'x' }, read({}), 3)).toBe('not_backup');
    expect(await openBackup(good, read({ 'r/donnees.json': 'bb' }), 3)).toBe('corrupt');
    expect(await openBackup(good, read({ 'r/donnees.json': 'aa' }), 2)).toBe('newer');
    expect(await openBackup(good, read({ 'r/donnees.json': 'aa' }), 3)).toMatchObject({
      root: 'r/',
    });
  });
});

describe('buildAlbum', () => {
  it('lists the memories of the period with escaped text and their photos', async () => {
    const { buildAlbum } = await import('./album');
    const db = await freshDb();
    const id = await addMemory(db, '2026-06-10');
    await addMemory(db, '2026-01-10');
    await db.run("UPDATE memories SET title = '<b>Plage</b>' WHERE id = ?", [id]);
    const album = await buildAlbum({ from: '2026-06-01', to: '2026-06-30' }, 'Ny', db);
    expect(album.count).toBe(1);
    expect(album.html).toContain('&lt;b&gt;Plage&lt;/b&gt;');
    expect(album.html).toContain('<img src="media/photos/2026-06-10.jpg"');
    expect(album.html).not.toContain('2026-01-10.jpg');
  });
});
