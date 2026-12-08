import { z } from 'zod';
import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import { settingsRepository } from '@/modules/settings/settingsRepository';
import type { LocalDate, Quote } from '@/shared/types/models';
import { CORE_QUOTES } from './quotes';

/**
 * Optional quote pack (PRD 4.4.2), a JSON file the user downloads and imports: no server needed.
 * `{ "pack": "stoiciens", "quotes": [{ "id": "1", "text": "…", "author": "…", "source": "…" }] }`
 * Give each quote a stable `id` so favourites survive a re-import of an updated pack.
 */
export const quotePackSchema = z.object({
  pack: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N} _-]{1,40}$/u)
    .refine((p) => p.toLowerCase() !== 'core'),
  quotes: z
    .array(
      z.object({
        id: z.union([z.string().trim().min(1).max(40), z.number().int()]).optional(),
        text: z.string().trim().min(1).max(1000),
        author: z.string().trim().max(120).nullish(),
        source: z.string().trim().max(200).nullish(),
      }),
    )
    .min(1)
    .max(5000),
});

/** Settings key: show the quote of the day on the home screen (PRD 9). */
export const QUOTE_ON_HOME = 'quote.showOnHome';

export interface QuoteItem extends Quote {
  isFavorite: boolean;
}

interface QuoteRow {
  id: string;
  text: string;
  author: string | null;
  source: string | null;
  pack: string;
  fav: number;
}

const toItem = (r: QuoteRow): QuoteItem => ({
  id: r.id,
  text: r.text,
  author: r.author,
  source: r.source,
  pack: r.pack,
  isFavorite: r.fav === 1,
});

const SELECT = `SELECT q.*, (f.quote_id IS NOT NULL) AS fav FROM quotes q
  LEFT JOIN favorite_quotes f ON f.quote_id = q.id`;

export function quotesRepository(db: Db = getDb()) {
  /** Explicit, so it does not depend on the foreign_keys pragma being on. */
  async function removeQuote(id: string) {
    await db.run('DELETE FROM favorite_quotes WHERE quote_id = ?', [id]);
    await db.run('DELETE FROM quotes WHERE id = ?', [id]);
  }

  return {
    /** Seeds or refreshes the bundled library. Idempotent; favourites are kept. */
    ensureCore(): Promise<void> {
      return transaction(db, async () => {
        for (const q of CORE_QUOTES) {
          await db.run(
            `INSERT INTO quotes (id, text, author, source, pack) VALUES (?, ?, ?, ?, 'core')
             ON CONFLICT(id) DO UPDATE SET text = excluded.text, author = excluded.author,
               source = excluded.source`,
            [q.id, q.text, q.author, q.source],
          );
        }
      });
    },

    /**
     * Quote of the day (PRD 4.4.1): picked at random once per local day, then stable until the
     * next local day. Never the same as the previous pick when there is a choice.
     */
    async today(date: LocalDate): Promise<QuoteItem | null> {
      const settings = settingsRepository(db);
      const saved = await settings.get<{ date: string; id: string } | null>('quote.today', null);
      if (saved?.date === date) {
        const [row] = await db.query<QuoteRow>(`${SELECT} WHERE q.id = ?`, [saved.id]);
        if (row) return toItem(row);
      }
      const [row] = await db.query<QuoteRow>(
        `${SELECT} WHERE q.id IS NOT ? ORDER BY random() LIMIT 1`,
        [saved?.id ?? null],
      );
      const pick = row ?? (await db.query<QuoteRow>(`${SELECT} LIMIT 1`))[0];
      if (!pick) return null;
      await settings.set('quote.today', { date, id: pick.id });
      return toItem(pick);
    },

    async list(favoritesOnly = false): Promise<QuoteItem[]> {
      const rows = await db.query<QuoteRow>(
        `${SELECT} ${favoritesOnly ? 'WHERE f.quote_id IS NOT NULL ORDER BY f.created_at DESC' : 'ORDER BY q.author, q.id'}`,
      );
      return rows.map(toItem);
    },

    /** Adds or replaces a pack; quotes dropped from the new version are removed. Returns the count. */
    async importPack(data: unknown): Promise<{ pack: string; count: number }> {
      const { pack, quotes } = quotePackSchema.parse(data);
      return transaction(db, async () => {
        const ids = quotes.map((q, i) => `${pack}:${q.id ?? i + 1}`);
        if (new Set(ids).size !== ids.length) throw new Error('Duplicate quote id in pack');
        for (const [i, q] of quotes.entries()) {
          await db.run(
            `INSERT INTO quotes (id, text, author, source, pack) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET text = excluded.text, author = excluded.author,
               source = excluded.source`,
            [ids[i]!, q.text, q.author || null, q.source || null, pack],
          );
        }
        const old = await db.query<{ id: string }>('SELECT id FROM quotes WHERE pack = ?', [pack]);
        const keep = new Set(ids);
        for (const { id } of old) if (!keep.has(id)) await removeQuote(id);
        return { pack, count: quotes.length };
      });
    },

    /** Imported packs with their size; the bundled library is not listed. */
    packs(): Promise<{ pack: string; count: number }[]> {
      return db.query(
        "SELECT pack, COUNT(*) AS count FROM quotes WHERE pack <> 'core' GROUP BY pack ORDER BY pack",
      );
    },

    removePack(pack: string): Promise<void> {
      if (pack === 'core') return Promise.resolve();
      return transaction(db, async () => {
        const rows = await db.query<{ id: string }>('SELECT id FROM quotes WHERE pack = ?', [pack]);
        for (const { id } of rows) await removeQuote(id);
      });
    },

    setFavorite(id: string, on: boolean): Promise<void> {
      return transaction(db, async () => {
        if (on) {
          await db.run(
            'INSERT OR IGNORE INTO favorite_quotes (quote_id, created_at) VALUES (?, ?)',
            [id, new Date().toISOString()],
          );
        } else {
          await db.run('DELETE FROM favorite_quotes WHERE quote_id = ?', [id]);
        }
      });
    },
  };
}

/** "« text » — Author, Source" for sharing. */
export const quoteAsText = (q: Quote) =>
  `« ${q.text} »${q.author ? ` — ${q.author}${q.source ? `, ${q.source}` : ''}` : ''}`;
