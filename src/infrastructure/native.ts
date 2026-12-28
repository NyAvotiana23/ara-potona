/**
 * Thin wrappers over Capacitor plugins. Permissions are requested only when a feature is used
 * (PRD 8.2); every helper degrades gracefully instead of throwing on denial/unavailability.
 */
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { SecureStorage } from '@aparajita/capacitor-secure-storage';
import { Camera, CameraResultType, CameraSource, type Photo } from '@capacitor/camera';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { toLocalDate, toLocalTime } from '@/shared/dates';
import { AppError } from '@/shared/errors';
import { t } from '@/shared/i18n';

export const isNative = Capacitor.isNativePlatform();

/* ---------- Filesystem: private app storage for media ---------- */

export const MEDIA_DIRECTORY = Directory.Data;
const MEDIA_FOLDERS = [
  'media/photos',
  'media/videos',
  'media/audio',
  'media/thumbnails',
  'media/covers',
];

export async function ensureMediaFolders(): Promise<void> {
  for (const path of MEDIA_FOLDERS) {
    try {
      await Filesystem.mkdir({ path, directory: MEDIA_DIRECTORY, recursive: true });
    } catch {
      // Already exists.
    }
  }
}

/* ---------- Camera ---------- */

/** Returns null if the user cancels or denies permission. */
export async function pickPhoto(source: 'camera' | 'gallery'): Promise<Photo | null> {
  try {
    return await Camera.getPhoto({
      source: source === 'camera' ? CameraSource.Camera : CameraSource.Photos,
      resultType: CameraResultType.Uri,
      quality: 85,
      correctOrientation: true,
      saveToGallery: false,
    });
  } catch {
    return null;
  }
}

/* ---------- Camera app video + mixed gallery picker (CapturePlugin.java) ---------- */

/** A video already stored privately by the plugin, with its poster and duration. */
export interface NativeVideo {
  kind: 'video';
  id: string;
  filePath: string;
  thumbnailPath: string | null;
  mimeType: string;
  sizeBytes: number;
  durationMs: number | null;
}

type PickedItem = NativeVideo | { kind: 'photo'; webPath: string } | { kind: 'failed' };

const Capture = registerPlugin<{
  video(): Promise<NativeVideo | { cancelled: true; denied?: boolean }>;
  pick(): Promise<{ items: (NativeVideo | { kind: 'photo'; uri: string } | { kind: 'failed' })[] }>;
}>('Capture');

/** Opens the phone's camera app in video mode. Null when cancelled; 'denied' without camera. */
export async function captureVideo(): Promise<NativeVideo | 'denied' | null> {
  const r = await Capture.video();
  if ('cancelled' in r) return r.denied ? 'denied' : null;
  return r;
}

/**
 * The system photo picker, photos and videos together. Videos come back stored; photos as a
 * webPath for importPhoto (which re-encodes them).
 */
export async function pickGalleryMedia(): Promise<PickedItem[]> {
  const { items } = await Capture.pick();
  return items.map((i) =>
    i.kind === 'photo' ? { kind: 'photo', webPath: Capacitor.convertFileSrc(i.uri) } : i,
  );
}

/* ---------- Geolocation (foreground, on demand only) ---------- */

export async function getCurrentPosition(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  try {
    const { coords } = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 10_000,
    });
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    return null; // Denied, GPS off or timeout: places work without coordinates.
  }
}

/* ---------- Local notifications ---------- */

/**
 * Private on the lock screen: reminder titles are written by the user. Android never lets an app
 * change an existing channel's visibility, hence a new id and the removal of the v0.4 one.
 */
export const NOTIFICATION_CHANNEL_ID = 'ara-potona-private';
const OLD_CHANNEL_ID = 'ara-potona-default';

export async function ensureNotificationChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  await LocalNotifications.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: 'Ara-Potona',
    description: t('notif.channel'),
    importance: 4,
    visibility: 0, // VISIBILITY_PRIVATE: "contenu masqué" until the phone is unlocked
  });
  await LocalNotifications.deleteChannel({ id: OLD_CHANNEL_ID }).catch(() => undefined);
}

/** Current state without prompting: lets the UI ask at the right moment (PRD 8.2). */
export async function notificationPermission(): Promise<'granted' | 'denied' | 'prompt'> {
  try {
    const { display } = await LocalNotifications.checkPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'denied'; // Unsupported (some browsers).
  }
}

export interface LocalNotification {
  id: number;
  title: string;
  body: string;
  /** Opened when the user taps the notification. */
  route: string;
  /** One-shot instant. */
  at?: Date;
  /** Repeats on every match, device time (weekday: 1 = Sunday). */
  on?: { weekday?: number; day?: number; hour: number; minute: number };
}

