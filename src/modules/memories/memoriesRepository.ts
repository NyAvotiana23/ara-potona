import { getDb, transaction, type Db, type SqlValue } from '@/infrastructure/database/db';
import { AppError } from '@/shared/errors';
import type { LocalDate, LocalTime, Media, MediaType, Memory, Tag } from '@/shared/types/models';

export interface MemoryFilters {
  text?: string;
  categoryIds?: string[];
  /** Inclusive 'YYYY-MM-DD' bounds. */
  from?: LocalDate;
  to?: LocalDate;
  /** A memory must carry every selected tag. */
  tagIds?: string[];
  favoritesOnly?: boolean;
  placeId?: string;
}

export interface MemoryListItem {
  id: string;
  title: string | null;
  description: string | null;
  categoryId: string;
  localDate: LocalDate;
  localTime: LocalTime;
  isFavorite: boolean;
  importance: number | null;
  placeName: string | null;
  photoCount: number;
  coverThumb: string | null;
}

/** A photo already written to private storage, waiting to be linked to a memory. */
/** Taken in the app, or picked from the phone's gallery (already there: never copied back). */
export type MediaOrigin = 'captured' | 'imported';

export interface PhotoFile {
  id: string;
  filePath: string;
  thumbnailPath: string | null;
  mimeType: string;
  sizeBytes: number | null;
  /** Read only when the file is first linked; 'captured' when absent. */
  origin?: MediaOrigin;
}

/** A file taken in the app and not yet copied to the phone's gallery. */
export interface GalleryPending {
  id: string;
  type: MediaType;
  filePath: string;
  mimeType: string;
  localDate: string;
}

/** A video already written to private storage; its thumbnail is a poster frame. */
export interface VideoFile extends PhotoFile {
  durationMs: number | null;
}

/** A voice recording already written to private storage (PRD 4.1.7). */
export interface AudioFile {
  id: string;
  filePath: string;
  mimeType: string;
  sizeBytes: number | null;
  durationMs: number | null;
  origin?: MediaOrigin;
}

export interface MemoryInput {
  title: string | null;
  description: string | null;
  categoryId: string;
  placeId: string | null;
  localDate: LocalDate;
  localTime: LocalTime;
  timezone: string;
  isFavorite: boolean;
  importance: number | null;
  tags: string[];
  /** Final ordered photo list; photos missing from it are unlinked. */
  photos: PhotoFile[];
  /** Final ordered video list; same rule as photos. */
  videos: VideoFile[];
  /** Final ordered recording list; same rule as photos. */
  audios: AudioFile[];
}

export interface MemoryDetail extends Memory {
  media: Media[];
  tags: Tag[];
}

export interface CalendarDay {
  localDate: LocalDate;
  categoryIds: string[];
  count: number;
  hasFavorite: boolean;
}

/** A photo or a video of the gallery. */
export interface GalleryPhoto {
  mediaId: string;
  memoryId: string;
  type: 'photo' | 'video';
  filePath: string;
  thumbnailPath: string | null;
  mimeType: string;
  durationMs: number | null;
  localDate: LocalDate;
}

const like = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ');

function where(f: MemoryFilters): { sql: string; params: SqlValue[] } {
  const parts = ['m.is_hidden = 0'];
  const params: SqlValue[] = [];
  const text = f.text?.trim();
  if (text) {
    // ponytail: LIKE scan; move to FTS5 if journals grow past ~50k memories.
    parts.push(`(m.title LIKE ? ESCAPE '\\' OR m.description LIKE ? ESCAPE '\\'
      OR c.name LIKE ? ESCAPE '\\' OR p.name LIKE ? ESCAPE '\\'
      OR EXISTS (SELECT 1 FROM memory_tags mt JOIN tags t ON t.id = mt.tag_id
                 WHERE mt.memory_id = m.id AND t.name LIKE ? ESCAPE '\\'))`);
    params.push(...Array.from({ length: 5 }, () => like(text)));
  }
  if (f.categoryIds?.length) {
    parts.push(`m.category_id IN (${placeholders(f.categoryIds.length)})`);
    params.push(...f.categoryIds);
  }
  if (f.from) {
    parts.push('m.local_date >= ?');
    params.push(f.from);
  }
  if (f.to) {
    parts.push('m.local_date <= ?');
    params.push(f.to);
  }
  if (f.favoritesOnly) parts.push('m.is_favorite = 1');
  if (f.placeId) {
    parts.push('m.place_id = ?');
    params.push(f.placeId);
  }
  if (f.tagIds?.length) {
    parts.push(`(SELECT COUNT(*) FROM memory_tags mt WHERE mt.memory_id = m.id
      AND mt.tag_id IN (${placeholders(f.tagIds.length)})) = ?`);
    params.push(...f.tagIds, f.tagIds.length);
  }
  return { sql: parts.join(' AND '), params };
}

