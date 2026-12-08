/**
 * Photo and audio files in private app storage. Every photo is re-encoded on import: it is resized, and its
 * EXIF block (GPS, device) is dropped, since the database is the source of truth (PRD 4.1.6).
 */
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import type { AudioFile, PhotoFile } from '@/modules/memories/memoriesRepository';
import { isNative, MEDIA_DIRECTORY } from './native';

const FULL_MAX = 2560;
const THUMB_MAX = 480;

async function encode(bitmap: ImageBitmap, max: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/jpeg', quality),
  );
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function write(path: string, blob: Blob): Promise<void> {
  await Filesystem.writeFile({
    path,
    data: await toBase64(blob),
    directory: MEDIA_DIRECTORY,
    recursive: true,
  });
}

/** Copies a picked photo (a webPath from the Camera plugin) into private storage. */
export async function importPhoto(webPath: string): Promise<PhotoFile> {
  const source = await (await fetch(webPath)).blob();
  const bitmap = await createImageBitmap(source);
  const [full, thumb] = await Promise.all([
    encode(bitmap, FULL_MAX, 0.86),
    encode(bitmap, THUMB_MAX, 0.78),
  ]);
  bitmap.close();
  const id = crypto.randomUUID();
  const filePath = `media/photos/${id}.jpg`;
  const thumbnailPath = `media/thumbnails/${id}.jpg`;
  await write(filePath, full);
  await write(thumbnailPath, thumb);
  return { id, filePath, thumbnailPath, mimeType: 'image/jpeg', sizeBytes: full.size };
}

/** One resized image for a place cover (no thumbnail: covers are shown small or medium). */
export async function importCover(webPath: string): Promise<string> {
  const bitmap = await createImageBitmap(await (await fetch(webPath)).blob());
  const blob = await encode(bitmap, 1280, 0.82);
  bitmap.close();
  const path = `media/covers/${crypto.randomUUID()}.jpg`;
  await write(path, blob);
  return path;
}

/** Stores a finished recording. The extension follows the codec the WebView chose. */
export async function saveRecording(blob: Blob, durationMs: number): Promise<AudioFile> {
  const id = crypto.randomUUID();
  const mimeType = blob.type || 'audio/webm';
  const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
  const filePath = `media/audio/${id}.${ext}`;
  await write(filePath, blob);
  return { id, filePath, mimeType, sizeBytes: blob.size, durationMs };
}

/** Best effort: a missing file is already the desired state. */
export async function deleteFiles(paths: string[]): Promise<void> {
  await Promise.allSettled(
    paths.map((path) => Filesystem.deleteFile({ path, directory: MEDIA_DIRECTORY })),
  );
  for (const p of paths) cache.delete(p);
}

const cache = new Map<string, Promise<string>>();

/** URL an <img> or <audio> can load for a stored file. */
export function mediaSrc(path: string, mimeType = 'image/jpeg'): Promise<string> {
  let src = cache.get(path);
  if (!src) {
    src = isNative
      ? Filesystem.getUri({ path, directory: MEDIA_DIRECTORY }).then((r) =>
          Capacitor.convertFileSrc(r.uri),
        )
      : // Web dev: files live in IndexedDB, so inline them.
        Filesystem.readFile({ path, directory: MEDIA_DIRECTORY }).then(
          (r) => `data:${mimeType};base64,${typeof r.data === 'string' ? r.data : ''}`,
        );
    src.catch(() => cache.delete(path));
    cache.set(path, src);
  }
  return src;
}
