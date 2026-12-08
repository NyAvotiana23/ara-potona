import { secureStore } from '@/infrastructure/native';
import { t, tp } from '@/shared/i18n';
import { lockService, type Check } from './lockService';

export const lock = lockService(secureStore);

/** Message for a refused attempt, with the wait when there is one. */
export function refusal(check: Check, wrong = t('lock.wrong')): string {
  if (check.ok) return '';
  if (!check.waitMs) return wrong;
  const seconds = Math.ceil(check.waitMs / 1000);
  return seconds < 60 ? tp('lock.wait.s', seconds) : tp('lock.wait.min', Math.ceil(seconds / 60));
}
