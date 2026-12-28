import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { memoriesRepository, type MemoryInput } from './memoriesRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  const cats = categoriesRepository(db);
  await cats.ensureSystem();
  await cats.ensureSystem(); // idempotent
  const list = await cats.list();
  return { db, cats, mem: memoriesRepository(db), list };
}

const input = (over: Partial<MemoryInput> & { categoryId: string }): MemoryInput => ({
  title: null,
  description: null,
  localDate: '2026-11-19',
  localTime: '13:45',
  timezone: 'Indian/Antananarivo',
  isFavorite: false,
  importance: null,
  placeId: null,
  tags: [],
  photos: [],
  videos: [],
  audios: [],
  ...over,
});

const photo = (id: string) => ({
  id,
  filePath: `media/photos/${id}.jpg`,
  thumbnailPath: `media/thumbnails/${id}.jpg`,
  mimeType: 'image/jpeg',
  sizeBytes: 10,
});

describe('categories', () => {
  it('seeds ten protected system categories once, keeping user edits', async () => {
    const { cats, list } = await setup();
    expect(list).toHaveLength(10);
    const joy = list.find((c) => c.systemKey === 'joyeux')!;
    await cats.update(joy.id, { name: 'Heureux', color: '#000000', icon: 'happy' });
    await cats.ensureSystem();
    expect((await cats.list()).find((c) => c.id === joy.id)?.name).toBe('Heureux');
    await expect(cats.remove(joy.id, null)).rejects.toThrow();
  });

  it('deletes a custom category after moving its memories', async () => {
    const { cats, mem, list } = await setup();
    const custom = await cats.create({ name: 'Voyage', color: '#123456', icon: 'airplane' });
    const m = await mem.create(input({ categoryId: custom }));
    await expect(cats.remove(custom, null)).rejects.toThrow(); // would orphan the memory
    await cats.remove(custom, list[0]!.id);
    expect((await mem.get(m))?.categoryId).toBe(list[0]!.id);
  });
});

describe('memories', () => {
  it('saves a memory whose recording is listed twice, once', async () => {
    const { mem, list } = await setup();
    const audio = {
      id: 'v',
      filePath: 'media/audio/v.m4a',
      mimeType: 'audio/mp4',
      sizeBytes: 10,
      durationMs: 1000,
    };
    const id = await mem.create(input({ categoryId: list[0]!.id, audios: [audio, audio] }));
    expect((await mem.get(id))?.media.map((m) => m.id)).toEqual(['v']);
  });

  it('creates, updates photos and tags, and reports files to delete', async () => {
    const { mem, list } = await setup();
    const id = await mem.create(
      input({
        categoryId: list[0]!.id,
        title: ' Plage ',
        tags: ['mer', 'Mer', 'été'],
        photos: [photo('a'), photo('b')],
      }),
    );
    const created = await mem.get(id);
    expect(created?.title).toBe('Plage');
    expect(created?.tags.map((t) => t.name)).toEqual(['mer', 'été']);
    expect(created?.media.map((m) => m.id)).toEqual(['a', 'b']);

    const removed = await mem.update(
      id,
      input({ categoryId: list[1]!.id, tags: ['été'], photos: [photo('b'), photo('c')] }),
    );
    expect(removed).toEqual(['media/photos/a.jpg', 'media/thumbnails/a.jpg']);
    const updated = await mem.get(id);
    expect(updated?.media.map((m) => m.id)).toEqual(['b', 'c']);
    expect((await mem.listTags()).map((t) => t.name)).toEqual(['été']); // orphan 'mer' dropped

    expect(await mem.remove(id)).toHaveLength(4);
    expect(await mem.get(id)).toBeNull();
  });

  it('combines filters', async () => {
    const { mem, list } = await setup();
    const [a, b] = [list[0]!.id, list[1]!.id];
    await mem.create(
      input({
        categoryId: a,
        title: 'Café 100% arabica',
        localDate: '2026-01-05',
        tags: ['matin'],
      }),
    );
    await mem.create(
      input({
        categoryId: b,
        description: 'Pique-nique',
        localDate: '2026-06-01',
        isFavorite: true,
        tags: ['matin', 'amis'],
      }),
    );
    await mem.create(
      input({ categoryId: b, title: 'Soirée', localDate: '2026-11-19', photos: [photo('p')] }),
    );

    const titles = async (f: Parameters<typeof mem.list>[0]) =>
      (await mem.list(f)).map((m) => m.title ?? m.description);
    expect(await titles({})).toEqual(['Soirée', 'Pique-nique', 'Café 100% arabica']);
    expect(await titles({ text: '100%' })).toEqual(['Café 100% arabica']);
    expect(await titles({ text: '_' })).toEqual([]); // wildcard escaped
    expect(await titles({ text: 'amis' })).toEqual(['Pique-nique']); // tag match
    expect(await titles({ categoryIds: [b], from: '2026-06-01', to: '2026-06-30' })).toEqual([
      'Pique-nique',
    ]);
    expect(await titles({ favoritesOnly: true })).toEqual(['Pique-nique']);
    const tags = await mem.listTags();
    const ids = (...names: string[]) => tags.filter((t) => names.includes(t.name)).map((t) => t.id);
    expect(await titles({ tagIds: ids('matin') })).toHaveLength(2);
    expect(await titles({ tagIds: ids('matin', 'amis') })).toEqual(['Pique-nique']);
    const [soiree] = await mem.list({ text: 'Soirée' });
    expect(soiree?.photoCount).toBe(1);
    expect(soiree?.coverThumb).toBe('media/thumbnails/p.jpg');
    expect(await mem.listPhotos({ categoryIds: [a] })).toEqual([]);
    expect(await mem.listPhotos()).toHaveLength(1);
  });
});

