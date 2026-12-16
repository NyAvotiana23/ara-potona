import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { categoriesRepository } from './categoriesRepository';

describe('relabelSystem', () => {
  it('translates default names and keeps the ones the user renamed', async () => {
    const db = await openSqlJsDb();
    await migrate(db);
    const cats = categoriesRepository(db);
    await cats.ensureSystem();
    await db.run(`UPDATE categories SET name = 'Mes joies' WHERE system_key = 'joyeux'`);

    await cats.relabelSystem('fr', 'en');
    const names = async () =>
      Object.fromEntries((await cats.list()).map((c) => [c.systemKey, c.name]));
    expect(await names()).toMatchObject({ joyeux: 'Mes joies', amour: 'Love', idee: 'Idea' });

    await cats.relabelSystem('en', 'fr');
    expect(await names()).toMatchObject({ joyeux: 'Mes joies', amour: 'Amour', idee: 'Idée' });
  });
});
