import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { CORE_QUOTES } from './quotes';
import { quotesRepository } from './quotesRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  const repo = quotesRepository(db);
  await repo.ensureCore();
  return { db, repo };
}

describe('quotes', () => {
  it('keeps the quote of the day stable within a day and changes it the next day', async () => {
    const { repo } = await setup();
    const first = await repo.today('2026-12-01');
    expect((await repo.today('2026-12-01'))?.id).toBe(first?.id);
    expect((await repo.today('2026-12-02'))?.id).not.toBe(first?.id);
  });

  it('keeps favourites when the bundled library is refreshed', async () => {
    const { repo } = await setup();
    await repo.setFavorite(CORE_QUOTES[0]!.id, true);
    await repo.ensureCore();
    expect((await repo.list(true)).map((q) => q.id)).toEqual([CORE_QUOTES[0]!.id]);
  });

  it('imports, updates and removes a pack', async () => {
    const { repo } = await setup();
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
    expect(await repo.list()).toHaveLength(CORE_QUOTES.length);
  });

  it('rejects invalid packs and never touches the core library', async () => {
    const { repo } = await setup();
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
    expect(await repo.list()).toHaveLength(CORE_QUOTES.length);
    expect(await repo.packs()).toEqual([]);
  });
});