/** Exact alarms (Android 12+). USE_EXACT_ALARM grants them at install on Android 13+. */
export async function exactAlarmsAllowed(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android') return true;
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
  } catch {
    return true;
  }
}

/** Opens the system "Alarms & reminders" screen. */
export async function openExactAlarmSettings(): Promise<void> {
  await LocalNotifications.changeExactNotificationSetting();
}

export async function scheduleNotifications(list: LocalNotification[]): Promise<void> {
  if (!list.length) return;
  // Asking for exact alarms makes the plugin open the settings screen on every schedule() call,
  // and this runs at each resume: only ask when already allowed, else fall back to inexact.
  const exact = await exactAlarmsAllowed();
  await LocalNotifications.schedule({
    notifications: list.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      channelId: NOTIFICATION_CHANNEL_ID,
      isExactNotification: exact,
      schedule: n.at ? { at: n.at, allowWhileIdle: true } : { on: n.on, allowWhileIdle: true },
      // `localAt` lets TimeChangeReceiver (Android) keep the wall-clock time across timezones.
      extra: {
        route: n.route,
        ...(n.at && { localAt: `${toLocalDate(n.at)}T${toLocalTime(n.at)}` }),
      },
    })),
  });
}

/** One notification a few seconds from now, so the user can check the whole chain works. */
export async function testNotification(title: string, body: string): Promise<void> {
  await LocalNotifications.schedule({
    notifications: [
      {
        id: 9,
        title,
        body,
        channelId: NOTIFICATION_CHANNEL_ID,
        schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
        isExactNotification: await exactAlarmsAllowed(),
        extra: { route: '/profile' },
      },
    ],
  });
}

/** Cancels every planned notification of the app, so a full re-plan starts clean. */
export async function cancelAllNotifications(): Promise<void> {
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications });
}

/** Calls `open(route)` when a notification is tapped. Returns the unsubscribe function. */
export function onNotificationTap(open: (route: string) => void): () => void {
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', (e) => {
    const route: unknown = e.notification.extra?.route;
    if (typeof route === 'string' && route.startsWith('/')) open(route);
  });
  return () => void handle.then((h) => h.remove());
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await LocalNotifications.checkPermissions();
  if (current.display === 'granted') return true;
  return (await LocalNotifications.requestPermissions()).display === 'granted';
}

/* ---------- Shared storage: gallery, music, downloads (DeviceSavePlugin.java) ---------- */

export type DeviceCollection = 'image' | 'video' | 'audio' | 'download';

export interface ZipEntry {
  /** Path inside the zip. */
  name: string;
  /** A private file (relative to MEDIA_DIRECTORY), or inline text. */
  path?: string;
  text?: string;
}

const DeviceSave = registerPlugin<{
  saveFile(o: {
    path: string;
    name: string;
    mimeType: string;
    collection: DeviceCollection;
  }): Promise<{ uri: string }>;
  exportZip(o: { name: string; entries: ZipEntry[]; checksums?: string }): Promise<{ uri: string }>;
  printHtml(o: { html: string; name: string }): Promise<void>;
  importZip(): Promise<{ cancelled: true } | { dir: string; sha256: Record<string, string> }>;
}>('DeviceSave');

/** Browser fallback (dev): a normal download. */
function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Copies a private file to Pictures, Movies, Music or Download / Ara-Potona. */
export async function saveToDevice(
  path: string,
  name: string,
  mimeType: string,
  collection: DeviceCollection,
): Promise<void> {
  if (isNative) {
    await DeviceSave.saveFile({ path, name, mimeType, collection });
    return;
  }
  const { data } = await Filesystem.readFile({ path, directory: MEDIA_DIRECTORY });
  download(
    typeof data === 'string' ? await (await fetch(`data:${mimeType};base64,${data}`)).blob() : data,
    name,
  );
}

/**
 * Writes a zip to Download/Ara-Potona, streamed natively. `checksums` names a last entry listing
 * the SHA-256 of every other one. Android only.
 */
export async function writeZip(
  name: string,
  entries: ZipEntry[],
  checksums?: string,
): Promise<void> {
  if (!isNative) throw new AppError('unsupported', 'Export needs the Android app');
  await DeviceSave.exportZip({ name, entries, checksums });
}

/**
 * System picker for a zip, unpacked natively into `dir` (under MEDIA_DIRECTORY) with the SHA-256
 * of each entry. Null when the user cancels. Android only.
 */
