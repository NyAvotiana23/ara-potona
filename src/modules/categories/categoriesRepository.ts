import { getDb, transaction, type Db } from '@/infrastructure/database/db';
import { AppError } from '@/shared/errors';
import { t, textIn, type Locale } from '@/shared/i18n';
import type { Category } from '@/shared/types/models';

/** Category colours: the PRD palette plus a few deeper tones for custom categories. */
export const CATEGORY_COLORS = [
  '#F5A524', // Soleil
  '#F2704E', // Corail
  '#E6508A', // Rose
  '#3FA06B', // Nature
  '#3A8FD0', // Ciel
  '#8B78D6', // Lavande
  '#6B7A8F', // Ardoise
  '#B5763A', // Cannelle
  '#2E9C9C', // Lagon
  '#C2558F', // Prune
] as const;

/** Ionicons names (outline variants) offered for categories. */
export const CATEGORY_ICONS = [
  'sunny',
  'heart',
  'sparkles',
  'leaf',
  'trophy',
  'rainy',
  'thunderstorm',
  'cloud',
  'bulb',
  'ellipse',
  'happy',
  'flower',
  'musical-notes',
  'airplane',
  'restaurant',
  'book',
  'people',
  'home',
  'paw',
  'football',
  'camera',
  'gift',
  'school',
  'briefcase',
] as const;

export const SYSTEM_CATEGORIES = [
  { key: 'joyeux', color: '#F5A524', icon: 'sunny' },
  { key: 'reconnaissant', color: '#3FA06B', icon: 'leaf' },
  { key: 'inspirant', color: '#3A8FD0', icon: 'sparkles' },
  { key: 'amour', color: '#E6508A', icon: 'heart' },
  { key: 'fierte', color: '#F2704E', icon: 'trophy' },
  { key: 'triste', color: '#6B7A8F', icon: 'rainy' },
  { key: 'difficile', color: '#B5763A', icon: 'thunderstorm' },
  { key: 'reflexion', color: '#8B78D6', icon: 'cloud' },
  { key: 'idee', color: '#2E9C9C', icon: 'bulb' },
  { key: 'autre', color: '#C2558F', icon: 'ellipse' },
] as const;

export interface CategoryInput {
  name: string;
  color: string;
  icon: string;
}

export interface CategoryWithCount extends Category {
  memoryCount: number;
}

interface Row {
  id: string;
  system_key: string | null;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  memory_count?: number;
}

const toCategory = (r: Row): CategoryWithCount => ({
  id: r.id,
  systemKey: r.system_key,
  name: r.name,
  color: r.color,
  icon: r.icon,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  memoryCount: r.memory_count ?? 0,
});

export function categoriesRepository(db: Db = getDb()) {
  return {
    async list(): Promise<CategoryWithCount[]> {
      const rows = await db.query<Row>(
        `SELECT c.*, (SELECT COUNT(*) FROM memories m WHERE m.category_id = c.id) AS memory_count
         FROM categories c ORDER BY c.sort_order, c.created_at`,
      );
      return rows.map(toCategory);
    },

    /**
     * Insert system categories that are missing. Existing ones are never touched, so the user's
     * renames and colours survive app updates (PRD 4.1.2).
     */
    ensureSystem(): Promise<void> {
      return transaction(db, async () => {
        const now = new Date().toISOString();
        for (const [i, c] of SYSTEM_CATEGORIES.entries()) {
          await db.run(
            `INSERT OR IGNORE INTO categories
               (id, system_key, name, color, icon, sort_order, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [crypto.randomUUID(), c.key, t(`category.${c.key}`), c.color, c.icon, i, now, now],
          );
        }
      });
    },

    /**
     * After a language change, system categories still named as shipped in `from` take their
     * name in `to`. A category the user renamed keeps its name.
     */
    relabelSystem(from: Locale, to: Locale): Promise<void> {
      return transaction(db, async () => {
        const now = new Date().toISOString();
        for (const c of SYSTEM_CATEGORIES) {
          const key = `category.${c.key}` as const;
          await db.run(
            'UPDATE categories SET name = ?, updated_at = ? WHERE system_key = ? AND name = ?',
            [textIn(to, key), now, c.key, textIn(from, key)],
          );
        }
      });
    },

    create(input: CategoryInput): Promise<string> {
      return transaction(db, async () => {
        const id = crypto.randomUUID();
        const now = new Date().toISOString();
        const [max] = await db.query<{ m: number | null }>(
          'SELECT MAX(sort_order) AS m FROM categories',
        );
        await db.run(
          `INSERT INTO categories (id, system_key, name, color, icon, sort_order, created_at, updated_at)
           VALUES (?, NULL, ?, ?, ?, ?, ?, ?)`,
          [id, input.name.trim(), input.color, input.icon, (max?.m ?? 0) + 1, now, now],
        );
        return id;
      });
    },

    /** New order for every category; every list, grid and chip row follows sort_order. */
    reorder(ids: string[]): Promise<void> {
      return transaction(db, async () => {
        const now = new Date().toISOString();
        for (const [i, id] of ids.entries()) {
          await db.run('UPDATE categories SET sort_order = ?, updated_at = ? WHERE id = ?', [
            i,
            now,
            id,
          ]);
        }
      });
    },

    /** System categories can be renamed and recoloured, never deleted. */
    update(id: string, input: CategoryInput): Promise<void> {
      return transaction(db, async () => {
        await db.run(
          'UPDATE categories SET name = ?, color = ?, icon = ?, updated_at = ? WHERE id = ?',
          [input.name.trim(), input.color, input.icon, new Date().toISOString(), id],
        );
      });
    },

    /** Deletes a custom category, moving its memories to `reassignTo` first (BR-002, BR-003). */
    remove(id: string, reassignTo: string | null): Promise<void> {
      return transaction(db, async () => {
        const [cat] = await db.query<{ system_key: string | null }>(
          'SELECT system_key FROM categories WHERE id = ?',
          [id],
        );
        if (!cat) throw new AppError('not_found', 'Category not found');
        if (cat.system_key) throw new AppError('validation', 'System categories cannot be deleted');
        if (reassignTo) {
          if (reassignTo === id) throw new AppError('validation', 'Cannot reassign to itself');
          await db.run(
            'UPDATE memories SET category_id = ?, updated_at = ? WHERE category_id = ?',
            [reassignTo, new Date().toISOString(), id],
          );
        }
        // Fails on the FK (ON DELETE RESTRICT) if memories remain: nothing is lost silently.
        await db.run('DELETE FROM categories WHERE id = ?', [id]);
      });
    },
  };
}
