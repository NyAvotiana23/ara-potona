/**
 * "Importer une sauvegarde": the user picks an export zip, it is unpacked natively into a private
 * folder and checked (backup.ts), the user confirms, then files move into place and the rows are
 * merged. The import folder is always emptied afterwards.
 */
import { Encoding, Filesystem } from '@capacitor/filesystem';
import { getDb } from '@/infrastructure/database/db';
import { ensureMediaFolders, MEDIA_DIRECTORY, pickZip } from '@/infrastructure/native';
import { isMediaPath } from '@/shared/mediaPath';
import { applyImport, openBackup, schemaVersion, type Backup, type BackupProblem } from './backup';

export interface PickedBackup {
  dir: string;
  root: string;
  backup: Backup;
}

/** Null when the user cancels the picker. */
export async function pickBackup(): Promise<PickedBackup | BackupProblem | null> {
  const picked = await pickZip();
  if (!picked) return null;
  const read = async (entry: string) =>
    (
      await Filesystem.readFile({
        path: `${picked.dir}/${entry}`,
        directory: MEDIA_DIRECTORY,
        encoding: Encoding.UTF8,
      })
    ).data as string;
  const opened = await openBackup(picked.sha256, read, await schemaVersion(getDb()));
  if (typeof opened === 'string') await discardBackup(picked.dir);
  return typeof opened === 'string' ? opened : { dir: picked.dir, ...opened };
}

export async function discardBackup(dir: string): Promise<void> {
  try {
    await Filesystem.rmdir({ path: dir, directory: MEDIA_DIRECTORY, recursive: true });
  } catch {
    // Already gone.
  }
}

const exists = (path: string) =>
  Filesystem.stat({ path, directory: MEDIA_DIRECTORY }).then(
    () => true,
    () => false,
  );

/**
 * Moves the backup's files into the media folders (never over an existing file), then merges the
 * rows. If the merge fails, the files it brought are removed again: nothing points to them.
 * Returns the number of memories added.
 */
export async function restoreBackup({ dir, root, backup }: PickedBackup): Promise<number> {
  await ensureMediaFolders();
  const moved: string[] = [];
  try {
    for (const [path, entry] of Object.entries(backup.files)) {
      if (!isMediaPath(path) || (await exists(path))) continue;
      await Filesystem.rename({
        from: `${dir}/${root}${entry}`,
        to: path,
        directory: MEDIA_DIRECTORY,
        toDirectory: MEDIA_DIRECTORY,
      });
      moved.push(path);
    }
    // ponytail: if the app is killed between the moves and the commit, the moved files stay
    // unreferenced in the media folders; a cleanup of orphan files would reclaim that space.
    return await applyImport(backup, getDb());
  } catch (error) {
    for (const path of moved) {
      await Filesystem.deleteFile({ path, directory: MEDIA_DIRECTORY }).catch(() => undefined);
    }
    throw error;
  } finally {
    await discardBackup(dir);
  }
}