export async function pickZip(): Promise<{ dir: string; sha256: Record<string, string> } | null> {
  if (!isNative) throw new AppError('unsupported', 'Import needs the Android app');
  const result = await DeviceSave.importZip();
  return 'dir' in result ? result : null;
}

/**
 * System print dialog on an HTML page ("Enregistrer au format PDF"). Relative URLs point inside
 * MEDIA_DIRECTORY. Browser fallback (dev): the page in a new tab, to print from there.
 */
export async function printHtml(html: string, name: string): Promise<void> {
  if (isNative) {
    await DeviceSave.printHtml({ html, name });
    return;
  }
  window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank');
}

/* ---------- Voice note transcription, on the phone (TranscriberPlugin.java) ---------- */

const Transcriber = registerPlugin<{
  status(): Promise<{ supported: boolean; installed: boolean; bytes: number }>;
  download(): Promise<void>;
  remove(): Promise<void>;
  transcribe(o: { path: string }): Promise<{ text: string }>;
  addListener(
    event: 'progress',
    fn: (e: { received: number; total: number }) => void,
  ): Promise<{ remove(): Promise<void> }>;
}>('Transcriber');

export const transcriber = {
  /** Unsupported in the browser and on 32-bit phones: the user can still type the text. */
  async status(): Promise<{ supported: boolean; installed: boolean; bytes: number }> {
    if (!isNative) return { supported: false, installed: false, bytes: 0 };
    try {
      return await Transcriber.status();
    } catch {
      return { supported: false, installed: false, bytes: 0 };
    }
  },
  /** Downloads the model once; `progress` gets 0..1. */
  async download(progress: (ratio: number) => void): Promise<void> {
    const listener = await Transcriber.addListener('progress', (e) =>
      progress(e.received / e.total),
    );
    try {
      await Transcriber.download();
    } finally {
      void listener.remove();
    }
  },
  remove: () => Transcriber.remove(),
  /** `path` is a private audio file (relative to MEDIA_DIRECTORY). */
  transcribe: async (path: string) => (await Transcriber.transcribe({ path })).text,
};

/* ---------- Voice notes recorded natively, screen off included (RecorderPlugin.java) ---------- */

export interface NativeTake {
  id: string;
  filePath: string;
  mimeType: string;
  sizeBytes: number;
  durationMs: number | null;
}

export const Recorder = registerPlugin<{
  start(): Promise<{ started: boolean }>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  stop(o: { keep: boolean }): Promise<{ take: NativeTake | null }>;
  status(): Promise<{ state: 'idle' | 'recording' | 'paused'; elapsedMs: number }>;
  unclaimed(): Promise<{ take: NativeTake | null }>;
  claim(o: { id: string }): Promise<void>;
  /** Only takes ended outside the app (notification): stop() returns its own. */
  addListener(
    event: 'stopped',
    fn: (take: NativeTake) => void,
  ): Promise<{ remove(): Promise<void> }>;
}>('Recorder');

/* ---------- Battery optimisation (PowerPlugin.java) ---------- */

const Power = registerPlugin<{
  status(): Promise<{ exempt: boolean }>;
  requestExemption(): Promise<void>;
}>('Power');

/** True when Android may delay notifications to save battery. Never prompts. */
export async function batteryRestricted(): Promise<boolean> {
  if (!isNative) return false;
  try {
    return !(await Power.status()).exempt;
  } catch {
    return false;
  }
}

export const requestBatteryExemption = () => Power.requestExemption();

/* ---------- Biometrics (Android BiometricPrompt; never touches biometric data) ---------- */

export async function isBiometryAvailable(): Promise<boolean> {
  if (!isNative) return false;
  return (await BiometricAuth.checkBiometry()).isAvailable;
}

/** System biometric prompt. False when cancelled, refused or locked out: the PIN remains. */
export async function authenticateBiometry(reason: string, cancel: string): Promise<boolean> {
  try {
    await BiometricAuth.authenticate({ reason, cancelTitle: cancel, androidTitle: 'Ara-Potona' });
    return true;
  } catch {
    return false;
  }
}

/* ---------- Secure storage (Android Keystore-backed) ---------- */

void SecureStorage.setKeyPrefix('ara_');

export const secureStore = {
  async get(key: string): Promise<string | null> {
    const value = await SecureStorage.get(key);
    return typeof value === 'string' ? value : null;
  },
  async set(key: string, value: string): Promise<void> {
    if (!isNative && !import.meta.env.DEV) {
      throw new AppError('storage', 'Secure storage requires a native device');
    }
    await SecureStorage.set(key, value);
  },
  async remove(key: string): Promise<void> {
    await SecureStorage.remove(key);
  },
};
