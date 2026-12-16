/**
 * Domain models. Mirror the SQLite schema (migrations/001) in camelCase.
 * Conventions:
 *  - ids are UUID strings.
 *  - `createdAt` / `updatedAt` are ISO-8601 UTC instants (technical timestamps).
 *  - life-event dates are explicit local values: `localDate` = 'YYYY-MM-DD', `localTime` = 'HH:mm',
 *    plus the IANA `timezone` they were recorded in, so history never shifts on a timezone change.
 *  - booleans are stored as 0/1 in SQLite and mapped by repositories.
 */

export type Uuid = string;
export type IsoInstant = string;
export type LocalDate = string;
export type LocalTime = string;
/** 'YYYY-MM-DDTHH:mm', local wall-clock (task start and due). */
export type LocalDateTime = string;

interface Timestamps {
  createdAt: IsoInstant;
  updatedAt: IsoInstant;
}

export interface Category extends Timestamps {
  id: Uuid;
  /** Stable key for system categories ('joyeux', 'reconnaissant', ...); null for custom ones. */
  systemKey: string | null;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
}

export interface Place extends Timestamps {
  id: Uuid;
  name: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  coverMediaPath: string | null;
  description: string | null;
  /** 1 (discret) … 5 (mémorable). Independent of the number of memories (BR-006). */
  importance: 1 | 2 | 3 | 4 | 5;
}

export interface Memory extends Timestamps {
  id: Uuid;
  title: string | null;
  description: string | null;
  categoryId: Uuid;
  placeId: Uuid | null;
  localDate: LocalDate;
  localTime: LocalTime;
  timezone: string;
  latitude: number | null;
  longitude: number | null;
  isFavorite: boolean;
  importance: number | null;
  isHidden: boolean;
}

export type MediaType = 'photo' | 'audio' | 'video';

export interface Media {
  id: Uuid;
  memoryId: Uuid;
  type: MediaType;
  /** Path relative to the app private data directory. */
  filePath: string;
  /** JPEG preview: a smaller photo, or a frame of a video. */
  thumbnailPath: string | null;
  mimeType: string;
  sizeBytes: number | null;
  durationMs: number | null;
  /** Audio transcription; empty until the AI transcription phase ships. */
  transcription: string | null;
  sortOrder: number;
  createdAt: IsoInstant;
}

export interface Tag {
  id: Uuid;
  name: string;
  createdAt: IsoInstant;
}

export type TaskStatus = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task extends Timestamps {
  id: Uuid;
  parentTaskId: Uuid | null;
  memoryId: Uuid | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  /** LocalDateTime; a bare LocalDate on tasks saved before v0.3. */
  startDate: LocalDateTime | null;
  /** Deadline (échéance), same format. */
  dueDate: LocalDateTime | null;
  estimatedMinutes: number | null;
  placeId: Uuid | null;
  completedAt: IsoInstant | null;
  sortOrder: number;
}

export interface DailyReview extends Timestamps {
  id: Uuid;
  localDate: LocalDate;
  /** Generated stats/summary snapshot (JSON); memories themselves are not duplicated (BR-008). */
  summaryJson: string;
  highlightMemoryId: Uuid | null;
  userNote: string | null;
}

export interface Quote {
  id: Uuid;
  text: string;
  author: string | null;
  source: string | null;
  pack: string;
  themes: string[];
}

export type ReminderTarget = 'memory' | 'task' | 'none';

export interface Reminder extends Timestamps {
  id: Uuid;
  title: string;
  body: string | null;
  memoryId: Uuid | null;
  taskId: Uuid | null;
  /**
   * Local wall-clock 'YYYY-MM-DDTHH:mm' (no offset): a reminder keeps its hour when the phone
   * changes timezone. For repeats, only its time (and day of month) matter.
   */
  fireAt: string;
  /** null = one-shot; else 'DAILY', 'WEEKLY:MO,WE' or 'MONTHLY'. */
  repeatRule: string | null;
  isEnabled: boolean;
  notificationId: number;
}

export type NotificationKind = 'daily_review' | 'quote' | 'task' | 'memory' | 'memory_anniversary';

export interface NotificationPreference {
  kind: NotificationKind;
  isEnabled: boolean;
  /** 'HH:mm' local time, when relevant. */
  time: LocalTime | null;
}

export type ThemePreference = 'light' | 'dark' | 'system';
