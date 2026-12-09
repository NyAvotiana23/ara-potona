/**
 * App lock (PRD 4.8): PIN and recovery key kept only as PBKDF2 hashes, in Keystore-backed
 * storage. No server, so there is no other way back in: that is the point.
 */
export interface KeyStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

interface Hash {
  salt: string;
  hash: string;
}

export interface LockConfig {
  pin: Hash;
  recovery: Hash;
  biometry: boolean;
  /** Seconds away from the app before it locks again; 0 = at once. */
  autoLock: number;
  /** Ask the PIN before copying media to the phone's gallery (export always asks). */
  guardDeviceSave?: boolean;
  fails: number;
  /** Epoch ms until which attempts are refused. */
  lockedUntil: number;
}

export type Check = { ok: true } | { ok: false; waitMs: number };

export const PIN_PATTERN = /^\d{4,8}$/;
export const AUTO_LOCK_CHOICES = [0, 60, 300, 900];

const KEY = 'lock';
const ITERATIONS = 310_000;
const FREE_ATTEMPTS = 5;
/** No 0/O, 1/I/L: the key is copied by hand. 31 symbols × 20 ≈ 99 bits. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

async function derive(secret: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: ITERATIONS },
    key,
    256,
  );
  return hex(new Uint8Array(bits));
}

async function makeHash(secret: string): Promise<Hash> {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, hash: await derive(secret, salt) };
}

const normalizeKey = (key: string) => key.toUpperCase().replace(/[^0-9A-Z]/g, '');

function newRecoveryKey(): string {
  const chars: string[] = [];
  while (chars.length < 20) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    if (byte! < 248) chars.push(ALPHABET[byte! % 31]!); // 248 = 8 × 31, no modulo bias
  }
  return chars.join('').replace(/(.{4})(?=.)/g, '$1-');
}

export function lockService(store: KeyStore, now: () => number = Date.now) {
  async function load(): Promise<LockConfig | null> {
    const raw = await store.get(KEY);
    return raw ? (JSON.parse(raw) as LockConfig) : null;
  }
  const save = (config: LockConfig) => store.set(KEY, JSON.stringify(config));

  /** Counts the attempt before comparing, so killing the app never gives a free guess. */
  async function attempt(secret: string, which: 'pin' | 'recovery'): Promise<Check> {
    const config = await load();
    if (!config) return { ok: true };
    // ponytail: wall clock, so moving the phone's clock forward skips the wait; the PBKDF2
    // cost and the doubling delay are the limit for a casual intruder.
    const waiting = config.lockedUntil - now();
    if (waiting > 0) return { ok: false, waitMs: waiting };

    const fails = config.fails + 1;
    const waitMs =
      fails < FREE_ATTEMPTS ? 0 : Math.min(30_000 * 2 ** (fails - FREE_ATTEMPTS), 3_600_000);
    await save({ ...config, fails, lockedUntil: waitMs ? now() + waitMs : 0 });

    if ((await derive(secret, config[which].salt)) !== config[which].hash) {
      return { ok: false, waitMs };
    }
    await save({ ...config, fails: 0, lockedUntil: 0 });
    return { ok: true };
  }

  async function patch(change: Partial<LockConfig>): Promise<void> {
    const config = await load();
    if (config) await save({ ...config, ...change });
  }

  return {
    load,
    verify: (pin: string) => attempt(pin, 'pin'),
    update: (change: Partial<Pick<LockConfig, 'biometry' | 'autoLock' | 'guardDeviceSave'>>) =>
      patch(change),
    /** After a successful biometric unlock. */
    resetAttempts: () => patch({ fails: 0, lockedUntil: 0 }),

    /** Turns the lock on. Returns the recovery key, shown once and never stored. */
    async enable(pin: string): Promise<string> {
      const recoveryKey = newRecoveryKey();
      await save({
        pin: await makeHash(pin),
        recovery: await makeHash(normalizeKey(recoveryKey)),
        biometry: false,
        autoLock: 60,
        fails: 0,
        lockedUntil: 0,
      });
      return recoveryKey;
    },

    async changePin(current: string, next: string): Promise<Check> {
      const check = await attempt(current, 'pin');
      if (check.ok) await patch({ pin: await makeHash(next) });
      return check;
    },

    async disable(pin: string): Promise<Check> {
      const check = await attempt(pin, 'pin');
      if (check.ok) await store.remove(KEY);
      return check;
    },

    /** Forgotten PIN: the recovery key sets a new one and is replaced by a fresh key. */
    async recover(key: string, newPin: string): Promise<Check & { recoveryKey?: string }> {
      const check = await attempt(normalizeKey(key), 'recovery');
      if (!check.ok) return check;
      const recoveryKey = newRecoveryKey();
      await patch({
        pin: await makeHash(newPin),
        recovery: await makeHash(normalizeKey(recoveryKey)),
      });
      return { ok: true, recoveryKey };
    },
  };
}
