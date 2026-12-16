/**
 * Private files the app may restore or delete: only its own media folders, no path tricks. Shared
 * by the backup import (untrusted zip) and deleteFiles, so a crafted row can never point at the
 * database or any other private file.
 */
export const isMediaPath = (path: string) =>
  /^media\/(photos|videos|audio|thumbnails|covers)\/[\w.-]+$/.test(path) && !path.includes('..');
