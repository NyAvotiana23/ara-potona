/**
 * "Exporter mes données": every memory, place, task and review as readable JSON, plus the media
 * files, in one zip. One folder per memory date:
 *
 *   ara-potona-YYYY-MM-DD/
 *     souvenirs/2026-12-09/souvenirs.json   memories of that day (metadata)
 *     souvenirs/2026-12-09/photos/…  videos/…  sons/…
 *     categories.json  lieux.json  lieux/couvertures/…  taches.json  retrospectives.json
 *     donnees.json  sommes.json      what the import reads back (see backup.ts)
 *
 * Only file paths cross to native: DeviceSavePlugin streams the bytes into the zip.
 * With a period, only the memories and reviews of those days go out (no tasks, reminders or quotes,
 * whose links would point outside it); categories, places and tags always do.
 */
import { getDb, type Db } from '@/infrastructure/database/db';
import type { ZipEntry } from '@/infrastructure/native';
import { toLocalDate } from '@/shared/dates';
import type { MediaType } from '@/shared/types/models';
import { LIBRARY_PACKS } from '@/modules/quotes/quotesRepository';
import { BACKUP_FORMAT, BACKUP_TABLES, DATA_FILE, schemaVersion, type Backup } from './backup';

const FOLDER: Record<MediaType, string> = { photo: 'photos', video: 'videos', audio: 'sons' };

const json = (value: unknown) => JSON.stringify(value, null, 2);
const ext = (path: string) => path.split('.').pop() ?? 'bin';
const bool = (n: number) => n === 1;

interface MemoryRow {
  id: string;
  title: string | null;
  description: string | null;
  category: string;
  place_id: string | null;
  place: string | null;
  local_date: string;
  local_time: string;
  timezone: string;
  latitude: number | null;
  longitude: number | null;
  is_favorite: number;
  importance: number | null;
  is_hidden: number;
  created_at: string;
  updated_at: string;
}

interface MediaRow {
  memory_id: string;
  thumbnail_path: string | null;
  type: MediaType;
  file_path: string;
  mime_type: string;
  duration_ms: number | null;
  transcription: string | null;
}

