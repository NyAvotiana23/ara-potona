import { describe, expect, it } from 'vitest';
import { migrate } from '@/infrastructure/database/migrations';
import { openSqlJsDb } from '@/infrastructure/database/sqljsDb';
import { tasksRepository, type TaskInput } from './tasksRepository';

async function setup() {
  const db = await openSqlJsDb();
  await migrate(db);
  return { db, repo: tasksRepository(db) };
}

const input = (title: string, over: Partial<TaskInput> = {}): TaskInput => ({
  title,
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
  ...over,
});

const column = async (repo: ReturnType<typeof tasksRepository>, status: string) =>
  (await repo.board({}, '2026-12-08')).filter((c) => c.status === status).map((c) => c.title);

describe('tasks', () => {
  it('adds new tasks on top and moves cards between columns, persisted', async () => {
    const { repo } = await setup();
    const a = await repo.create(input('A'));
    await repo.create(input('B'));
    const c = await repo.create(input('C'));
    expect(await column(repo, 'todo')).toEqual(['C', 'B', 'A']);

    await repo.move(a, 'in_progress', null);
    await repo.move(c, 'in_progress', a);
    expect(await column(repo, 'todo')).toEqual(['B']);
    expect(await column(repo, 'in_progress')).toEqual(['C', 'A']);

    await repo.move(a, 'done', null);
    expect((await repo.get(a))?.completedAt).not.toBeNull();
    await repo.move(a, 'todo', null);
    expect((await repo.get(a))?.completedAt).toBeNull();
    expect(await column(repo, 'todo')).toEqual(['B', 'A']);
  });

  it('keeps sub-tasks and tags in sync and counts progress', async () => {
    const { db, repo } = await setup();
    const id = await repo.create(
      input('Randonnée', {
        tags: ['Sport', 'sport', 'Plein air'],
        subtasks: [
          { title: 'Sac', done: true },
          { title: 'Eau', done: false },
          { title: '  ', done: false },
        ],
      }),
    );
    const t = (await repo.get(id))!;
    expect(t.tags).toEqual(['Plein air', 'Sport']);
    expect(t.subtasks.map((s) => s.title)).toEqual(['Sac', 'Eau']);
    const [card] = await repo.board({}, '2026-12-08');
    expect(card).toMatchObject({ subtasks: 2, subtasksDone: 1 });
    // Sub-tasks never show as cards.
    expect(await repo.board({}, '2026-12-08')).toHaveLength(1);

    await repo.update(id, {
      ...input('Randonnée'),
      subtasks: [{ ...t.subtasks[1]!, done: true }],
      tags: ['Sport'],
    });
    expect((await repo.get(id))!.subtasks).toEqual([{ ...t.subtasks[1]!, done: true }]);
    expect(await repo.tags()).toEqual(['Sport']);

    await repo.remove(id);
    expect(await db.query('SELECT * FROM tasks')).toEqual([]);
    expect(await db.query('SELECT * FROM tags')).toEqual([]);
  });

  it('filters by text, late, priority and tag', async () => {
    const { repo } = await setup();
    await repo.create(input('Payer facture', { dueDate: '2026-12-01', priority: 'high' }));
    await repo.create(input('Lire', { dueDate: '2026-12-20', tags: ['Loisir'] }));
    const done = await repo.create(input('Vieux', { dueDate: '2026-11-01' }));
    await repo.move(done, 'done', null);
    const titles = async (f: Parameters<typeof repo.board>[0]) =>
      (await repo.board(f, '2026-12-08')).map((c) => c.title);
    expect(await titles({ lateOnly: true })).toEqual(['Payer facture']);
    expect(await titles({ priority: 'high' })).toEqual(['Payer facture']);
    expect(await titles({ tag: 'loisir' })).toEqual(['Lire']);
    expect(await titles({ text: 'fact' })).toEqual(['Payer facture']);
    expect(await titles({ text: '100%' })).toEqual([]);
  });

  it('puts tasks on every calendar day from start to due date, and refuses a reversed range', async () => {
    const { repo } = await setup();
    await repo.create(input('Voyage', { startDate: '2026-12-10', dueDate: '2026-12-14' }));
    await repo.create(input('Rendre livre', { dueDate: '2026-12-12' }));
    await repo.create(input('Sans date'));
    const on = async (day: string) => (await repo.between(day, day)).map((c) => c.title);
    expect(await on('2026-12-09')).toEqual([]);
    expect(await on('2026-12-12')).toEqual(['Rendre livre', 'Voyage']); // nearest deadline first
    expect(await on('2026-12-14')).toEqual(['Voyage']);
    expect((await repo.between('2026-12-01', '2026-12-31')).length).toBe(2);
    await expect(
      repo.create(input('Faux', { startDate: '2026-12-10', dueDate: '2026-12-01' })),
    ).rejects.toThrow();
  });

  it('mixes timed tasks with bare-date tasks saved before v0.3', async () => {
    const { repo } = await setup();
    await repo.create(
      input('Réunion', { startDate: '2026-12-08T09:00', dueDate: '2026-12-08T10:00' }),
    );
    await repo.create(input('Ancienne', { dueDate: '2026-12-08' }));
    await repo.create(
      input('Nuit', { startDate: '2026-12-08T23:30', dueDate: '2026-12-09T00:30' }),
    );
    const on = async (day: string) => (await repo.between(day, day)).map((c) => c.title).sort();
    expect(await on('2026-12-08')).toEqual(['Ancienne', 'Nuit', 'Réunion']);
    expect(await on('2026-12-09')).toEqual(['Nuit']);
    // At 11:00 the meeting is late; a bare date stays on time until the day is over.
    const late = async (now: string) =>
      (await repo.board({ lateOnly: true }, now)).map((c) => c.title).sort();
    expect(await late('2026-12-08T11:00')).toEqual(['Réunion']);
    expect(await late('2026-12-09T08:00')).toEqual(['Ancienne', 'Nuit', 'Réunion']);
    await expect(repo.create(input('Faux', { startDate: '8 déc' }))).rejects.toThrow();
  });
});
