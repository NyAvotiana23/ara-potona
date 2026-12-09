import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import {
  cancelAllNotifications,
  notificationPermission,
  scheduleNotifications,
  type LocalNotification,
} from '@/infrastructure/native';
import { quotesRepository } from '@/modules/quotes/quotesRepository';
import { planReminder, remindersRepository } from '@/modules/reminders/remindersRepository';
import { parseLocalDate, toLocalDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import type { LocalTime, NotificationKind, NotificationPreference } from '@/shared/types/models';

/** Kinds with an hour of their own; reminders added by hand follow their own time. */
export const DEFAULT_TIMES: Partial<Record<NotificationKind, LocalTime>> = {
  daily_review: '19:00',
  memory_anniversary: '09:00',
  task: '09:00', // automatic reminder on a task's due date
};

/**
 * Notification ids: 1 daily review, 100–129 anniversaries, 200–263 task due dates, 300–359
 * quote changes, >= 32000
 * reminders (see planReminder).
 */
const DAILY_IDS = { daily_review: 1 } as const;
const QUOTE_ID = 300;
const ANNIVERSARY_ID = 100;
const DUE_ID = 200;
/** Anniversaries planned ahead; re-planned at every launch and resume. */
const ANNIVERSARY_DAYS = 30;

export function notificationsRepository(db: Db = getDb()) {
  return {
    async get(kind: NotificationKind): Promise<NotificationPreference> {
      const [r] = await db.query<{ is_enabled: number; time: string | null }>(
        'SELECT is_enabled, time FROM notification_preferences WHERE kind = ?',
        [kind],
      );
      return { kind, isEnabled: r?.is_enabled === 1, time: r?.time ?? null };
    },

    set(kind: NotificationKind, isEnabled: boolean, time: LocalTime | null): Promise<void> {
      return transaction(db, async () => {
        await db.run(
          `INSERT INTO notification_preferences (kind, is_enabled, time) VALUES (?, ?, ?)
           ON CONFLICT(kind) DO UPDATE SET is_enabled = excluded.is_enabled, time = excluded.time`,
          [kind, isEnabled ? 1 : 0, time],
        );
      });
    },
  };
}

const hm = (time: string) => {
  const [hour, minute] = time.split(':').map(Number);
  return { hour: hour!, minute: minute! };
};

/**
 * Re-plans every notification (daily, anniversaries, reminders) from the database. Called at
 * startup, on resume and after every change, so timezone and clock changes are picked up on
 * the next launch; Android itself restores planned alarms after a reboot. Never prompts:
 * without permission it only clears what was planned.
 */
export function syncNotifications(now = new Date()): Promise<void> {
  // Serialised: two overlapping runs would cancel each other's notifications.
  const run = planned.then(() => plan(now));
  planned = run.catch(() => undefined);
  return run;
}

let planned: Promise<unknown> = Promise.resolve();

async function plan(now: Date): Promise<void> {
  await cancelAllNotifications().catch(() => undefined);
  if ((await notificationPermission()) !== 'granted') return;
  const prefs = notificationsRepository();
  const on = async (kind: NotificationKind) => {
    const p = await prefs.get(kind);
    return p.isEnabled ? (p.time ?? DEFAULT_TIMES[kind] ?? '') : null;
  };
  const list: LocalNotification[] = [];

  const review = await on('daily_review');
  if (review) {
    list.push({
      id: DAILY_IDS.daily_review,
      on: hm(review),
      title: t('notif.review.title'),
      body: t('notif.review.body'),
      route: '/day/today',
    });
  }
  // One notification per quote change, showing the very quote the app will display then.
  if ((await prefs.get('quote')).isEnabled) {
    for (const [i, { at, quote }] of (await quotesRepository().upcoming(now)).entries()) {
      list.push({
        id: QUOTE_ID + i,
        at,
        title: quote.author ?? t('notif.quote.title'),
        body: quote.text,
        route: '/home',
      });
    }
  }

  const anniversary = await on('memory_anniversary');
  if (anniversary) {
    const time = hm(anniversary);
    const days = await remindersRepository().anniversaries(now, ANNIVERSARY_DAYS);
    for (const { date, memoryId, years } of days) {
      const at = parseLocalDate(date);
      at.setHours(time.hour, time.minute);
      if (at <= now) continue;
      const offset = Math.round((at.getTime() - now.getTime()) / 86_400_000);
      list.push({
        id: ANNIVERSARY_ID + (offset % ANNIVERSARY_DAYS),
        at,
        // Never the memory's content on the lock screen.
        title: t('notif.anniversary.title'),
        body: tp('notif.anniversary', years),
        route: `/memories/${memoryId}`,
      });
    }
  }

  const taskOn = await on('task');
  const memoryOn = await on('memory');
  for (const r of await remindersRepository().list()) {
    if ((r.taskId && taskOn === null) || (r.memoryId && memoryOn === null)) continue;
    const route = r.taskId
      ? `/tasks/${r.taskId}`
      : r.memoryId
        ? `/memories/${r.memoryId}`
        : `/reminders/${r.id}`;
    const body =
      r.body ??
      t(r.taskId ? 'notif.task.body' : r.memoryId ? 'notif.memory.body' : 'notif.reminder');
    for (const p of planReminder(r, now)) list.push({ ...p, title: r.title, body, route });
  }

  if (taskOn !== null) {
    const time = hm(taskOn);
    const due = await remindersRepository().dueTasks(toLocalDate(now));
    for (const [i, task] of due.entries()) {
      const at = parseLocalDate(task.dueDate);
      at.setHours(time.hour, time.minute);
      if (at <= now) continue;
      list.push({
        id: DUE_ID + i,
        at,
        title: task.title,
        body: t('notif.task.body'),
        route: `/tasks/${task.id}`,
      });
    }
  }

  await scheduleNotifications(list);
}