export async function buildExport(
  profile: { name: string | null; appVersion: string },
  db: Db = getDb(),
  now = new Date(),
  period?: { from: string; to: string },
): Promise<{ name: string; entries: ZipEntry[] }> {
  const root = `ara-potona-${period ? `${period.from}-au-${period.to}` : toLocalDate(now)}`;
  const entries: ZipEntry[] = [];
  const text = (name: string, value: unknown) =>
    entries.push({ name: `${root}/${name}`, text: json(value) });
  /** Private path → zip entry, for the import. */
  const files: Record<string, string> = {};
  const addFile = (entry: string, path: string) => {
    entries.push({ name: `${root}/${entry}`, path });
    files[path] = entry;
  };
  const inPeriod = period ? 'BETWEEN ? AND ?' : 'IS NOT NULL';
  const range = period ? [period.from, period.to] : [];

  const memories = await db.query<MemoryRow>(
    `SELECT m.*, c.name AS category, p.name AS place FROM memories m
     JOIN categories c ON c.id = m.category_id LEFT JOIN places p ON p.id = m.place_id
     WHERE m.local_date ${inPeriod} ORDER BY m.local_date, m.local_time, m.created_at`,
    range,
  );
  const media = await db.query<MediaRow>(
    `SELECT memory_id, type, file_path, thumbnail_path, mime_type, duration_ms, transcription
     FROM media WHERE memory_id IN (SELECT id FROM memories WHERE local_date ${inPeriod})
     ORDER BY sort_order`,
    range,
  );
  const tags = await db.query<{ memory_id: string; name: string }>(
    'SELECT mt.memory_id, t.name FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id ORDER BY t.name',
  );
  const tasks = await db.query<{
    id: string;
    parent_task_id: string | null;
    memory_id: string | null;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    start_date: string | null;
    due_date: string | null;
    estimated_minutes: number | null;
    place: string | null;
    completed_at: string | null;
    created_at: string;
  }>(
    `SELECT t.*, p.name AS place FROM tasks t LEFT JOIN places p ON p.id = t.place_id
     ORDER BY t.parent_task_id IS NOT NULL, t.sort_order`,
  );

  const byMemory = <T extends { memory_id: string | null }>(rows: T[]) => {
    const map = new Map<string, T[]>();
    for (const r of rows)
      if (r.memory_id) map.set(r.memory_id, [...(map.get(r.memory_id) ?? []), r]);
    return map;
  };
  const mediaOf = byMemory(media);
  const tagsOf = byMemory(tags);
  const tasksOf = byMemory(tasks);

  const days = new Map<string, unknown[]>();
  for (const m of memories) {
    const dir = `souvenirs/${m.local_date}`;
    const files: Record<
      MediaType,
      { file: string; durationMs?: number; transcription?: string }[]
    > = { photo: [], video: [], audio: [] };
    for (const x of mediaOf.get(m.id) ?? []) {
      const list = files[x.type];
      const file = `${FOLDER[x.type]}/${m.local_time.replace(':', 'h')}-${m.id.slice(0, 8)}-${list.length + 1}.${ext(x.file_path)}`;
      addFile(`${dir}/${file}`, x.file_path);
      if (x.thumbnail_path) addFile(`donnees/${x.thumbnail_path}`, x.thumbnail_path);
      list.push({
        file,
        ...(x.duration_ms !== null && { durationMs: x.duration_ms }),
        ...(x.transcription && { transcription: x.transcription }),
      });
    }
    const day = days.get(m.local_date) ?? [];
    day.push({
      id: m.id,
      title: m.title,
      description: m.description,
      category: m.category,
      date: m.local_date,
      time: m.local_time,
      timezone: m.timezone,
      place: m.place,
      latitude: m.latitude,
      longitude: m.longitude,
      favorite: bool(m.is_favorite),
      importance: m.importance,
      hidden: bool(m.is_hidden),
      tags: (tagsOf.get(m.id) ?? []).map((x) => x.name),
      photos: files.photo,
      videos: files.video,
      sounds: files.audio,
      tasks: (tasksOf.get(m.id) ?? []).map((x) => x.title),
      createdAt: m.created_at,
      updatedAt: m.updated_at,
    });
    days.set(m.local_date, day);
  }
  for (const [date, list] of days) text(`souvenirs/${date}/souvenirs.json`, list);

  const places = await db.query<{
    id: string;
    name: string;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    cover_media_path: string | null;
    description: string | null;
    importance: number;
  }>('SELECT * FROM places ORDER BY name COLLATE NOCASE');
  text(
    'lieux.json',
    places.map((p) => {
      const cover = p.cover_media_path
        ? `lieux/couvertures/${p.id.slice(0, 8)}.${ext(p.cover_media_path)}`
        : null;
      if (cover) addFile(cover, p.cover_media_path!);
      return {
        name: p.name,
        address: p.address,
        latitude: p.latitude,
        longitude: p.longitude,
        importance: p.importance,
        description: p.description,
        cover,
      };
    }),
  );

  text(
    'categories.json',
    await db.query('SELECT name, color, icon FROM categories ORDER BY sort_order'),
  );

  const top = tasks.filter((x) => !x.parent_task_id);
  text(
    'taches.json',
    top.map((x) => ({
      title: x.title,
      description: x.description,
      status: x.status,
      priority: x.priority,
      startDate: x.start_date,
      dueDate: x.due_date,
      estimatedMinutes: x.estimated_minutes,
      place: x.place,
      memoryId: x.memory_id,
      completedAt: x.completed_at,
      createdAt: x.created_at,
      subtasks: tasks
        .filter((s) => s.parent_task_id === x.id)
        .map((s) => ({ title: s.title, done: s.status === 'done' })),
    })),
  );

  const reviews = await db.query<{
    local_date: string;
    summary_json: string;
    user_note: string | null;
  }>(
    `SELECT local_date, summary_json, user_note FROM daily_reviews
     WHERE local_date ${inPeriod} ORDER BY local_date`,
    range,
  );
  text(
    'retrospectives.json',
    reviews.map((r) => ({
      date: r.local_date,
      note: r.user_note,
      summary: JSON.parse(r.summary_json) as unknown,
    })),
  );

  text('profil.json', {
    name: profile.name,
    exportedAt: now.toISOString(),
    appVersion: profile.appVersion,
    memories: memories.length,
    ...(period && { period }),
  });

  const memoryIds = `SELECT id FROM memories WHERE local_date ${inPeriod}`;
  const dump: Record<(typeof BACKUP_TABLES)[number], [string, string[]]> = {
    categories: ['SELECT * FROM categories', []],
    places: ['SELECT * FROM places', []],
    tags: ['SELECT * FROM tags', []],
    memories: [`SELECT * FROM memories WHERE local_date ${inPeriod}`, range],
    media: [`SELECT * FROM media WHERE memory_id IN (${memoryIds})`, range],
    memory_tags: [`SELECT * FROM memory_tags WHERE memory_id IN (${memoryIds})`, range],
    tasks: ['SELECT * FROM tasks ORDER BY parent_task_id IS NOT NULL', []],
    task_tags: ['SELECT * FROM task_tags', []],
    daily_reviews: [`SELECT * FROM daily_reviews WHERE local_date ${inPeriod}`, range],
    // The bundled quotes come with the app; only packs the user imported travel.
    quotes: [
      `SELECT * FROM quotes WHERE pack NOT IN (${LIBRARY_PACKS.map(() => '?').join(', ')})`,
      LIBRARY_PACKS,
    ],
    favorite_quotes: ['SELECT * FROM favorite_quotes', []],
    reminders: ['SELECT * FROM reminders', []],
  };
  const partial = new Set(['tasks', 'task_tags', 'quotes', 'favorite_quotes', 'reminders']);
  const tables: Backup['tables'] = {};
  for (const table of BACKUP_TABLES) {
    const [sql, params] = dump[table];
    tables[table] = period && partial.has(table) ? [] : await db.query(sql, params);
  }
  const backup: Backup = {
    format: BACKUP_FORMAT,
    schemaVersion: await schemaVersion(db),
    exportedAt: now.toISOString(),
    tables,
    files,
  };
  entries.push({ name: `${root}/${DATA_FILE}`, text: JSON.stringify(backup) });

  return { name: `${root}.zip`, entries };
}
