import { IonIcon, useIonToast } from '@ionic/react';
import {
  addOutline,
  checkboxOutline,
  chatbubbleEllipsesOutline,
  heart,
  locationOutline,
  notificationsOutline,
  refreshOutline,
  sparklesOutline,
  sunnyOutline,
} from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { notificationPermission, requestNotificationPermission } from '@/infrastructure/native';
import { useCategories } from '@/modules/categories/useCategories';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { memoryHeadline, Timeline } from '@/modules/memories/MemoryViews';
import { QuoteActions, QuoteBody } from '@/modules/quotes/QuotesPage';
import { QUOTE_ON_HOME, quotesRepository } from '@/modules/quotes/quotesRepository';
import { profileRepository } from '@/modules/settings/profile';
import { settingsRepository } from '@/modules/settings/settingsRepository';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import { QuickAddFab, AppLink, EmptyState, PageLayout } from '@/shared/components';
import {
  formatLongDate,
  formatShortDate,
  formatShortDateTime,
  isOverdue,
  toLocalDate,
} from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t, tp } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import homeImg from '@/assets/empty/home.webp';

/** Dashboard (ROADMAP 4.1): the day at a glance, the quote, recent and favourite memories. */
export function HomePage() {
  const today = toLocalDate(new Date());
  const [toast] = useIonToast();
  const categories = useCategories();
  // Re-checked every minute: with a short frequency the quote changes while the app is open.
  const [minute, setMinute] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setMinute((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const quote = useQuery(
    async () =>
      (await settingsRepository().get(QUOTE_ON_HOME, true)) ? quotesRepository().current() : null,
    [today, minute],
  );

  async function nextQuote() {
    try {
      await quotesRepository().next();
      invalidate();
    } catch (error) {
      reportError(error);
    }
  }
  const recent = useQuery(() => memoriesRepository().list({}, 5), []);
  const favorites = useQuery(() => memoriesRepository().list({ favoritesOnly: true }, 6), []);
  const todayCount = useQuery(
    async () => (await memoriesRepository().days({ from: today, to: today }))[0]?.count ?? 0,
    [today],
  );
  const tasks = useQuery(() => tasksRepository().important(today), [today]);
  const name = useQuery(() => profileRepository().name(), []);
  const askNotif = useQuery(async () => {
    const dismissed = await settingsRepository().get('notif.asked', false);
    return !dismissed && (await notificationPermission()) === 'prompt';
  }, []);

  async function enableNotifications(enable: boolean) {
    await settingsRepository().set('notif.asked', true);
    if (enable) {
      // invalidate() below re-plans notifications (NotificationRouter).
      if (!(await requestNotificationPermission()))
        void toast({ message: t('notif.denied'), duration: 4000 });
    }
    invalidate();
  }

  const empty = recent.data?.length === 0;
  const hour = new Date().getHours();

  return (
    <PageLayout title={t('app.name')} fab={<QuickAddFab />}>
      <div className="ap-home">
        <header className="ap-home__hello">
          <h1>
            {t(hour >= 18 ? 'home.hello.evening' : 'home.hello.day')}
            {name.data ? `, ${name.data}` : ''}
          </h1>
          <p>
            <AppLink href="/day/today" className="ap-link">
              {formatLongDate(today)}
            </AppLink>
            {todayCount.data ? ` · ${tp('home.today', todayCount.data)}` : ''}
          </p>
        </header>

        {quote.data && (
          <section className="ap-card ap-quote ap-quote--hero" aria-label={t('home.quote')}>
            <QuoteBody quote={quote.data} />
            <span className="ap-quote__row">
              <AppLink href="/quotes" className="ap-link">
                {t('quotes.title')}
              </AppLink>
              <span className="ap-quote__tools">
                <button
                  type="button"
                  className="ap-iconbtn"
                  aria-label={t('quotes.next')}
                  onClick={() => void nextQuote()}
                >
                  <IonIcon icon={refreshOutline} aria-hidden />
                </button>
                <QuoteActions quote={quote.data} />
              </span>
            </span>
          </section>
        )}

        {askNotif.data && (
          <section className="ap-card ap-nudge">
            <IonIcon icon={notificationsOutline} className="ap-nudge__icon" aria-hidden />
            <p>{t('notif.ask')}</p>
            <span className="ap-nudge__actions">
              <button
                type="button"
                className="ap-link"
                onClick={() => void enableNotifications(false)}
              >
                {t('notif.later')}
              </button>
              <button
                type="button"
                className="ap-btn ap-btn--tonal"
                onClick={() => void enableNotifications(true)}
              >
                {t('notif.enable')}
              </button>
            </span>
          </section>
        )}

        <nav className="ap-shortcuts" aria-label={t('home.shortcuts')}>
          <AppLink href="/memories/new" className="ap-shortcut">
            <IonIcon icon={addOutline} aria-hidden />
            {t('home.shortcut.memory')}
          </AppLink>
          <AppLink href="/day/today" className="ap-shortcut">
            <IonIcon icon={sparklesOutline} aria-hidden />
            {t('home.shortcut.review')}
          </AppLink>
          <AppLink href="/places/new" className="ap-shortcut">
            <IonIcon icon={locationOutline} aria-hidden />
            {t('home.shortcut.place')}
          </AppLink>
          <AppLink href="/quotes" className="ap-shortcut">
            <IonIcon icon={chatbubbleEllipsesOutline} aria-hidden />
            {t('home.shortcut.quotes')}
          </AppLink>
        </nav>

        {(tasks.data?.length ?? 0) > 0 && (
          <section className="ap-home__block">
            <h2 className="ap-home__h">{t('home.tasks')}</h2>
            <ul className="ap-card ap-tasklist">
              {tasks.data!.map((task) => (
                <li key={task.id}>
                  <AppLink href={`/tasks/${task.id}`} className="ap-tasklist__row">
                    <IonIcon icon={checkboxOutline} aria-hidden />
                    <span>{task.title}</span>
                    {task.dueDate && (
                      <span className="ap-tasklist__due" data-late={isOverdue(task.dueDate)}>
                        {formatShortDateTime(task.dueDate)}
                      </span>
                    )}
                  </AppLink>
                </li>
              ))}
            </ul>
          </section>
        )}

        {(favorites.data?.length ?? 0) > 0 && (
          <section className="ap-home__block">
            <h2 className="ap-home__h">{t('memories.view.favorites')}</h2>
            <ul className="ap-favs">
              {favorites.data!.map((m) => (
                <li key={m.id}>
                  <AppLink href={`/memories/${m.id}`} className="ap-favs__card">
                    <IonIcon icon={heart} className="ap-fav-on" aria-hidden />
                    <span className="ap-favs__title">
                      {memoryHeadline(m, categories.byId.get(m.categoryId)?.name)}
                    </span>
                    <span className="ap-favs__date">{formatShortDate(m.localDate)}</span>
                  </AppLink>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {empty ? (
        <EmptyState
          icon={sunnyOutline}
          image={homeImg}
          title={t('home.empty.title')}
          body={t('home.empty.body')}
        />
      ) : (
        (recent.data?.length ?? 0) > 0 && (
          <section className="ap-home__block">
            <h2 className="ap-home__h ap-home__pad">{t('home.recent')}</h2>
            <Timeline items={recent.data!} categories={categories.byId} linkDays />
          </section>
        )
      )}
    </PageLayout>
  );
}
