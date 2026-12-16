import { getDb, transaction, type Db, type SqlValue } from '@/infrastructure/database/db';
import { AppError } from '@/shared/errors';
import type {
  LocalDate,
  LocalDateTime,
  Task,
  TaskPriority,
  TaskStatus,
} from '@/shared/types/models';

export const STATUSES: TaskStatus[] = ['todo', 'in_progress', 'done'];
export const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high'];

export interface TaskSummary {
  id: string;
  title: string;
  dueDate: LocalDateTime | null;
}

export interface TaskFilters {
  text?: string;
  /** Open tasks whose due moment is past (see isOverdue). */
  lateOnly?: boolean;
  priority?: TaskPriority;
  tag?: string;
}

/** One Kanban card (PRD 4.5). */
export interface TaskCard {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: LocalDateTime | null;
  dueDate: LocalDateTime | null;
  estimatedMinutes: number | null;
  memoryId: string | null;
  subtasks: number;
  subtasksDone: number;
  tags: string[];
}

export interface SubtaskInput {
  /** Absent for a new sub-task. */
  id?: string;
  title: string;
  done: boolean;
}

export interface TaskInput {
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: LocalDateTime | null;
  /** Deadline (échéance); not before startDate. */
  dueDate: LocalDateTime | null;
  estimatedMinutes: number | null;
  placeId: string | null;
  memoryId: string | null;
  tags: string[];
  /** Final ordered list; sub-tasks missing from it are deleted. */
  subtasks: SubtaskInput[];
}

export interface TaskDetail extends Task {
  tags: string[];
  subtasks: { id: string; title: string; done: boolean }[];
}

