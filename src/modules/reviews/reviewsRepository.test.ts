import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { memoriesRepository, type MemoryInput } from '@/modules/memories/memoriesRepository';
import { quotesRepository } from '@/modules/quotes/quotesRepository';
import { reviewsRepository } from './reviewsRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  await categoriesRepository(db).ensureSystem();
  const [cat] = await categoriesRepository(db).list();
  return { db, cat: cat!.id, mem: memoriesRepository(db), rev: reviewsRepository(db) };
}

const input = (categoryId: string, over: Partial<MemoryInput> = {}): MemoryInput => ({
  title: null,
  description: null,
  categoryId,
  placeId: null,
  localDate: '2026-12-01',
  localTime: '10:00',
  timezone: 'Indian/Antananarivo',
  isFavorite: false,
  importance: null,
  tags: [],
  photos: [],
  videos: [],
  audios: [],
  ...over,
});

describe('daily review', () => {
  it('keeps quiet days out of storage', async () => {
    const { db, rev } = await setup();
    const r = await rev.generate('2026-12-01');
    expect(r.saved).toBe(false);
    expect(r.summary.memoryCount).toBe(0);
    expect(await db.query('SELECT * FROM daily_reviews')).toHaveLength(0);
  });

  it('is idempotent, picks the favourite, and keeps the user edits on regeneration', async () => {
    const { db, cat, mem, rev } = await setup();
    const plain = await mem.create(input(cat, { title: 'A' }));
    const fav = await mem.create(input(cat, { title: 'B', isFavorite: true, localTime: '08:00' }));
    await mem.create(input(cat, { localDate: '2026-12-02' })); // other day

    const first = await rev.generate('2026-12-01');
    expect(first.summary).toMatchObject({ memoryCount: 2, favoriteCount: 1 });
    expect(first.highlightMemoryId).toBe(fav);

    await rev.edit('2026-12-01', { userNote: '  Belle journée ', highlightMemoryId: plain });
    await mem.create(input(cat, { title: 'C' }));
    const again = await rev.generate('2026-12-01');
    await rev.generate('2026-12-01');

    expect(await db.query('SELECT * FROM daily_reviews')).toHaveLength(1);
    expect(again.summary.memoryCount).toBe(3);
    expect(again.userNote).toBe('Belle journée');
    expect(again.highlightMemoryId).toBe(plain);

    await mem.remove(plain); // chosen highlight gone: falls back to the automatic pick
    expect((await rev.generate('2026-12-01')).highlightMemoryId).toBe(fav);
    expect((await rev.history()).map((r) => r.localDate)).toEqual(['2026-12-01']);
  });
});

describe('quotes', () => {
  it('seeds idempotently and keeps the quote of the day stable within a day', async () => {
    const { db } = await setup();
    const q = quotesRepository(db);
    await q.ensureCore();
    await q.ensureCore();
    const all = await q.list();
    expect(all.length).toBeGreaterThan(20);

    const a = await q.current(new Date(2026, 11, 1, 9));
    expect((await q.current(new Date(2026, 11, 1, 20)))?.id).toBe(a?.id);
    expect((await q.current(new Date(2026, 11, 2, 9)))?.id).not.toBe(a?.id);

    await q.setFavorite(a!.id, true);
    await q.setFavorite(a!.id, true);
    expect((await q.list(true)).map((x) => x.id)).toEqual([a!.id]);
    await q.setFavorite(a!.id, false);
    expect(await q.list(true)).toHaveLength(0);
  });
});
