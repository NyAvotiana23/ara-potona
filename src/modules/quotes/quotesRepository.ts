import { z } from 'zod';
import { getDb, transaction, type Db, type SqlValue } from '@/infrastructure/database/db';
import { settingsRepository } from '@/modules/settings/settingsRepository';
import { toLocalDate } from '@/shared/dates';
import { getLocale } from '@/shared/i18n';
import type { LocalTime, Quote } from '@/shared/types/models';
import { CORE_QUOTES } from './quotes';

/**
 * Optional quote pack (PRD 4.4.2), a JSON file the user downloads and imports: no server needed.
 * `{ "pack": "stoiciens", "quotes": [{ "id": "1", "text": "…", "author": "…", "source": "…",
 * "themes": ["…"] }] }`. Give each quote a stable `id` so favourites survive a re-import.
 */
export const quotePackSchema = z.object({
  pack: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N} _-]{1,40}$/u)
    .refine((p) => !['core', LIBRARY_PACK].includes(p.toLowerCase())),
  quotes: z
    .array(
      z.object({
        id: z.union([z.string().trim().min(1).max(40), z.number().int()]).optional(),
        text: z.string().trim().min(1).max(1000),
        author: z.string().trim().max(120).nullish(),
        source: z.string().trim().max(200).nullish(),
        themes: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20).nullish(),
      }),
    )
    .min(1)
    .max(5000),
});

/** Settings key: show the current quote on the home screen (PRD 9). */
export const QUOTE_ON_HOME = 'quote.showOnHome';
const FREQUENCY = 'quote.frequency';
const FILTERS = 'quote.filters';
const CURRENT = 'quote.current';
const UPCOMING = 'quote.upcoming';
const LIBRARY_VERSION_KEY = 'quote.libraryVersion';
/** Bump when quotes.ts or library.json change, so the bundled quotes are written again. */
const LIBRARY_VERSION = 1;
/** Pack name of library.json (built by scripts/build-quotes.cjs). */
const LIBRARY_PACK = 'philo';
/** Packs shipped with the app: never exported, the next install seeds them again. */
export const LIBRARY_PACKS = ['core', LIBRARY_PACK];

/** How often the quote changes: every day at a time, or every N minutes. */
export type QuoteFrequency =
  { every: 'day'; time: LocalTime } | { every: 'minutes'; minutes: number };
export const DEFAULT_FREQUENCY: QuoteFrequency = { every: 'day', time: '08:00' };

/**
 * Which quotes may be shown. Within a list: any match; between lists: all must hold.
 * Empty `themes`/`authors` = no restriction. Unknown author = ''.
 */
export interface QuoteFilters {
  themes: string[];
  notThemes: string[];
  authors: string[];
  notAuthors: string[];
}
export const NO_FILTERS: QuoteFilters = { themes: [], notThemes: [], authors: [], notAuthors: [] };

export function matchesFilters(q: Pick<Quote, 'author' | 'themes'>, f: QuoteFilters): boolean {
  const author = q.author ?? '';
  return (
    (!f.themes.length || q.themes.some((t) => f.themes.includes(t))) &&
    (!f.authors.length || f.authors.includes(author)) &&
    !q.themes.some((t) => f.notThemes.includes(t)) &&
    !f.notAuthors.includes(author)
  );
}

/**
 * Identifies the slot the quote belongs to: it changes when the next quote is due. Minutes are
 * counted on the local clock, so "every 60 minutes" changes on the hour.
 */
export function quotePeriod(f: QuoteFrequency, now: Date): string {
  if (f.every === 'minutes') {
    const local = Math.floor(now.getTime() / 60_000) - now.getTimezoneOffset();
    return `m${f.minutes}:${Math.floor(local / Math.max(1, f.minutes))}`;
  }
  const [h, m] = f.time.split(':').map(Number);
  const day = new Date(now);
  if (now.getHours() * 60 + now.getMinutes() < h! * 60 + m!) day.setDate(day.getDate() - 1);
  return `d${toLocalDate(day)}T${f.time}`;
}

/**
 * Next instants the quote changes, within 30 days, at most `max` (one notification each;
 * re-planned at every launch and resume).
 */
export function nextQuoteChanges(f: QuoteFrequency, now: Date, max = 60): Date[] {
  const until = now.getTime() + 30 * 86_400_000;
  const out: Date[] = [];
  if (f.every === 'day') {
    const [h, m] = f.time.split(':').map(Number);
    const at = new Date(now);
    at.setHours(h!, m!, 0, 0);
    if (at <= now) at.setDate(at.getDate() + 1);
    while (out.length < max && at.getTime() <= until) {
      out.push(new Date(at));
      at.setDate(at.getDate() + 1);
    }
    return out;
  }
  // ponytail: offset taken once; a DST change inside the window shifts the rest by an hour,
  // fixed at the next re-plan.
  const offset = now.getTimezoneOffset();
  const step = Math.max(1, f.minutes);
  const local = Math.floor(now.getTime() / 60_000) - offset;
  for (let k = Math.floor(local / step) + 1; out.length < max; k++) {
    const at = new Date((k * step + offset) * 60_000);
    if (at.getTime() > until) break;
    out.push(at);
  }
  return out;
}

