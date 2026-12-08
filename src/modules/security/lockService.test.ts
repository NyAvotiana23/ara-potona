import { describe, expect, it } from 'vitest';
import { lockService, type KeyStore } from './lockService';

function setup() {
  const data = new Map<string, string>();
  const store: KeyStore = {
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    remove: async (k) => void data.delete(k),
  };
  const clock = { now: 1_000_000 };
  return { data, clock, lock: lockService(store, () => clock.now) };
}

describe('app lock', () => {
  it('never stores the PIN or recovery key in clear', async () => {
    const { data, lock } = setup();
    const key = await lock.enable('135790');
    const stored = data.get('lock')!;
    expect(stored).not.toContain('135790');
    expect(stored).not.toContain(key.replaceAll('-', ''));
    expect(key).toMatch(/^([2-9A-Z]{4}-){4}[2-9A-Z]{4}$/);
    expect(await lock.verify('135790')).toEqual({ ok: true });
    expect((await lock.verify('000000')).ok).toBe(false);
  });

  it('delays after five wrong PINs, even for the right one', async () => {
    const { clock, lock } = setup();
    await lock.enable('1234');
    for (let i = 0; i < 4; i++) expect(await lock.verify('0000')).toEqual({ ok: false, waitMs: 0 });
    expect(await lock.verify('0000')).toEqual({ ok: false, waitMs: 30_000 });
    expect(await lock.verify('1234')).toEqual({ ok: false, waitMs: 30_000 });
    clock.now += 30_000;
    expect(await lock.verify('0000')).toEqual({ ok: false, waitMs: 60_000 });
    clock.now += 60_000;
    expect(await lock.verify('1234')).toEqual({ ok: true });
    expect((await lock.load())!.fails).toBe(0);
  });

  it('changes, recovers and disables only with the right secret', async () => {
    const { lock } = setup();
    const key = await lock.enable('1234');
    expect((await lock.changePin('9999', '5678')).ok).toBe(false);
    expect((await lock.changePin('1234', '5678')).ok).toBe(true);
    expect((await lock.recover('AAAA-AAAA-AAAA-AAAA-AAAA', '1111')).ok).toBe(false);
    const recovered = await lock.recover(key.toLowerCase().replaceAll('-', ' '), '2468');
    expect(recovered.ok).toBe(true);
    expect(recovered.recoveryKey).not.toBe(key);
    expect((await lock.recover(key, '1111')).ok).toBe(false); // used once
    expect((await lock.disable('5678')).ok).toBe(false);
    expect((await lock.disable('2468')).ok).toBe(true);
    expect(await lock.load()).toBeNull();
  });
});
