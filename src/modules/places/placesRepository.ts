import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import { AppError } from '@/shared/errors';
import type { Place } from '@/shared/types/models';

export type Importance = Place['importance'];

export interface PlaceInput {
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  coverMediaPath: string | null;
  description: string | null;
  importance: Importance;
}

export interface PlaceWithStats extends Place {
  memoryCount: number;
  /** Cover photo, or the first photo of a memory made there. */
  thumb: string | null;
  lastDate: string | null;
}

interface PlaceRow {
  id: string;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  cover_media_path: string | null;
  description: string | null;
  importance: number;
  created_at: string;
  updated_at: string;
  memory_count: number;
  photo_thumb: string | null;
  last_date: string | null;
}

const clean = (s: string | null) => (s?.trim() ? s.trim() : null);

const toPlace = (r: PlaceRow): PlaceWithStats => ({
  id: r.id,
  name: r.name,
  address: r.address,
  latitude: r.latitude,
  longitude: r.longitude,
  coverMediaPath: r.cover_media_path,
  description: r.description,
  importance: r.importance as Importance,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  memoryCount: r.memory_count,
  thumb: r.cover_media_path ?? r.photo_thumb,
  lastDate: r.last_date,
});

const SELECT = `
  SELECT p.*,
    (SELECT COUNT(*) FROM memories m WHERE m.place_id = p.id AND m.is_hidden = 0) AS memory_count,
    (SELECT MAX(m.local_date) FROM memories m WHERE m.place_id = p.id AND m.is_hidden = 0) AS last_date,
    (SELECT COALESCE(x.thumbnail_path, x.file_path) FROM media x JOIN memories m ON m.id = x.memory_id
       WHERE m.place_id = p.id AND m.is_hidden = 0 AND x.type = 'photo'
       ORDER BY m.local_date DESC, x.sort_order LIMIT 1) AS photo_thumb
  FROM places p`;

/** Validates coordinates the user typed or picked: both or neither, within range. */
export function checkCoordinates(lat: number | null, lng: number | null): boolean {
  if (lat === null && lng === null) return true;
  return lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function placesRepository(db: Db = getDb()) {
  return {
    async list(): Promise<PlaceWithStats[]> {
      const rows = await db.query<PlaceRow>(
        `${SELECT} ORDER BY p.importance DESC, p.name COLLATE NOCASE`,
      );
      return rows.map(toPlace);
    },

    async get(id: string): Promise<PlaceWithStats | null> {
      const [r] = await db.query<PlaceRow>(`${SELECT} WHERE p.id = ?`, [id]);
      return r ? toPlace(r) : null;
    },

    /** Same name, ignoring case and surrounding spaces: how duplicates are spotted. */
    async findByName(name: string): Promise<Place | null> {
      const [r] = await db.query<PlaceRow>(`${SELECT} WHERE p.name = ? COLLATE NOCASE LIMIT 1`, [
        name.trim(),
      ]);
      return r ? toPlace(r) : null;
    },

    async create(input: PlaceInput): Promise<string> {
      if (!clean(input.name)) throw new AppError('validation', 'Place name required');
      if (!checkCoordinates(input.latitude, input.longitude)) {
        throw new AppError('validation', 'Invalid coordinates');
      }
      return transaction(db, async () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        await db.run(
          `INSERT INTO places (id, name, address, latitude, longitude, cover_media_path, description,
             importance, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            input.name.trim(),
            clean(input.address),
            input.latitude,
            input.longitude,
            input.coverMediaPath,
            clean(input.description),
            input.importance,
            now,
            now,
          ],
        );
        return id;
      });
    },

    /** Returns the old cover path when it was replaced, so the caller can delete the file. */
    async update(id: string, input: PlaceInput): Promise<string | null> {
      if (!clean(input.name)) throw new AppError('validation', 'Place name required');
      if (!checkCoordinates(input.latitude, input.longitude)) {
        throw new AppError('validation', 'Invalid coordinates');
      }
      return transaction(db, async () => {
        const [old] = await db.query<{ cover_media_path: string | null }>(
          'SELECT cover_media_path FROM places WHERE id = ?',
          [id],
        );
        if (!old) throw new AppError('not_found', 'Place not found');
        await db.run(
          `UPDATE places SET name = ?, address = ?, latitude = ?, longitude = ?,
             cover_media_path = ?, description = ?, importance = ?, updated_at = ?
           WHERE id = ?`,
          [
            input.name.trim(),
            clean(input.address),
            input.latitude,
            input.longitude,
            input.coverMediaPath,
            clean(input.description),
            input.importance,
            new Date().toISOString(),
            id,
          ],
        );
        const prev = old.cover_media_path;
        return prev && prev !== input.coverMediaPath ? prev : null;
      });
    },

    /** Memories keep existing without a place (FK ON DELETE SET NULL). Returns the cover path. */
    remove(id: string): Promise<string | null> {
      return transaction(db, async () => {
        const [old] = await db.query<{ cover_media_path: string | null }>(
          'SELECT cover_media_path FROM places WHERE id = ?',
          [id],
        );
        await db.run('DELETE FROM places WHERE id = ?', [id]);
        return old?.cover_media_path ?? null;
      });
    },
  };
}
