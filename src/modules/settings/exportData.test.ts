import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { buildExport } from './exportData';

describe('buildExport', () => {
  it('groups memories by date with their media in photos/, videos/ and sons/', async () => {
    const db = await openSqlJsDb();
    await migrate(db);
    await categoriesRepository(db).ensureSystem();
    const [cat] = await categoriesRepository(db).list();
    const file = (id: string, filePath: string, mimeType: string) => ({
      id,
      filePath,
      thumbnailPath: null,
      mimeType,
      sizeBytes: 1,
      durationMs: 1000,
    });
    const id = await memoriesRepository(db).create({
      title: 'Plage',
      description: null,
      categoryId: cat!.id,
      placeId: null,
      localDate: '2026-12-01',
      localTime: '09:05',
      timezone: 'Indian/Antananarivo',
      isFavorite: true,
      importance: null,
      tags: ['mer'],
      photos: [file('p', 'media/photos/p.jpg', 'image/jpeg')],
      videos: [file('v', 'media/videos/v.mp4', 'video/mp4')],
      audios: [file('a', 'media/audio/a.m4a', 'audio/mp4')],
    });

    const out = await buildExport({ name: 'Ny', appVersion: '1' }, db, new Date(2026, 11, 9));
    const root = 'ara-potona-2026-12-09';
    const prefix = `${id.slice(0, 8)}-1`;
    expect(out.name).toBe(`${root}.zip`);
    const byName = new Map(out.entries.map((e) => [e.name, e]));
    const day = `${root}/souvenirs/2026-12-01`;
    expect(byName.get(`${day}/photos/09h05-${prefix}.jpg`)?.path).toBe('media/photos/p.jpg');
    expect(byName.get(`${day}/videos/09h05-${prefix}.mp4`)?.path).toBe('media/videos/v.mp4');
    expect(byName.get(`${day}/sons/09h05-${prefix}.m4a`)?.path).toBe('media/audio/a.m4a');
    const [memory] = JSON.parse(byName.get(`${day}/souvenirs.json`)!.text!) as {
      title: string;
      tags: string[];
      videos: { file: string }[];
    }[];
    expect(memory).toMatchObject({ title: 'Plage', tags: ['mer'] });
    expect(memory!.videos[0]!.file).toBe(`videos/09h05-${prefix}.mp4`);
    for (const f of ['profil', 'lieux', 'categories', 'taches', 'retrospectives']) {
      expect(byName.has(`${root}/${f}.json`)).toBe(true);
    }
  });
});
