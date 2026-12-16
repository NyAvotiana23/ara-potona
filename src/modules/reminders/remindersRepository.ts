import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import { toLocalDate } from '@/shared/dates';
import type { LocalDate, LocalDateTime, Reminder } from '@/shared/types/models';

/** Weekday numbers as Capacitor uses them: 1 = Sunday … 7 = Saturday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Display order, Monday first. */
export const WEEK: Weekday[] = [2, 3, 4, 5, 6, 7, 1];

export type Repeat =
  { kind: 'none' } | { kind: 'daily' } | { kind: 'weekly'; days: Weekday[] } | { kind: 'monthly' };

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

export function parseRepeat(rule: string | null): Repeat {
  if (rule === 'DAILY') return { kind: 'daily' };
  if (rule === 'MONTHLY') return { kind: 'monthly' };
  if (rule?.startsWith('WEEKLY:')) {
    const days = rule
      .slice(7)
      .split(',')
      .map((c) => (CODES.indexOf(c) + 1) as Weekday)
      .filter((d) => d > 0);
    if (days.length) return { kind: 'weekly', days };
  }
  return { kind: 'none' };
}

export function formatRepeat(r: Repeat): string | null {
  if (r.kind === 'daily') return 'DAILY';
  if (r.kind === 'monthly') return 'MONTHLY';
  if (r.kind === 'weekly' && r.days.length) {
    return `WEEKLY:${[...new Set(r.days)]
      .sort()
      .map((d) => CODES[d - 1])
      .join(',')}`;
  }
  return null;
}

export interface ReminderInput {
  title: string;
  body: string | null;
  memoryId: string | null;
  taskId: string | null;
  /** Local wall-clock 'YYYY-MM-DDTHH:mm': follows the phone across timezones. */
  fireAt: string;
  repeat: Repeat;
}

export interface ReminderItem extends Reminder {
  repeat: Repeat;
  /** Linked task is done: its reminder no longer fires. */
  taskDone: boolean;
}

interface Row {
  id: string;
  title: string;
  body: string | null;
  memory_id: string | null;
  task_id: string | null;
  fire_at: string;
  repeat_rule: string | null;
  is_enabled: number;
  notification_id: number;
  created_at: string;
  updated_at: string;
  task_status: string | null;
}

const toItem = (r: Row): ReminderItem => ({
  id: r.id,
  title: r.title,
  body: r.body,
  memoryId: r.memory_id,
  taskId: r.task_id,
  fireAt: r.fire_at,
  repeatRule: r.repeat_rule,
  repeat: parseRepeat(r.repeat_rule),
  isEnabled: r.is_enabled === 1,
  notificationId: r.notification_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  taskDone: r.task_status === 'done',
});

const SELECT = `SELECT r.*, t.status AS task_status FROM reminders r
  LEFT JOIN tasks t ON t.id = r.task_id`;

/** First notification id for reminders; 1–999 are reserved for app notifications. */
const FIRST_ID = 1000;