export interface QuoteItem extends Quote {
  isFavorite: boolean;
}

interface QuoteRow {
  id: string;
  text: string;
  author: string | null;
  source: string | null;
  pack: string;
  themes: string;
  fav: number;
}

const parseThemes = (s: string): string[] => {
  try {
    const v: unknown = JSON.parse(s);
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
};

const toItem = (r: QuoteRow): QuoteItem => ({
  id: r.id,
  text: r.text,
  author: r.author,
  source: r.source,
  pack: r.pack,
  themes: parseThemes(r.themes),
  isFavorite: r.fav === 1,
});

const SELECT = `SELECT q.*, (f.quote_id IS NOT NULL) AS fav FROM quotes q
  LEFT JOIN favorite_quotes f ON f.quote_id = q.id`;

type NewQuote = [
  id: string,
  text: string,
  author: string | null,
  source: string | null,
  themes: string[],
];

export function quotesRepository(db: Db = getDb()) {
  const settings = settingsRepository(db);

  /** Explicit, so it does not depend on the foreign_keys pragma being on. */
  async function removeQuote(id: string) {
    await db.run('DELETE FROM favorite_quotes WHERE quote_id = ?', [id]);
    await db.run('DELETE FROM quotes WHERE id = ?', [id]);
  }

  /** Upsert in chunks: one bridge call per 100 rows instead of one per row. */
  async function upsert(pack: string, rows: NewQuote[]) {
    for (let i = 0; i < rows.length; i += 100) {
      const chunk = rows.slice(i, i + 100);
      await db.run(
        `INSERT INTO quotes (id, text, author, source, pack, themes) VALUES
         ${chunk.map(() => '(?, ?, ?, ?, ?, ?)').join(', ')}
         ON CONFLICT(id) DO UPDATE SET text = excluded.text, author = excluded.author,
           source = excluded.source, themes = excluded.themes`,
        chunk.flatMap(([id, text, author, source, themes]): SqlValue[] => [
          id,
          text,
          author,
          source,
          pack,
          JSON.stringify(themes),
        ]),
      );
    }
  }

  const frequency = () => settings.get<QuoteFrequency>(FREQUENCY, DEFAULT_FREQUENCY);

  async function filters() {
    return { ...NO_FILTERS, ...(await settings.get<Partial<QuoteFilters>>(FILTERS, {})) };
  }

  /** Ids of the quotes the filters allow. */
  async function allowed(): Promise<string[]> {
    const f = await filters();
    const all = await db.query<{ id: string; author: string | null; themes: string }>(
      'SELECT id, author, themes FROM quotes',
    );
    return all
      .filter((q) => matchesFilters({ author: q.author, themes: parseThemes(q.themes) }, f))
      .map((q) => q.id);
  }

  /** Random id from `ids`, other than `skip` when there is a choice. */
  const randomId = (ids: string[], skip: string | null) => {
    const pool = ids.length > 1 ? ids.filter((id) => id !== skip) : ids;
    return pool[Math.floor(Math.random() * pool.length)] ?? null;
  };

  async function byId(id: string | null | undefined): Promise<QuoteItem | null> {
    if (!id) return null;
    const [row] = await db.query<QuoteRow>(`${SELECT} WHERE q.id = ?`, [id]);
    return row ? toItem(row) : null;
  }

  async function pick(skip: string | null): Promise<QuoteItem | null> {
    return byId(randomId(await allowed(), skip));
  }

  return {
    /** Seeds or refreshes the bundled quotes once per LIBRARY_VERSION. Favourites are kept. */
    async ensureCore(): Promise<void> {
      if ((await settings.get(LIBRARY_VERSION_KEY, 0)) === LIBRARY_VERSION) return;
      const { default: library } = await import('./library.json');
      await transaction(db, async () => {
        await upsert(
          'core',
          CORE_QUOTES.map((q) => [q.id, q.text, q.author, q.source, q.themes]),
        );
        await upsert(
          LIBRARY_PACK,
          library.map((q) => [`${LIBRARY_PACK}:${q.id}`, q.text, null, null, q.themes]),
        );
      });
      await settings.set(LIBRARY_VERSION_KEY, LIBRARY_VERSION);
    },

    frequency,
    setFrequency: (f: QuoteFrequency) => settings.set(FREQUENCY, f),
    filters,
    setFilters: (f: QuoteFilters) => settings.set(FILTERS, f),

    /**
     * Current quote (PRD 4.4.1): picked at random once per period (see QuoteFrequency), then
     * stable until the next one, or until the filters no longer allow it.
     */
    async current(now = new Date()): Promise<QuoteItem | null> {
      const period = quotePeriod(await frequency(), now);
      const saved = await settings.get<{ period: string; id: string } | null>(CURRENT, null);
      const planned = await settings.get<Record<string, string>>(UPCOMING, {});
      // The one already announced by a notification for this period wins.
      for (const id of [saved?.period === period ? saved.id : null, planned[period]]) {
        const q = await byId(id);
        if (q && matchesFilters(q, await filters())) {
          if (saved?.id !== q.id) await settings.set(CURRENT, { period, id: q.id });
          return q;
        }
      }
      const next = await pick(saved?.id ?? null);
      if (next) await settings.set(CURRENT, { period, id: next.id });
      return next;
    },

    /**
     * Picks the quotes of the coming periods now, so a notification can show the very quote
     * the app will display. Re-picked at every re-plan; returns when each one starts.
     */
    async upcoming(now = new Date()): Promise<{ at: Date; quote: QuoteItem }[]> {
      const f = await frequency();
      const ids = await allowed();
      const out: { at: Date; quote: QuoteItem }[] = [];
      const planned: Record<string, string> = {};
      let last = (await settings.get<{ id: string } | null>(CURRENT, null))?.id ?? null;
      for (const at of nextQuoteChanges(f, now)) {
        const quote = await byId(randomId(ids, last));
        if (!quote) break;
        planned[quotePeriod(f, at)] = last = quote.id;
        out.push({ at, quote });
      }
      await settings.set(UPCOMING, planned);
      return out;
    },

    /** Another random quote now; it stays until the next period. */
    async next(now = new Date()): Promise<QuoteItem | null> {
      const period = quotePeriod(await frequency(), now);
      const saved = await settings.get<{ id: string } | null>(CURRENT, null);
      const next = await pick(saved?.id ?? null);
      if (next) await settings.set(CURRENT, { period, id: next.id });
      return next;
    },

    /** Every theme and author with its quote count, for the filter screen. */
    async facets(): Promise<{ themes: [string, number][]; authors: [string, number][] }> {
      const rows = await db.query<{ author: string | null; themes: string }>(
        'SELECT author, themes FROM quotes',
      );
      const themes = new Map<string, number>();
      const authors = new Map<string, number>();
      for (const r of rows) {
        for (const t of parseThemes(r.themes)) themes.set(t, (themes.get(t) ?? 0) + 1);
        authors.set(r.author ?? '', (authors.get(r.author ?? '') ?? 0) + 1);
      }
      const sort = (m: Map<string, number>) =>
        [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], getLocale()));
      return { themes: sort(themes), authors: sort(authors) };
    },

    /** Favourites, or every quote the filters allow. */
    async list(favoritesOnly = false): Promise<QuoteItem[]> {
      const rows = await db.query<QuoteRow>(
        `${SELECT} ${favoritesOnly ? 'WHERE f.quote_id IS NOT NULL ORDER BY f.created_at DESC' : "ORDER BY q.author IS NULL, q.author, q.pack <> 'core', q.id"}`,
      );
      const items = rows.map(toItem);
      if (favoritesOnly) return items;
      const f = await filters();
      return items.filter((q) => matchesFilters(q, f));
    },

    /** Adds or replaces a pack; quotes dropped from the new version are removed. Returns the count. */
    async importPack(data: unknown): Promise<{ pack: string; count: number }> {
      const { pack, quotes } = quotePackSchema.parse(data);
      return transaction(db, async () => {
        const ids = quotes.map((q, i) => `${pack}:${q.id ?? i + 1}`);
        if (new Set(ids).size !== ids.length) throw new Error('Duplicate quote id in pack');
        await upsert(
          pack,
          quotes.map((q, i) => [
            ids[i]!,
            q.text,
            q.author || null,
            q.source || null,
            q.themes ?? [],
          ]),
        );
        const old = await db.query<{ id: string }>('SELECT id FROM quotes WHERE pack = ?', [pack]);
        const keep = new Set(ids);
        for (const { id } of old) if (!keep.has(id)) await removeQuote(id);
        return { pack, count: quotes.length };
      });
    },

    /** Imported packs with their size; the bundled ones are not listed. */
    packs(): Promise<{ pack: string; count: number }[]> {
      return db.query(
        'SELECT pack, COUNT(*) AS count FROM quotes WHERE pack NOT IN (?, ?) GROUP BY pack ORDER BY pack',
        ['core', LIBRARY_PACK],
      );
    },

    removePack(pack: string): Promise<void> {
      if (pack === 'core' || pack === LIBRARY_PACK) return Promise.resolve();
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