interface TaskRow {
  id: string;
  parent_task_id: string | null;
  memory_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  start_date: string | null;
  due_date: string | null;
  estimated_minutes: number | null;
  place_id: string | null;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const toCard = (
  r: TaskRow & { n_sub: number; n_done: number; tag_names: string | null },
): TaskCard => ({
  id: r.id,
  title: r.title,
  status: r.status,
  priority: r.priority,
  startDate: r.start_date,
  dueDate: r.due_date,
  estimatedMinutes: r.estimated_minutes,
  memoryId: r.memory_id,
  subtasks: r.n_sub,
  subtasksDone: r.n_done,
  tags: r.tag_names ? r.tag_names.split('\u001f').sort() : [],
});

const CARD_COLUMNS = `t.*,
  (SELECT COUNT(*) FROM tasks s WHERE s.parent_task_id = t.id) AS n_sub,
  (SELECT COUNT(*) FROM tasks s WHERE s.parent_task_id = t.id AND s.status = 'done') AS n_done,
  (SELECT group_concat(g.name, char(31)) FROM task_tags tt JOIN tags g ON g.id = tt.tag_id
   WHERE tt.task_id = t.id) AS tag_names`;

const MOMENT = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;

/** Start and due as given; a reversed range or a malformed moment is refused. */
function dates(input: Pick<TaskInput, 'startDate' | 'dueDate'>) {
  const { startDate, dueDate } = input;
  if ([startDate, dueDate].some((d) => d !== null && !MOMENT.test(d))) {
    throw new AppError('validation', 'Malformed task date');
  }
  if (startDate && dueDate && dueDate < startDate) {
    throw new AppError('validation', 'Due date before start date');
  }
  return [startDate, dueDate];
}

const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const clean = (s: string | null) => s?.trim() || null;

export function tasksRepository(db: Db = getDb()) {
  async function setTags(taskId: string, names: string[], now: string) {
    await db.run('DELETE FROM task_tags WHERE task_id = ?', [taskId]);
    const seen = new Set<string>();
    for (const raw of names) {
      const name = raw.trim().slice(0, 40);
      if (!name || seen.has(name.toLowerCase())) continue;
      seen.add(name.toLowerCase());
      await db.run('INSERT OR IGNORE INTO tags (id, name, created_at) VALUES (?, ?, ?)', [
        crypto.randomUUID(),
        name,
        now,
      ]);
      await db.run(
        `INSERT OR IGNORE INTO task_tags (task_id, tag_id)
         SELECT ?, id FROM tags WHERE name = ? COLLATE NOCASE`,
        [taskId, name],
      );
    }
  }

  const dropOrphanTags = () =>
    db.run(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM memory_tags)
            AND id NOT IN (SELECT tag_id FROM task_tags)`);

  async function syncSubtasks(parentId: string, list: SubtaskInput[], now: string) {
    const existing = await db.query<{ id: string; status: TaskStatus }>(
      'SELECT id, status FROM tasks WHERE parent_task_id = ?',
      [parentId],
    );
    const byId = new Map(existing.map((s) => [s.id, s]));
    const keep = new Set(list.map((s) => s.id).filter(Boolean));
    for (const s of existing) {
      if (!keep.has(s.id)) await db.run('DELETE FROM tasks WHERE id = ?', [s.id]);
    }
    for (const [i, s] of list.entries()) {
      const title = s.title.trim();
      if (!title) continue;
      const status: TaskStatus = s.done ? 'done' : 'todo';
      const old = s.id ? byId.get(s.id) : undefined;
      if (old) {
        await db.run(
          `UPDATE tasks SET title = ?, status = ?, sort_order = ?, updated_at = ?,
             completed_at = CASE WHEN ? = 'done' THEN COALESCE(completed_at, ?) ELSE NULL END
           WHERE id = ?`,
          [title, status, i, now, status, now, old.id],
        );
      } else {
        await db.run(
          `INSERT INTO tasks (id, parent_task_id, title, status, priority, completed_at,
             sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 'medium', ?, ?, ?, ?)`,
          [crypto.randomUUID(), parentId, title, status, s.done ? now : null, i, now, now],
        );
      }
    }
  }

  /** Puts `id` in `status`, before `beforeId` (or last), and renumbers that column. */
  async function place(id: string, status: TaskStatus, beforeId: string | null, now: string) {
    const column = await db.query<{ id: string }>(
      `SELECT id FROM tasks WHERE parent_task_id IS NULL AND status = ? AND id <> ?
       ORDER BY sort_order, created_at`,
      [status, id],
    );
    const ids = column.map((r) => r.id);
    const at = beforeId ? ids.indexOf(beforeId) : -1;
    ids.splice(at < 0 ? ids.length : at, 0, id);
    // Entering "done" stamps completed_at; leaving it clears the stamp.
    await db.run(
      `UPDATE tasks SET status = ?, updated_at = ?,
         completed_at = CASE WHEN ? = 'done' THEN COALESCE(completed_at, ?) ELSE NULL END
       WHERE id = ?`,
      [status, now, status, now, id],
    );
    for (const [i, rowId] of ids.entries()) {
      await db.run('UPDATE tasks SET sort_order = ? WHERE id = ?', [i, rowId]);
    }
  }

  return {
    /** Open top-level tasks that matter today: high priority, or due by the end of `today`. */
    async important(today: LocalDate, limit = 3): Promise<TaskSummary[]> {
      const rows = await db.query<{ id: string; title: string; due_date: string | null }>(
        `SELECT id, title, due_date FROM tasks
         WHERE status != 'done' AND parent_task_id IS NULL
           AND (priority = 'high' OR (due_date IS NOT NULL AND substr(due_date, 1, 10) <= ?))
         ORDER BY due_date IS NULL, due_date, sort_order LIMIT ?`,
        [today, limit],
      );
      return rows.map((r) => ({ id: r.id, title: r.title, dueDate: r.due_date }));
    },

    /** Top-level tasks for the board, in column order. `now` is a LocalDateTime. */
    async board(filters: TaskFilters, now: LocalDateTime): Promise<TaskCard[]> {
      const parts = ['t.parent_task_id IS NULL'];
      const params: SqlValue[] = [];
      const text = filters.text?.trim();
      if (text) {
        parts.push(`(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\'
          OR EXISTS (SELECT 1 FROM tasks s WHERE s.parent_task_id = t.id AND s.title LIKE ? ESCAPE '\\')
          OR EXISTS (SELECT 1 FROM task_tags tt JOIN tags g ON g.id = tt.tag_id
                     WHERE tt.task_id = t.id AND g.name LIKE ? ESCAPE '\\'))`);
        params.push(like(text), like(text), like(text), like(text));
      }
      if (filters.lateOnly) {
        // Same rule as isOverdue: a bare date is late only from the next day.
        parts.push(`t.status <> 'done' AND t.due_date IS NOT NULL AND CASE
          WHEN length(t.due_date) > 10 THEN t.due_date < ? ELSE t.due_date < substr(?, 1, 10) END`);
        params.push(now, now);
      }
      if (filters.priority) {
        parts.push('t.priority = ?');
        params.push(filters.priority);
      }
      if (filters.tag) {
        parts.push(`EXISTS (SELECT 1 FROM task_tags tt JOIN tags g ON g.id = tt.tag_id
                    WHERE tt.task_id = t.id AND g.name = ? COLLATE NOCASE)`);
        params.push(filters.tag);
      }
      const rows = await db.query<
        TaskRow & { n_sub: number; n_done: number; tag_names: string | null }
      >(
        `SELECT ${CARD_COLUMNS} FROM tasks t WHERE ${parts.join(' AND ')}
         ORDER BY t.sort_order, t.created_at`,
        params,
      );
      return rows.map(toCard);
    },

    /**
     * Top-level tasks planned between `from` and `to` (inclusive), for the calendar. A task spans
     * its start to its due date; with only one of them it sits on that day.
     */
    async between(from: LocalDate, to: LocalDate): Promise<TaskCard[]> {
      const rows = await db.query<
        TaskRow & { n_sub: number; n_done: number; tag_names: string | null }
      >(
        `SELECT ${CARD_COLUMNS} FROM tasks t
         WHERE t.parent_task_id IS NULL
           AND substr(COALESCE(t.start_date, t.due_date), 1, 10) <= ?
           AND substr(COALESCE(t.due_date, t.start_date), 1, 10) >= ?
         ORDER BY t.status = 'done', COALESCE(t.due_date, t.start_date), t.sort_order`,
        [to, from],
      );
      return rows.map(toCard);
    },

    async get(id: string): Promise<TaskDetail | null> {
      const [r] = await db.query<TaskRow>('SELECT * FROM tasks WHERE id = ?', [id]);
      if (!r) return null;
      const subs = await db.query<{ id: string; title: string; status: TaskStatus }>(
        'SELECT id, title, status FROM tasks WHERE parent_task_id = ? ORDER BY sort_order',
        [id],
      );
      const tags = await db.query<{ name: string }>(
        `SELECT g.name FROM task_tags tt JOIN tags g ON g.id = tt.tag_id
         WHERE tt.task_id = ? ORDER BY g.name`,
        [id],
      );
      return {
        id: r.id,
        parentTaskId: r.parent_task_id,
        memoryId: r.memory_id,
        title: r.title,
        description: r.description,
        status: r.status,
        priority: r.priority,
        startDate: r.start_date,
        dueDate: r.due_date,
        estimatedMinutes: r.estimated_minutes,
        placeId: r.place_id,
        completedAt: r.completed_at,
        sortOrder: r.sort_order,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        tags: tags.map((x) => x.name),
        subtasks: subs.map((s) => ({ id: s.id, title: s.title, done: s.status === 'done' })),
      };
    },

    /** Tasks linked to a memory (PRD 4.5.4), shown on the memory. */
    forMemory(memoryId: string): Promise<{ id: string; title: string; status: TaskStatus }[]> {
      return db.query(
        `SELECT id, title, status FROM tasks WHERE memory_id = ? AND parent_task_id IS NULL
         ORDER BY status = 'done', created_at`,
        [memoryId],
      );
    },

    /** Tag names used by tasks, for suggestions and the filter row. */
    async tags(): Promise<string[]> {
      const rows = await db.query<{ name: string }>(
        `SELECT DISTINCT g.name FROM tags g JOIN task_tags tt ON tt.tag_id = g.id ORDER BY g.name`,
      );
      return rows.map((r) => r.name);
    },

    /** New tasks go to the top of their column. */
    create(input: TaskInput): Promise<string> {
      return transaction(db, async () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await db.run(
          `INSERT INTO tasks (id, memory_id, title, description, status, priority, start_date,
             due_date, estimated_minutes, place_id, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
          [
            id,
            input.memoryId,
            input.title.trim(),
            clean(input.description),
            input.status,
            input.priority,
            ...dates(input),
            input.estimatedMinutes,
            input.placeId,
            now,
            now,
          ],
        );
        const [first] = await db.query<{ id: string }>(
          `SELECT id FROM tasks WHERE parent_task_id IS NULL AND status = ? AND id <> ?
           ORDER BY sort_order, created_at LIMIT 1`,
          [input.status, id],
        );
        await place(id, input.status, first?.id ?? null, now);
        await setTags(id, input.tags, now);
        await syncSubtasks(id, input.subtasks, now);
        return id;
      });
    },

    update(id: string, input: TaskInput): Promise<void> {
      return transaction(db, async () => {
        const now = new Date().toISOString();
        const [old] = await db.query<{ status: TaskStatus }>(
          'SELECT status FROM tasks WHERE id = ?',
          [id],
        );
        await db.run(
          `UPDATE tasks SET memory_id = ?, title = ?, description = ?, priority = ?, start_date = ?,
             due_date = ?, estimated_minutes = ?, place_id = ?, updated_at = ? WHERE id = ?`,
          [
            input.memoryId,
            input.title.trim(),
            clean(input.description),
            input.priority,
            ...dates(input),
            input.estimatedMinutes,
            input.placeId,
            now,
            id,
          ],
        );
        if (old && old.status !== input.status) await place(id, input.status, null, now);
        await setTags(id, input.tags, now);
        await syncSubtasks(id, input.subtasks, now);
        await dropOrphanTags();
      });
    },

    /** Drag and drop (PRD 4.5.1): saved at once. */
    move(id: string, status: TaskStatus, beforeId: string | null): Promise<void> {
      return transaction(db, () => place(id, status, beforeId, new Date().toISOString()));
    },

    /** Links (or unlinks) a memory, e.g. after "turn into a memory" (PRD 4.5.4). */
    linkMemory(id: string, memoryId: string | null): Promise<void> {
      return transaction(db, async () => {
        await db.run('UPDATE tasks SET memory_id = ?, updated_at = ? WHERE id = ?', [
          memoryId,
          new Date().toISOString(),
          id,
        ]);
      });
    },

    remove(id: string): Promise<void> {
      return transaction(db, async () => {
        await db.run('DELETE FROM tasks WHERE id = ?', [id]); // sub-tasks and tag links cascade
        await dropOrphanTags();
      });
    },
  };
}
