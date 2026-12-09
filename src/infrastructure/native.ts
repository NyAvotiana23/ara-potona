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

export const isNative = Capacitor.isNativePlatform();

/* ---------- Filesystem: private app storage for media ---------- */

export const MEDIA_DIRECTORY = Directory.Data;
export const MEDIA_FOLDERS = [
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

/** Several photos from the gallery; [] when cancelled or denied. Returns webPaths. */
export async function pickGalleryPhotos(limit = 10): Promise<string[]> {
  try {
    const { photos } = await Camera.pickImages({ quality: 90, limit, correctOrientation: true });
    return photos.map((p) => p.webPath);
  } catch {
    return [];
  }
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

export const NOTIFICATION_CHANNEL_ID = 'ara-potona-default';

export async function ensureNotificationChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  await LocalNotifications.createChannel({
    id: NOTIFICATION_CHANNEL_ID,
    name: 'Ara-Potona',
    description: 'Rétrospectives, citations et rappels',
    importance: 4,
  });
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
  exportZip(o: { name: string; entries: ZipEntry[] }): Promise<{ uri: string }>;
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

/** Writes a zip to Download/Ara-Potona, streamed natively. Android only. */
export async function writeZip(name: string, entries: ZipEntry[]): Promise<void> {
  if (!isNative) throw new AppError('unsupported', 'Export needs the Android app');
  await DeviceSave.exportZip({ name, entries });
}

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
