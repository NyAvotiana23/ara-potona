import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import type { LocalDate } from '@/shared/types/models';

/** Snapshot stored in daily_reviews.summary_json. Memories are referenced, never copied (BR-008). */
export interface DaySummary {
  memoryCount: number;
  photoCount: number;
  favoriteCount: number;
  tasksDone: number;
  /** Category ids with their memory count, most frequent first. */
  categories: { id: string; count: number }[];
  places: string[];
  memoryIds: string[];
}

export interface DailyReviewView {
  localDate: LocalDate;
  summary: DaySummary;
  highlightMemoryId: string | null;
  userNote: string | null;
  /** False for a quiet day nobody wrote about: shown, but not stored. */
  saved: boolean;
}

interface ReviewRow {
  local_date: string;
  summary_json: string;
  highlight_memory_id: string | null;
  user_note: string | null;
}

const toView = (r: ReviewRow): DailyReviewView => ({
  localDate: r.local_date,
  summary: JSON.parse(r.summary_json) as DaySummary,
  highlightMemoryId: r.highlight_memory_id,
  userNote: r.user_note,
  saved: true,
});

export function reviewsRepository(db: Db = getDb()) {
  /** Deterministic, local aggregation of one day (PRD 4.3.1): no network, no AI. */
  async function summarize(
    date: LocalDate,
  ): Promise<{ summary: DaySummary; autoHighlight: string | null }> {
    const memories = await db.query<{
      id: string;
      category_id: string;
      is_favorite: number;
      place_name: string | null;
      photos: number;
    }>(
      `SELECT m.id, m.category_id, m.is_favorite, p.name AS place_name,
              (SELECT COUNT(*) FROM media x WHERE x.memory_id = m.id AND x.type = 'photo') AS photos
       FROM memories m LEFT JOIN places p ON p.id = m.place_id
       WHERE m.local_date = ? AND m.is_hidden = 0
       ORDER BY m.is_favorite DESC, COALESCE(m.importance, 0) DESC,
                (m.description IS NOT NULL) DESC, m.local_time DESC`,
      [date],
    );
    // ponytail: completed_at is a UTC instant read in the device's current timezone;
    // store a local completion date on tasks if travellers ever see tasks on the wrong day.
    const [tasks] = await db.query<{ n: number }>(
      `SELECT COUNT(*) AS n FROM tasks WHERE status = 'done' AND completed_at IS NOT NULL
         AND date(completed_at, 'localtime') = ?`,
      [date],
    );
    const counts = new Map<string, number>();
    for (const m of memories) counts.set(m.category_id, (counts.get(m.category_id) ?? 0) + 1);
    return {
      summary: {
        memoryCount: memories.length,
        photoCount: memories.reduce((n, m) => n + m.photos, 0),
        favoriteCount: memories.filter((m) => m.is_favorite === 1).length,
        tasksDone: tasks?.n ?? 0,
        categories: [...counts]
          .map(([id, count]) => ({ id, count }))
          .sort((a, b) => b.count - a.count),
        places: [...new Set(memories.map((m) => m.place_name).filter((p): p is string => !!p))],
        memoryIds: memories.map((m) => m.id),
      },
      autoHighlight: memories[0]?.id ?? null,
    };
  }

  async function find(date: LocalDate): Promise<DailyReviewView | null> {
    const [row] = await db.query<ReviewRow>('SELECT * FROM daily_reviews WHERE local_date = ?', [
      date,
    ]);
    return row ? toView(row) : null;
  }

  /** Insert or refresh the row for `date` (UNIQUE local_date keeps it idempotent). */
  async function upsert(
    date: LocalDate,
    summary: DaySummary,
    highlight: string | null,
    note: string | null,
  ) {
    const now = new Date().toISOString();
    await db.run(
      `INSERT INTO daily_reviews (id, local_date, summary_json, highlight_memory_id, user_note,
         created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(local_date) DO UPDATE SET summary_json = excluded.summary_json,
         highlight_memory_id = excluded.highlight_memory_id, user_note = excluded.user_note,
         updated_at = excluded.updated_at`,
      [crypto.randomUUID(), date, JSON.stringify(summary), highlight, note, now, now],
    );
  }

  return {
    /**
     * Builds the review of `date` from current data and stores it. Re-running only refreshes
     * the stats: the user's note and chosen highlight survive while that memory is still there.
     */
    generate(date: LocalDate): Promise<DailyReviewView> {
      return transaction(db, async () => {
        const { summary, autoHighlight } = await summarize(date);
        const existing = await find(date);
        const kept = existing?.highlightMemoryId;
        const highlight = kept && summary.memoryIds.includes(kept) ? kept : autoHighlight;
        const note = existing?.userNote ?? null;
        if (!existing && summary.memoryCount === 0 && summary.tasksDone === 0) {
          return {
            localDate: date,
            summary,
            highlightMemoryId: null,
            userNote: null,
            saved: false,
          };
        }
        await upsert(date, summary, highlight, note);
        return {
          localDate: date,
          summary,
          highlightMemoryId: highlight,
          userNote: note,
          saved: true,
        };
      });
    },

    get: find,

    /** The user enriches the review (PRD 4.3.3); memories themselves are untouched. */
    edit(
      date: LocalDate,
      changes: { userNote?: string | null; highlightMemoryId?: string | null },
    ) {
      return transaction(db, async () => {
        const existing = await find(date);
        const summary = existing?.summary ?? (await summarize(date)).summary;
        const note =
          changes.userNote !== undefined
            ? changes.userNote?.trim() || null
            : (existing?.userNote ?? null);
        const highlight =
          changes.highlightMemoryId !== undefined
            ? changes.highlightMemoryId
            : (existing?.highlightMemoryId ?? null);
        await upsert(date, summary, highlight, note);
      });
    },

    /** Saved reviews, newest first. */
    async history(): Promise<DailyReviewView[]> {
      const rows = await db.query<ReviewRow>(
        'SELECT * FROM daily_reviews ORDER BY local_date DESC',
      );
      return rows.map(toView);
    },

    /**
     * Catch-up at startup (PRD 4.3.3): Android may skip background work, so yesterday's review,
     * and today's once its hour has passed, are built on the next launch instead.
     */
    async catchUp(today: LocalDate, yesterday: LocalDate, todayDue: boolean): Promise<void> {
      await this.generate(yesterday);
      if (todayDue) await this.generate(today);
    },
  };
}
