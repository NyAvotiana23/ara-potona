import { IonSpinner } from '@ionic/react';
import { cloudOfflineOutline } from 'ionicons/icons';
import { useEffect, useState, type ReactNode } from 'react';
import { openCapacitorDb } from '@/infrastructure/database/capacitorDb';
import { setDb } from '@/infrastructure/database/db';
import { migrate } from '@/infrastructure/database/migrations';
import { ensureMediaFolders, ensureNotificationChannel } from '@/infrastructure/native';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { quotesRepository } from '@/modules/quotes/quotesRepository';
import { reviewsRepository } from '@/modules/reviews/reviewsRepository';
import { notificationsRepository } from '@/modules/settings/dailyNotifications';
import { LOCALE_SETTING, settingsRepository } from '@/modules/settings/settingsRepository';
import { useThemeStore } from '@/modules/settings/themeStore';
import { EmptyState } from '@/shared/components';
import { AppError, reportError } from '@/shared/errors';
import { setLocale, t } from '@/shared/i18n';
import { toLocalDate, toLocalTime } from '@/shared/dates';

async function bootstrap(): Promise<void> {
  try {
    const db = await openCapacitorDb();
    await migrate(db);
    setDb(db);
    // Before anything is named: system categories and the notification channel use it.
    setLocale(await settingsRepository(db).get(LOCALE_SETTING, 'fr'));
    await categoriesRepository(db).ensureSystem();
  } catch (cause) {
    throw new AppError('db_init', 'Database bootstrap failed', { cause });
  }
  await useThemeStore.getState().load();
  // Non-critical: never block startup on these.
  const results = await Promise.allSettled([
    ensureMediaFolders(),
    ensureNotificationChannel(), // NotificationRouter plans notifications once rendered.
    quotesRepository().ensureCore(),
    catchUpReviews(),
  ]);
  for (const r of results) if (r.status === 'rejected') reportError(r.reason);
}

/** Builds reviews the 19:00 job may have missed (PRD 4.3.3). Idempotent. */
async function catchUpReviews(): Promise<void> {
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const pref = await notificationsRepository().get('daily_review');
  const due = toLocalTime(now) >= (pref.time ?? '19:00');
  await reviewsRepository().catchUp(toLocalDate(now), toLocalDate(yesterday), due);
}

let started: Promise<void> | null = null; // survives StrictMode double effects

/** Opens SQLite, runs migrations and loads preferences before rendering the app. */
export function Bootstrap({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    started ??= bootstrap();
    started.then(
      () => setState('ready'),
      (error: unknown) => {
        reportError(error);
        setState('failed');
      },
    );
  }, []);

  if (state === 'ready') return children;
  if (state === 'failed') {
    return <EmptyState icon={cloudOfflineOutline} title={t('error.title')} body={t('error.db')} />;
  }
  return (
    <div className="ap-empty" aria-busy="true">
      <IonSpinner name="crescent" aria-label={t('loading')} />
    </div>
  );
}
