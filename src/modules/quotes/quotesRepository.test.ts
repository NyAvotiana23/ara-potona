import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { CORE_QUOTES } from './quotes';
import { matchesFilters, quotesRepository } from './quotesRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  const repo = quotesRepository(db);
  await repo.ensureCore();
  return { db, repo };
}

describe('quotes', () => {
  it('keeps the quote stable within a period and changes it at the set time', async () => {
    const { repo } = await setup();
    await repo.setFrequency({ every: 'day', time: '08:00' });
    const first = await repo.current(new Date(2026, 11, 1, 9));
    expect((await repo.current(new Date(2026, 11, 2, 7, 59)))?.id).toBe(first?.id);
    expect((await repo.current(new Date(2026, 11, 2, 8)))?.id).not.toBe(first?.id);

    await repo.setFrequency({ every: 'minutes', minutes: 60 });
    const a = await repo.current(new Date(2026, 11, 2, 10, 5));
    expect((await repo.current(new Date(2026, 11, 2, 10, 59)))?.id).toBe(a?.id);
    expect((await repo.current(new Date(2026, 11, 2, 11)))?.id).not.toBe(a?.id);
  });

  it('gives another quote on demand, kept until the next period', async () => {
    const { repo } = await setup();
    const now = new Date(2026, 11, 1, 9);
    const a = await repo.current(now);
    const b = await repo.next(now);
    expect(b?.id).not.toBe(a?.id);
    expect((await repo.current(now))?.id).toBe(b?.id);
  });

  it('only shows quotes the filters allow', async () => {
    const { repo } = await setup();
    const f = {
      themes: ['amour'],
      notThemes: ['humour'],
      authors: ['Voltaire', ''],
      notAuthors: [],
    };
    await repo.setFilters(f);
    const list = await repo.list();
    expect(list.length).toBeGreaterThan(0);
    for (const q of list) expect(matchesFilters(q, f)).toBe(true);
    expect(list.every((q) => q.themes.includes('amour') && !q.themes.includes('humour'))).toBe(
      true,
    );
    for (let i = 0; i < 5; i++) {
      const q = await repo.next();
      expect(q && matchesFilters(q, f)).toBe(true);
    }
    await repo.setFilters({ ...f, authors: ['Personne'] });
    expect(await repo.current()).toBeNull();
  });

  it('announces in notifications the very quote shown at each change', async () => {
    const { repo } = await setup();
    await repo.setFrequency({ every: 'minutes', minutes: 30 });
    const now = new Date(2026, 11, 1, 9, 10);
    const planned = await repo.upcoming(now);
    expect(planned.map((p) => p.at.getMinutes()).slice(0, 3)).toEqual([30, 0, 30]);
    expect(planned[0]!.at).toEqual(new Date(2026, 11, 1, 9, 30));
    expect((await repo.current(planned[1]!.at))?.id).toBe(planned[1]!.quote.id);
    expect(planned).toHaveLength(60);

    await repo.setFrequency({ every: 'day', time: '07:30' });
    const days = await repo.upcoming(now);
    expect(days[0]!.at).toEqual(new Date(2026, 11, 2, 7, 30));
    expect(days).toHaveLength(30);
  });

  it('bundles the themed library', async () => {
    const { repo } = await setup();
    const { themes } = await repo.facets();
    expect(themes.length).toBeGreaterThan(30);
    expect((await repo.list()).length).toBeGreaterThan(2000);
  });

  it('keeps favourites when the bundled library is refreshed', async () => {
    const { repo } = await setup();
    await repo.setFavorite(CORE_QUOTES[0]!.id, true);
    await repo.ensureCore();
    expect((await repo.list(true)).map((q) => q.id)).toEqual([CORE_QUOTES[0]!.id]);
  });

  it('imports, updates and removes a pack', async () => {
    const { repo } = await setup();
    const total = (await repo.list()).length;
    const pack = {
      pack: 'stoiciens',
      quotes: [
        { id: 'a', text: 'Un', author: 'Sénèque' },
        { id: 'b', text: 'Deux' },
      ],
    };
    expect(await repo.importPack(pack)).toEqual({ pack: 'stoiciens', count: 2 });
    await repo.setFavorite('stoiciens:a', true);

    // Re-import of an updated pack: idempotent, favourite kept, dropped quote removed.
    await repo.importPack({ ...pack, quotes: [{ id: 'a', text: 'Un, corrigé' }] });
    expect(await repo.packs()).toEqual([{ pack: 'stoiciens', count: 1 }]);
    const [fav] = await repo.list(true);
    expect(fav).toMatchObject({ id: 'stoiciens:a', text: 'Un, corrigé', isFavorite: true });

    await repo.removePack('stoiciens');
    expect(await repo.packs()).toEqual([]);
    expect(await repo.list(true)).toEqual([]);
    expect(await repo.list()).toHaveLength(total);
  });

  it('rejects invalid packs and never touches the core library', async () => {
    const { repo } = await setup();
    const total = (await repo.list()).length;
    await expect(repo.importPack({ pack: 'core', quotes: [{ text: 'x' }] })).rejects.toThrow();
    await expect(repo.importPack({ pack: 'ok', quotes: [] })).rejects.toThrow();
    await expect(repo.importPack({ pack: 'ok', quotes: [{ text: '' }] })).rejects.toThrow();
    await expect(
      repo.importPack({
        pack: 'ok',
        quotes: [
          { id: 1, text: 'a' },
          { id: 1, text: 'b' },
        ],
      }),
    ).rejects.toThrow();
    await repo.removePack('core');
    expect(await repo.list()).toHaveLength(total);
    expect(await repo.packs()).toEqual([]);
  });
});
