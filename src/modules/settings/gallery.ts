/**
 * Copies of the user's photos, videos and voice notes in the phone's gallery (Pictures, Movies,
 * Music / Ara-Potona). Only files taken in the app, each once: `gallery_saved_at` remembers it.
 * The private copy stays the one the app uses; deleting a memory never touches the gallery copy.
 */
import { saveToDevice, type DeviceCollection } from '@/infrastructure/native';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { reportError } from '@/shared/errors';
import type { MediaType } from '@/shared/types/models';
import { settingsRepository } from './settingsRepository';

/**
 * Setting key: when the user turned on "copy to the gallery" (ISO instant), or null. Only media
 * added from then on are copied after each save: turning it on must not dump years of photos.
 */
export const GALLERY_MIRROR = 'gallery.mirror';

/** After a memory is saved: copies its new files when the user asked for it. */
export async function mirrorIfEnabled(): Promise<void> {
  const since = await settingsRepository().get<string | null>(GALLERY_MIRROR, null);
  if (since) await copyToGallery(undefined, undefined, since);
}

const COLLECTION: Record<MediaType, DeviceCollection> = {
  photo: 'image',
  video: 'video',
  audio: 'audio',
};

export interface GalleryCopy {
  copied: number;
  failed: number;
  /** Already in the gallery: picked from it, or copied before. */
  already: number;
}

let running: Promise<GalleryCopy> | null = null;

/**
 * Copies every pending file. One run at a time: a second call while one runs waits for it, so
 * a file is never written twice. `progress(done, total)` after each file; `cancelled()` is
 * checked between files.
 */
export async function copyToGallery(
  progress?: (done: number, total: number) => void,
  cancelled?: () => boolean,
  since?: string,
): Promise<GalleryCopy> {
  // ponytail: a call made while another runs waits, then runs on what is left; a queue would be
  // overkill for one user tapping one button.
  while (running) await running.catch(() => undefined);
  running = run(progress, cancelled, since);
  try {
    return await running;
  } finally {
    running = null;
  }
}

async function run(
  progress?: (done: number, total: number) => void,
  cancelled?: () => boolean,
  since?: string,
): Promise<GalleryCopy> {
  const repo = memoriesRepository();
  const already = await repo.galleryAlready();
  const pending = await repo.galleryPending(since);
  let copied = 0;
  let failed = 0;
  for (const [i, m] of pending.entries()) {
    if (cancelled?.()) break;
    const ext = m.filePath.split('.').pop() ?? 'bin';
    try {
      await saveToDevice(
        m.filePath,
        `ara-potona-${m.localDate}-${m.id.slice(0, 8)}.${ext}`,
        m.mimeType,
        COLLECTION[m.type],
      );
      await repo.markGallerySaved(m.id);
      copied++;
    } catch (error) {
      reportError(error);
      failed++;
    }
    progress?.(i + 1, pending.length);
  }
  return { copied, failed, already };
}