export function remindersRepository(db: Db = getDb()) {
  const params = (i: ReminderInput) => [
    i.title.trim(),
    i.body?.trim() || null,
    i.memoryId,
    i.taskId,
    i.fireAt,
    formatRepeat(i.repeat),
  ];

  return {
    async list(target: { memoryId?: string; taskId?: string } = {}): Promise<ReminderItem[]> {
      const where = target.memoryId
        ? ' WHERE r.memory_id = ?'
        : target.taskId
          ? ' WHERE r.task_id = ?'
          : '';
      const rows = await db.query<Row>(
        `${SELECT}${where} ORDER BY r.is_enabled DESC, r.fire_at`,
        where ? [(target.memoryId ?? target.taskId)!] : [],
      );
      return rows.map(toItem);
    },

    async get(id: string): Promise<ReminderItem | null> {
      const [row] = await db.query<Row>(`${SELECT} WHERE r.id = ?`, [id]);
      return row ? toItem(row) : null;
    },

    create(input: ReminderInput): Promise<string> {
      return transaction(db, async () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const [last] = await db.query<{ n: number | null }>(
          'SELECT MAX(notification_id) AS n FROM reminders',
        );
        await db.run(
          `INSERT INTO reminders (title, body, memory_id, task_id, fire_at, repeat_rule,
             id, notification_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...params(input), id, Math.max(last?.n ?? 0, FIRST_ID - 1) + 1, now, now],
        );
        return id;
      });
    },

    update(id: string, input: ReminderInput): Promise<void> {
      return transaction(db, async () => {
        await db.run(
          `UPDATE reminders SET title = ?, body = ?, memory_id = ?, task_id = ?, fire_at = ?,
             repeat_rule = ?, is_enabled = 1, updated_at = ? WHERE id = ?`,
          [...params(input), new Date().toISOString(), id],
        );
      });
    },

    setEnabled(id: string, isEnabled: boolean): Promise<void> {
      return transaction(db, async () => {
        await db.run('UPDATE reminders SET is_enabled = ?, updated_at = ? WHERE id = ?', [
          isEnabled ? 1 : 0,
          new Date().toISOString(),
          id,
        ]);
      });
    },

    remove(id: string): Promise<void> {
      return transaction(db, async () => {
        await db.run('DELETE FROM reminders WHERE id = ?', [id]);
      });
    },

    /**
     * Open tasks starting after `now` (a LocalDateTime) that have no reminder of their own: they
     * get an automatic one at their start. A reminder added by hand (even switched off) takes
     * over. Tasks with a bare start date (saved before times existed) have no moment to ring at.
     */
    startingTasks(now: LocalDateTime): Promise<{ id: string; startDate: LocalDateTime }[]> {
      return db.query(
        `SELECT id, start_date AS startDate FROM tasks t
         WHERE parent_task_id IS NULL AND status <> 'done'
           AND length(start_date) = 16 AND start_date > ?
           AND NOT EXISTS (SELECT 1 FROM reminders r WHERE r.task_id = t.id)
         ORDER BY start_date LIMIT 64`,
        [now],
      );
    },

    /**
     * Visible memories that turn N years old on one of the `days` local dates starting at
     * `from`: one per date, the most important then the oldest (PRD 4.6 "Souvenir passé").
     */
    async anniversaries(
      from: Date,
      days: number,
    ): Promise<{ date: LocalDate; memoryId: string; years: number }[]> {
      const dates = Array.from({ length: days }, (_, i) =>
        toLocalDate(new Date(from.getFullYear(), from.getMonth(), from.getDate() + i)),
      );
      const byMonthDay = new Map(dates.map((d) => [d.slice(5), d]));
      const rows = await db.query<{ id: string; md: string; local_date: string }>(
        `SELECT id, local_date, substr(local_date, 6) AS md FROM memories
         WHERE is_hidden = 0 AND local_date < ?
           AND substr(local_date, 6) IN (${dates.map(() => '?').join(',')})
         ORDER BY COALESCE(importance, 0) DESC, local_date`,
        [`${from.getFullYear()}-01-01`, ...dates.map((d) => d.slice(5))],
      );
      const seen = new Map<string, { date: LocalDate; memoryId: string; years: number }>();
      for (const r of rows) {
        if (seen.has(r.md)) continue;
        const date = byMonthDay.get(r.md)!;
        seen.set(r.md, {
          date,
          memoryId: r.id,
          years: +date.slice(0, 4) - +r.local_date.slice(0, 4),
        });
      }
      return [...seen.values()];
    },
  };
}

/* ---------- Planning: reminder -> notifications (pure, tested) ---------- */

export interface Planned {
  id: number;
  /** One-shot instant. */
  at?: Date;
  /** Repeating match in device time. */
  on?: { weekday?: Weekday; day?: number; hour: number; minute: number };
}

/** Notification ids owned by one reminder: notificationId * SLOTS … + SLOTS - 1. */
const SLOTS = 32;

/** The first `count` instants strictly after `after` that match the rule (device time). */
function occurrences(repeat: Repeat, at: Date, after: Date, count: number): Date[] {
  const out: Date[] = [];
  for (let i = 0; out.length < count && i <= count * 31; i++) {
    const d = new Date(
      after.getFullYear(),
      after.getMonth(),
      after.getDate() + i,
      at.getHours(),
      at.getMinutes(),
    );
    if (d <= after) continue;
    if (repeat.kind === 'weekly' && !repeat.days.includes((d.getDay() + 1) as Weekday)) continue;
    if (repeat.kind === 'monthly') {
      // A shorter month fires on its last day.
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (d.getDate() !== Math.min(at.getDate(), last)) continue;
    }
    out.push(d);
  }
  return out;
}

export function planReminder(r: ReminderItem, now: Date): Planned[] {
  if (!r.isEnabled || r.taskDone) return [];
  const at = new Date(r.fireAt);
  if (Number.isNaN(at.getTime())) return [];
  const base = r.notificationId * SLOTS;
  if (r.repeat.kind === 'none') return at > now ? [{ id: base, at }] : [];

  // Android's repeating match knows neither a start date nor "last day of the month": plan
  // those one by one. ponytail: 32 occurrences (12 months) ahead, refilled at each launch.
  const notStarted = at > now && occurrences(r.repeat, at, now, 1)[0]! < at;
  const clamped = r.repeat.kind === 'monthly' && at.getDate() > 28;
  if (notStarted || clamped) {
    const after = at > now ? new Date(at.getTime() - 1) : now;
    const count = r.repeat.kind === 'monthly' ? 12 : SLOTS;
    return occurrences(r.repeat, at, after, count).map((d, i) => ({ id: base + i, at: d }));
  }

  const hm = { hour: at.getHours(), minute: at.getMinutes() };
  switch (r.repeat.kind) {
    case 'daily':
      return [{ id: base, on: hm }];
    case 'weekly':
      return r.repeat.days.map((weekday) => ({ id: base + weekday, on: { weekday, ...hm } }));
    case 'monthly':
      return [{ id: base, on: { day: at.getDate(), ...hm } }];
  }
}

/** Is this one-shot reminder already behind us? */
export const isPast = (r: ReminderItem, now = new Date()) =>
  r.repeat.kind === 'none' && new Date(r.fireAt) <= now;
