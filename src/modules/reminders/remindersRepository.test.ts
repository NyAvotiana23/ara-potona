import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import {
  formatRepeat,
  parseRepeat,
  planReminder,
  remindersRepository,
  type ReminderInput,
} from './remindersRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  return { db, repo: remindersRepository(db) };
}

const input = (over: Partial<ReminderInput> = {}): ReminderInput => ({
  title: 'Appeler maman',
  body: null,
  memoryId: null,
  taskId: null,
  fireAt: '2026-12-10T08:30',
  repeat: { kind: 'none' },
  ...over,
});

const now = new Date(2026, 11, 8, 12, 0);

describe('reminders', () => {
  it('round-trips repeat rules', () => {
    expect(formatRepeat({ kind: 'weekly', days: [4, 2, 2] })).toBe('WEEKLY:MO,WE');
    expect(parseRepeat('WEEKLY:MO,WE')).toEqual({ kind: 'weekly', days: [2, 4] });
    expect(parseRepeat('WEEKLY:')).toEqual({ kind: 'none' });
    expect(formatRepeat({ kind: 'none' })).toBeNull();
  });

  it('stores reminders with unique notification ids and cascades with their task', async () => {
    const { db, repo } = await setup();
    const taskId = await tasksRepository(db).create({
      title: 'Randonnée',
      description: null,
      status: 'todo',
      priority: 'medium',
      startDate: null,
      dueDate: null,
      estimatedMinutes: null,
      placeId: null,
      memoryId: null,
      tags: [],
      subtasks: [],
    });
    const a = await repo.create(input());
    const b = await repo.create(input({ taskId, repeat: { kind: 'weekly', days: [2, 6] } }));
    const [ra, rb] = [(await repo.get(a))!, (await repo.get(b))!];
    expect(ra.notificationId).toBe(1000);
    expect(rb.notificationId).toBe(1001);
    expect(rb.repeat).toEqual({ kind: 'weekly', days: [2, 6] });
    expect(await repo.list({ taskId })).toHaveLength(1);

    await tasksRepository(db).move(taskId, 'done', null);
    expect((await repo.get(b))!.taskDone).toBe(true);
    expect(planReminder((await repo.get(b))!, now)).toEqual([]);

    await tasksRepository(db).remove(taskId);
    expect((await repo.list()).map((r) => r.id)).toEqual([a]);
  });

  it('plans one-shot, daily, weekly and monthly notifications', async () => {
    const { repo } = await setup();
    const plan = async (over: Partial<ReminderInput>) =>
      planReminder((await repo.get(await repo.create(input(over))))!, now);

    const [once] = await plan({});
    expect(once!.at).toEqual(new Date(2026, 11, 10, 8, 30));
    expect(await plan({ fireAt: '2026-12-01T08:30' })).toEqual([]); // already past
    const started = (over: Partial<ReminderInput>) => plan({ fireAt: '2026-11-10T08:30', ...over });
    expect((await started({ repeat: { kind: 'daily' } }))[0]!.on).toEqual({ hour: 8, minute: 30 });
    const weekly = await started({ repeat: { kind: 'weekly', days: [2, 4] } });
    expect(weekly.map((p) => p.on?.weekday)).toEqual([2, 4]);
    expect(new Set(weekly.map((p) => p.id)).size).toBe(2);
    expect((await started({ repeat: { kind: 'monthly' } }))[0]!.on).toEqual({
      day: 10,
      hour: 8,
      minute: 30,
    });

    const off = await repo.create(input({ repeat: { kind: 'daily' } }));
    await repo.setEnabled(off, false);
    expect(planReminder((await repo.get(off))!, now)).toEqual([]);
  });

  it('clamps monthly days to short months and waits for a future start date', async () => {
    const { repo } = await setup();
    const plan = async (over: Partial<ReminderInput>) =>
      planReminder((await repo.get(await repo.create(input(over))))!, now);

    const monthly = await plan({ fireAt: '2026-12-31T08:30', repeat: { kind: 'monthly' } });
    expect(monthly.slice(0, 4).map((p) => p.at)).toEqual([
      new Date(2026, 11, 31, 8, 30),
      new Date(2027, 0, 31, 8, 30),
      new Date(2027, 1, 28, 8, 30),
      new Date(2027, 2, 31, 8, 30),
    ]);
    const daily = await plan({ fireAt: '2026-12-20T08:30', repeat: { kind: 'daily' } });
    expect(daily[0]!.at).toEqual(new Date(2026, 11, 20, 8, 30));
    expect(new Set(daily.map((p) => p.id)).size).toBe(32);
    const weekly = await plan({
      fireAt: '2026-12-20T08:30',
      repeat: { kind: 'weekly', days: [2] },
    });
    expect(weekly[0]!.at).toEqual(new Date(2026, 11, 21, 8, 30)); // first Monday after the 20th
  });

  it('lists tasks starting later that have no reminder of their own', async () => {
    const { db, repo } = await setup();
    const task = (title: string, startDate: string) =>
      tasksRepository(db).create({
        title,
        description: null,
        status: 'todo',
        priority: 'medium',
        startDate,
        dueDate: null,
        estimatedMinutes: null,
        placeId: null,
        memoryId: null,
        tags: [],
        subtasks: [],
      });
    const auto = await task('auto', '2026-12-08T14:00');
    await task('earlier today', '2026-12-08T09:00');
    await task('bare date', '2026-12-09');
    await repo.create(input({ taskId: await task('manual', '2026-12-09T10:00') }));
    expect(await repo.startingTasks('2026-12-08T10:30')).toEqual([
      { id: auto, startDate: '2026-12-08T14:00' },
    ]);
  });

  it('finds memory anniversaries in the window, skipping hidden and this year', async () => {
    const { db, repo } = await setup();
    await db.run(
      `INSERT INTO categories (id, name, color, icon, created_at, updated_at)
       VALUES ('c', 'C', '#000', 'x', '', '')`,
    );
    const add = (id: string, date: string, hidden = 0, importance: number | null = null) =>
      db.run(
        `INSERT INTO memories (id, category_id, local_date, local_time, timezone, is_hidden,
           importance, created_at, updated_at) VALUES (?, 'c', ?, '10:00', 'UTC', ?, ?, '', '')`,
        [id, date, hidden, importance],
      );
    await add('old', '2023-12-09');
    await add('best', '2025-12-09', 0, 5);
    await add('hidden', '2025-12-10', 1);
    await add('thisYear', '2026-12-11');
    await add('outside', '2025-12-20');

    expect(await repo.anniversaries(now, 3)).toEqual([
      { date: '2026-12-09', memoryId: 'best', years: 1 },
    ]);
  });
});
