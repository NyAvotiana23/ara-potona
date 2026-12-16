import { transaction, type Db } from './db';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/**
 * Append-only list. Never edit a shipped migration: add a new one.
 * Dates: *_at = ISO-8601 UTC instant; local_date = 'YYYY-MM-DD'; local_time = 'HH:mm'.
 */
export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  system_key TEXT UNIQUE,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE places (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  address TEXT,
  latitude REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  cover_media_path TEXT,
  description TEXT,
  importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE memories (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT,
  description TEXT,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  local_date TEXT NOT NULL CHECK (local_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  local_time TEXT NOT NULL CHECK (local_time GLOB '[0-9][0-9]:[0-9][0-9]'),
  timezone TEXT NOT NULL,
  latitude REAL CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
  importance INTEGER CHECK (importance IS NULL OR importance BETWEEN 1 AND 5),
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_memories_date ON memories(local_date DESC, local_time DESC);
CREATE INDEX idx_memories_category ON memories(category_id);
CREATE INDEX idx_memories_place ON memories(place_id);
CREATE INDEX idx_memories_favorite ON memories(local_date) WHERE is_favorite = 1;

CREATE TABLE media (
  id TEXT PRIMARY KEY NOT NULL,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('photo', 'audio')),
  file_path TEXT NOT NULL,
  thumbnail_path TEXT,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER,
  duration_ms INTEGER,
  transcription TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_media_memory ON media(memory_id, sort_order);

CREATE TABLE tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  created_at TEXT NOT NULL
);

CREATE TABLE memory_tags (
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (memory_id, tag_id)
);
CREATE INDEX idx_memory_tags_tag ON memory_tags(tag_id);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY NOT NULL,
  parent_task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  memory_id TEXT REFERENCES memories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  due_date TEXT,
  completed_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_tasks_board ON tasks(status, sort_order) WHERE parent_task_id IS NULL;
CREATE INDEX idx_tasks_parent ON tasks(parent_task_id);
CREATE INDEX idx_tasks_due ON tasks(due_date) WHERE due_date IS NOT NULL;

CREATE TABLE task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, tag_id)
);

CREATE TABLE daily_reviews (
  id TEXT PRIMARY KEY NOT NULL,
  local_date TEXT NOT NULL UNIQUE,
  summary_json TEXT NOT NULL,
  highlight_memory_id TEXT REFERENCES memories(id) ON DELETE SET NULL,
  user_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE quotes (
  id TEXT PRIMARY KEY NOT NULL,
  text TEXT NOT NULL,
  author TEXT,
  source TEXT,
  pack TEXT NOT NULL DEFAULT 'core'
);

CREATE TABLE favorite_quotes (
  quote_id TEXT PRIMARY KEY NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

CREATE TABLE reminders (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  memory_id TEXT REFERENCES memories(id) ON DELETE CASCADE,
  task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,
  fire_at TEXT NOT NULL,
  repeat_rule TEXT,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  notification_id INTEGER NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (memory_id IS NULL OR task_id IS NULL)
);
CREATE INDEX idx_reminders_fire ON reminders(fire_at) WHERE is_enabled = 1;

CREATE TABLE settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE notification_preferences (
  kind TEXT PRIMARY KEY NOT NULL
    CHECK (kind IN ('daily_review', 'quote', 'task', 'memory', 'memory_anniversary')),
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  time TEXT
);
INSERT INTO notification_preferences (kind, is_enabled, time) VALUES
  ('daily_review', 1, '19:00'),
  ('quote', 1, '08:00'),
  ('task', 1, NULL),
  ('memory', 1, NULL),
  ('memory_anniversary', 1, '09:00');
`,
  },
  {
    version: 2,
    name: 'videos_and_task_planning',
    // SQLite cannot change a CHECK constraint: media is rebuilt to accept 'video'.
    sql: `
CREATE TABLE media_v2 (
  id TEXT PRIMARY KEY NOT NULL,
  memory_id TEXT NOT NULL REFERENCES memories(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('photo', 'audio', 'video')),
  file_path TEXT NOT NULL,
  thumbnail_path TEXT,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER,
  duration_ms INTEGER,
  transcription TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
INSERT INTO media_v2 SELECT id, memory_id, type, file_path, thumbnail_path, mime_type, size_bytes,
  duration_ms, transcription, sort_order, created_at FROM media;
DROP TABLE media;
ALTER TABLE media_v2 RENAME TO media;
CREATE INDEX idx_media_memory ON media(memory_id, sort_order);

ALTER TABLE tasks ADD COLUMN start_date TEXT;
ALTER TABLE tasks ADD COLUMN estimated_minutes INTEGER
  CHECK (estimated_minutes IS NULL OR estimated_minutes > 0);
ALTER TABLE tasks ADD COLUMN place_id TEXT REFERENCES places(id) ON DELETE SET NULL;
CREATE INDEX idx_tasks_start ON tasks(start_date) WHERE start_date IS NOT NULL;
`,
  },
  {
    version: 3,
    name: 'quote_themes',
    // JSON array of theme names, e.g. '["amour","vie"]'.
    sql: `ALTER TABLE quotes ADD COLUMN themes TEXT NOT NULL DEFAULT '[]';`,
  },
  {
    version: 4,
    name: 'media_gallery_copy',
    // origin: taken in the app, or picked from the phone's gallery (already there, never copied
    // back). Rows from before this version cannot tell: they count as taken. gallery_saved_at:
    // when this file was copied to the phone's gallery, so it is never copied twice.
    sql: `
ALTER TABLE media ADD COLUMN origin TEXT NOT NULL DEFAULT 'captured'
  CHECK (origin IN ('captured', 'imported'));
ALTER TABLE media ADD COLUMN gallery_saved_at TEXT;
`,
  },
];

/**
 * Apply pending migrations in order, each inside its own transaction:
 * a failing migration rolls back fully and leaves the DB at the previous version.
 */
export async function migrate(db: Db, list: Migration[] = migrations): Promise<number> {
  await db.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  );`);
  const [row] = await db.query<{ v: number | null }>(
    'SELECT MAX(version) AS v FROM schema_migrations',
  );
  const currentVersion = row?.v ?? 0;
  const pending = list
    .filter((m) => m.version > currentVersion)
    .sort((a, b) => a.version - b.version);

  for (const m of pending) {
    await transaction(db, async () => {
      await db.execute(m.sql);
      await db.run('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)', [
        m.version,
        m.name,
        new Date().toISOString(),
      ]);
    });
  }
  return pending.length;
}
