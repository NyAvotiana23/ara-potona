import { createAvatar } from '@dicebear/core';
import { notionists } from '@dicebear/collection';
import { useMemo } from 'react';

/**
 * Avatar drawn locally from a name by DiceBear (MIT; the Notionists style is CC0): the same name
 * always gives the same face, so nothing but the name is stored and no network is needed.
 */
export function Avatar({ seed, size = 48 }: { seed: string; size?: number }) {
  const src = useMemo(
    () => createAvatar(notionists, { seed: seed.trim() || 'Ara-Potona' }).toDataUri(),
    [seed],
  );
  return (
    <img
      className="ap-avatar"
      src={src}
      width={size}
      height={size}
      alt=""
      aria-hidden
      draggable={false}
    />
  );
}
