import { Blobatar } from '@blobatar/react';
import 'blobatar/motion.css';

/**
 * Avatar drawn locally from a name by Blobatar (MIT, © 2026 Alain): the same name always gives
 * the same face, so nothing but the name is stored and no network is needed. Never use the
 * optional blobatar.dev HTTP API. Always animated (inline SVG; static under reduced motion): there
 * is only ever one avatar per screen, and touch has no hover.
 */
export function Avatar({ seed, size = 48 }: { seed: string; size?: number }) {
  return (
    <Blobatar
      className="ap-avatar"
      name={seed.trim() || 'Ara-Potona'}
      size={size}
      animate="always"
      aria-hidden
    />
  );
}
