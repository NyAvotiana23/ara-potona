import type { Db } from '@/infrastructure/database/db';

const LINKS = {
  memory: { table: 'memory_tags', column: 'memory_id' },
  task: { table: 'task_tags', column: 'task_id' },
} as const;

/**
 * Replaces the tags of one memory or task. Names are matched case-insensitively, so "Mer" and
 * "mer" are one tag; a new name creates the tag. Call inside the owner's transaction.
 */
export async function setTags(
  db: Db,
  owner: keyof typeof LINKS,
  ownerId: string,
  names: string[],
  now: string,
): Promise<void> {
  const { table, column } = LINKS[owner];
  await db.run(`DELETE FROM ${table} WHERE ${column} = ?`, [ownerId]);
  const seen = new Set<string>();
  for (const raw of names) {
    const name = raw.trim().slice(0, 40); // same cap as TagsField
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    await db.run('INSERT OR IGNORE INTO tags (id, name, created_at) VALUES (?, ?, ?)', [
      crypto.randomUUID(),
      name,
      now,
    ]);
    await db.run(
      `INSERT OR IGNORE INTO ${table} (${column}, tag_id)
       SELECT ?, id FROM tags WHERE name = ? COLLATE NOCASE`,
      [ownerId, name],
    );
  }
}

/** Tags no memory and no task uses any more. */
export const dropOrphanTags = (db: Db) =>
  db.run(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM memory_tags)
          AND id NOT IN (SELECT tag_id FROM task_tags)`);