interface MemoryRow {
  id: string;
  title: string | null;
  description: string | null;
  category_id: string;
  place_id: string | null;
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
  id: string;
  memory_id: string;
  type: MediaType;
  file_path: string;
  thumbnail_path: string | null;
  mime_type: string;
  size_bytes: number | null;
  duration_ms: number | null;
  transcription: string | null;
  sort_order: number;
  created_at: string;
}

const toMedia = (r: MediaRow): Media => ({
  id: r.id,
  memoryId: r.memory_id,
  type: r.type,
  filePath: r.file_path,
  thumbnailPath: r.thumbnail_path,
  mimeType: r.mime_type,
  sizeBytes: r.size_bytes,
  durationMs: r.duration_ms,
  transcription: r.transcription,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

const clean = (s: string | null) => (s?.trim() ? s.trim() : null);

export function memoriesRepository(db: Db = getDb()) {
  async function upsertTags(memoryId: string, names: string[], now: string): Promise<void> {
    await db.run('DELETE FROM memory_tags WHERE memory_id = ?', [memoryId]);
    const seen = new Set<string>();
    const unique = names
      .map((n) => n.trim())
      .filter((n) => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()));
    for (const name of unique) {
      await db.run('INSERT OR IGNORE INTO tags (id, name, created_at) VALUES (?, ?, ?)', [
        crypto.randomUUID(),
        name,
        now,
      ]);
      await db.run(
        `INSERT OR IGNORE INTO memory_tags (memory_id, tag_id)
         SELECT ?, id FROM tags WHERE name = ? COLLATE NOCASE`,
        [memoryId, name],
      );
    }
  }

  const dropOrphanTags = () =>
    db.run(`DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM memory_tags)
            AND id NOT IN (SELECT tag_id FROM task_tags)`);

  /** Returns file paths of media that were unlinked, so the caller can delete the files. */
  async function syncMedia(
    memoryId: string,
    type: MediaType,
    files: (PhotoFile | VideoFile | AudioFile)[],
    now: string,
  ) {
    const existing = await db.query<MediaRow>(
      'SELECT * FROM media WHERE memory_id = ? AND type = ?',
      [memoryId, type],
    );
    const keep = new Set(files.map((p) => p.id));
    const removed = existing.filter((m) => !keep.has(m.id));
    for (const m of removed) await db.run('DELETE FROM media WHERE id = ?', [m.id]);
    const known = new Set(existing.map((m) => m.id));
    for (const [i, f] of files.entries()) {
      if (known.has(f.id)) {
        await db.run('UPDATE media SET sort_order = ? WHERE id = ?', [i, f.id]);
      } else {
        await db.run(
          `INSERT INTO media (id, memory_id, type, file_path, thumbnail_path, mime_type, size_bytes,
             duration_ms, sort_order, created_at, origin)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            f.id,
            memoryId,
            type,
            f.filePath,
            'thumbnailPath' in f ? f.thumbnailPath : null,
            f.mimeType,
            f.sizeBytes,
            'durationMs' in f ? f.durationMs : null,
            i,
            now,
            f.origin ?? 'captured',
          ],
        );
      }
    }
    return removed.flatMap((m) => [m.file_path, m.thumbnail_path].filter((p): p is string => !!p));
  }

  const syncAll = async (id: string, input: MemoryInput, now: string) => [
    ...(await syncMedia(id, 'photo', input.photos, now)),
    ...(await syncMedia(id, 'video', input.videos, now)),
    ...(await syncMedia(id, 'audio', input.audios, now)),
  ];

  return {
    async list(filters: MemoryFilters = {}, limit = -1): Promise<MemoryListItem[]> {
      const w = where(filters);
      // ponytail: loads every matching row (text only, thumbnails load lazily);
      // page with LIMIT/OFFSET if a journal ever reaches tens of thousands of entries.
      const rows = await db.query<{
        id: string;
        title: string | null;
        description: string | null;
        category_id: string;
        local_date: string;
        local_time: string;
        is_favorite: number;
        importance: number | null;
        place_name: string | null;
        photo_count: number;
        cover_thumb: string | null;
      }>(
        `SELECT m.id, m.title, substr(m.description, 1, 240) AS description, m.category_id,
                m.local_date, m.local_time, m.is_favorite, m.importance, p.name AS place_name,
                (SELECT COUNT(*) FROM media x WHERE x.memory_id = m.id
                   AND x.type IN ('photo', 'video')) AS photo_count,
                (SELECT COALESCE(x.thumbnail_path, x.file_path) FROM media x
                   WHERE x.memory_id = m.id AND (x.type = 'photo' OR x.thumbnail_path IS NOT NULL)
                   ORDER BY x.type = 'video', x.sort_order LIMIT 1) AS cover_thumb
         FROM memories m
         JOIN categories c ON c.id = m.category_id
         LEFT JOIN places p ON p.id = m.place_id
         WHERE ${w.sql}
         ORDER BY m.local_date DESC, m.local_time DESC, m.created_at DESC
         LIMIT ?`,
        [...w.params, limit],
      );
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        categoryId: r.category_id,
        localDate: r.local_date,
        localTime: r.local_time,
        isFavorite: r.is_favorite === 1,
        importance: r.importance,
        placeName: r.place_name,
        photoCount: r.photo_count,
        coverThumb: r.cover_thumb,
      }));
    },

    async get(id: string): Promise<MemoryDetail | null> {
      const [r] = await db.query<MemoryRow>('SELECT * FROM memories WHERE id = ?', [id]);
      if (!r) return null;
      const media = await db.query<MediaRow>(
        'SELECT * FROM media WHERE memory_id = ? ORDER BY sort_order',
        [id],
      );
      const tags = await db.query<{ id: string; name: string; created_at: string }>(
        `SELECT t.* FROM tags t JOIN memory_tags mt ON mt.tag_id = t.id
         WHERE mt.memory_id = ? ORDER BY t.name COLLATE NOCASE`,
        [id],
      );
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        categoryId: r.category_id,
        placeId: r.place_id,
        localDate: r.local_date,
        localTime: r.local_time,
        timezone: r.timezone,
        latitude: r.latitude,
        longitude: r.longitude,
        isFavorite: r.is_favorite === 1,
        importance: r.importance,
        isHidden: r.is_hidden === 1,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        media: media.map(toMedia),
        tags: tags.map((t) => ({ id: t.id, name: t.name, createdAt: t.created_at })),
      };
    },

    create(input: MemoryInput): Promise<string> {
      return transaction(db, async () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await db.run(
          `INSERT INTO memories (id, title, description, category_id, place_id, local_date, local_time,
             timezone, is_favorite, importance, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            clean(input.title),
            clean(input.description),
            input.categoryId,
            input.placeId,
            input.localDate,
            input.localTime,
            input.timezone,
            input.isFavorite ? 1 : 0,
            input.importance,
            now,
            now,
          ],
        );
        await upsertTags(id, input.tags, now);
        await syncAll(id, input, now);
        return id;
      });
    },

    /** Returns the file paths no longer referenced, to delete from storage after commit. */
    update(id: string, input: MemoryInput): Promise<string[]> {
      return transaction(db, async () => {
        const now = new Date().toISOString();
        const { changes } = await db.run(
          `UPDATE memories SET title = ?, description = ?, category_id = ?, place_id = ?,
             local_date = ?, local_time = ?, is_favorite = ?, importance = ?, updated_at = ?
           WHERE id = ?`,
          [
            clean(input.title),
            clean(input.description),
            input.categoryId,
            input.placeId,
            input.localDate,
            input.localTime,
            input.isFavorite ? 1 : 0,
            input.importance,
            now,
            id,
          ],
        );
        if (changes === 0) throw new AppError('not_found', 'Memory not found');
        await upsertTags(id, input.tags, now);
        const removed = await syncAll(id, input, now);
        await dropOrphanTags();
        return removed;
      });
    },

    setFavorite(id: string, isFavorite: boolean): Promise<void> {
      return transaction(db, async () => {
        await db.run('UPDATE memories SET is_favorite = ?, updated_at = ? WHERE id = ?', [
          isFavorite ? 1 : 0,
          new Date().toISOString(),
          id,
        ]);
      });
    },

    /** Text of a voice note, transcribed or typed; empty clears it. The audio is kept. */
    setTranscription(mediaId: string, text: string): Promise<void> {
      return transaction(db, async () => {
        await db.run("UPDATE media SET transcription = ? WHERE id = ? AND type = 'audio'", [
          clean(text),
          mediaId,
        ]);
      });
    },

    /**
     * Files taken in the app that the phone's gallery does not have yet. Picked files are already
     * there, and hidden memories stay private. `since` (ISO): only media added from then on.
     */
    galleryPending(since = ''): Promise<GalleryPending[]> {
      return db.query(
        `SELECT md.id, md.type, md.file_path AS filePath, md.mime_type AS mimeType,
                m.local_date AS localDate
         FROM media md JOIN memories m ON m.id = md.memory_id
         WHERE md.origin = 'captured' AND md.gallery_saved_at IS NULL AND m.is_hidden = 0
           AND md.created_at >= ?
         ORDER BY m.local_date, md.sort_order`,
        [since],
      );
    },

    /** Media the gallery already has: picked from it, or copied there before. */
    async galleryAlready(): Promise<number> {
      const [r] = await db.query<{ n: number }>(
        "SELECT COUNT(*) AS n FROM media WHERE origin = 'imported' OR gallery_saved_at IS NOT NULL",
      );
      return r?.n ?? 0;
    },

    markGallerySaved(mediaId: string): Promise<void> {
      return transaction(db, async () => {
        await db.run('UPDATE media SET gallery_saved_at = ? WHERE id = ?', [
          new Date().toISOString(),
          mediaId,
        ]);
      });
    },

    /** Deletes the memory (media rows cascade). Returns file paths to delete from storage. */
    remove(id: string): Promise<string[]> {
      return transaction(db, async () => {
        const media = await db.query<MediaRow>('SELECT * FROM media WHERE memory_id = ?', [id]);
        await db.run('DELETE FROM memories WHERE id = ?', [id]);
        await dropOrphanTags();
        return media.flatMap((m) =>
          [m.file_path, m.thumbnail_path].filter((p): p is string => !!p),
        );
      });
    },

    async count(): Promise<number> {
      const [r] = await db.query<{ n: number }>(
        'SELECT COUNT(*) AS n FROM memories WHERE is_hidden = 0',
      );
      return r?.n ?? 0;
    },

    /** One row per day with memories, for the calendar (PRD 4.7). Uses the stored local date. */
    async days(filters: MemoryFilters = {}): Promise<CalendarDay[]> {
      const w = where(filters);
      const rows = await db.query<{ local_date: string; cats: string; n: number; fav: number }>(
        `SELECT m.local_date, group_concat(DISTINCT m.category_id) AS cats, COUNT(*) AS n,
                MAX(m.is_favorite) AS fav
         FROM memories m
         JOIN categories c ON c.id = m.category_id
         LEFT JOIN places p ON p.id = m.place_id
         WHERE ${w.sql}
         GROUP BY m.local_date`,
        w.params,
      );
      return rows.map((r) => ({
        localDate: r.local_date,
        categoryIds: r.cats.split(','),
        count: r.n,
        hasFavorite: r.fav === 1,
      }));
    },

    async listTags(): Promise<(Tag & { useCount: number })[]> {
      const rows = await db.query<{ id: string; name: string; created_at: string; n: number }>(
        `SELECT t.*, COUNT(mt.memory_id) AS n FROM tags t
         JOIN memory_tags mt ON mt.tag_id = t.id
         GROUP BY t.id ORDER BY n DESC, t.name COLLATE NOCASE`,
      );
      return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, useCount: r.n }));
    },

    async listPhotos(filters: MemoryFilters = {}): Promise<GalleryPhoto[]> {
      const w = where(filters);
      const rows = await db.query<{
        id: string;
        memory_id: string;
        type: 'photo' | 'video';
        file_path: string;
        thumbnail_path: string | null;
        mime_type: string;
        duration_ms: number | null;
        local_date: string;
      }>(
        `SELECT x.id, x.memory_id, x.type, x.file_path, x.thumbnail_path, x.mime_type,
                x.duration_ms, m.local_date
         FROM media x
         JOIN memories m ON m.id = x.memory_id
         JOIN categories c ON c.id = m.category_id
         LEFT JOIN places p ON p.id = m.place_id
         WHERE x.type IN ('photo', 'video') AND ${w.sql}
         ORDER BY m.local_date DESC, m.local_time DESC, x.type = 'video', x.sort_order`,
        w.params,
      );
      return rows.map((r) => ({
        mediaId: r.id,
        memoryId: r.memory_id,
        type: r.type,
        filePath: r.file_path,
        thumbnailPath: r.thumbnail_path,
        mimeType: r.mime_type,
        durationMs: r.duration_ms,
        localDate: r.local_date,
      }));
    },
  };
}