describe('audio and places', () => {
  const clip = (id: string) => ({
    id,
    filePath: `media/audio/${id}.webm`,
    mimeType: 'audio/webm',
    sizeBytes: 5,
    durationMs: 3200,
  });

  it('keeps recordings apart from photos', async () => {
    const { mem, list } = await setup();
    const id = await mem.create(
      input({ categoryId: list[0]!.id, photos: [photo('p')], audios: [clip('a'), clip('b')] }),
    );
    const got = await mem.get(id);
    expect(got?.media.filter((m) => m.type === 'audio').map((m) => m.durationMs)).toEqual([
      3200, 3200,
    ]);
    const removed = await mem.update(
      id,
      input({ categoryId: list[0]!.id, photos: [photo('p')], audios: [clip('b')] }),
    );
    expect(removed).toEqual(['media/audio/a.webm']);
    expect((await mem.list())[0]?.photoCount).toBe(1);
  });

  it('keeps a voice note transcription across edits, only on audio', async () => {
    const { mem, list } = await setup();
    const form = input({ categoryId: list[0]!.id, photos: [photo('p')], audios: [clip('a')] });
    const id = await mem.create(form);
    await mem.setTranscription('a', '  Bonjour  ');
    await mem.setTranscription('p', 'not a voice note');
    await mem.update(id, form);
    const text = (await mem.get(id))?.media.map((m) => [m.id, m.transcription]);
    expect(text).toEqual([
      ['p', null],
      ['a', 'Bonjour'],
    ]);
  });

  it('links memories to places and detaches them when a place goes', async () => {
    const { db, mem, list } = await setup();
    const { placesRepository } = await import('@/modules/places/placesRepository');
    const places = placesRepository(db);
    const place = {
      name: 'Lac Anosy',
      address: null,
      latitude: -18.92,
      longitude: 47.52,
      coverMediaPath: null,
      description: null,
      importance: 4 as const,
    };
    const pid = await places.create(place);
    expect((await places.findByName('  lac anosy '))?.id).toBe(pid);
    await expect(places.create({ ...place, latitude: 95 })).rejects.toThrow();
    await expect(places.create({ ...place, longitude: null })).rejects.toThrow();

    const m = await mem.create(
      input({ categoryId: list[0]!.id, placeId: pid, photos: [photo('x')] }),
    );
    await mem.create(input({ categoryId: list[1]!.id }));
    const [stats] = await places.list();
    expect(stats?.memoryCount).toBe(1);
    expect(stats?.thumb).toBe('media/thumbnails/x.jpg');
    expect(await mem.list({ placeId: pid })).toHaveLength(1);
    expect((await mem.list({ placeId: pid }))[0]?.placeName).toBe('Lac Anosy');

    expect(await places.update(pid, { ...place, coverMediaPath: 'media/covers/c.jpg' })).toBeNull();
    expect(await places.remove(pid)).toBe('media/covers/c.jpg');
    expect((await mem.get(m))?.placeId).toBeNull();
  });

  it('lists only taken, uncopied, visible media for the gallery', async () => {
    const { db, mem, list } = await setup();
    const categoryId = list[0]!.id;
    const shown = await mem.create(
      input({
        categoryId,
        photos: [photo('taken'), { ...photo('picked'), origin: 'imported' }],
      }),
    );
    const hidden = await mem.create(input({ categoryId, photos: [photo('secret')] }));
    await db.run('UPDATE memories SET is_hidden = 1 WHERE id = ?', [hidden]);
    expect((await mem.galleryPending()).map((m) => m.id)).toEqual(['taken']);
    await mem.markGallerySaved('taken');
    expect(await mem.galleryPending()).toEqual([]);
    expect(shown).toBeTruthy();
  });
});
