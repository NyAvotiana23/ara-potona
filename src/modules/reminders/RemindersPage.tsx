import { IonFab, IonFabButton, IonIcon, IonItem, IonLabel, IonList, IonToggle } from '@ionic/react';
import { add, alarmOutline } from 'ionicons/icons';
import { EmptyState, PageLayout } from '@/shared/components';
import { formatShortDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { isPast, remindersRepository, WEEK, type ReminderItem } from './remindersRepository';
import remindersImg from '@/assets/empty/reminders.webp';

/** "Chaque jour à 08:00", "lun., mer. à 08:00", "12 déc. à 08:00". */
function describeReminder(r: ReminderItem): string {
  const time = r.fireAt.slice(11, 16);
  const date = r.fireAt.slice(0, 10);
  switch (r.repeat.kind) {
    case 'none':
      return t('reminders.at', { when: formatShortDate(date), time });
    case 'daily':
      return t('reminders.at', { when: t('reminders.repeat.daily'), time });
    case 'monthly':
      return t('reminders.at', {
        when: t('reminders.monthlyOn', { day: Number(date.slice(8)) }),
        time,
      });
    case 'weekly': {
      const days = r.repeat.days;
      const when =
        days.length === 7
          ? t('reminders.repeat.daily')
          : WEEK.filter((d) => days.includes(d))
              .map((d) => t(`reminders.day.${d}`))
              .join(', ');
      return t('reminders.at', { when, time });
    }
  }
}

async function toggleReminder(r: ReminderItem, on: boolean) {
  try {
    await remindersRepository().setEnabled(r.id, on);
  } catch (error) {
    reportError(error);
  }
  invalidate();
}

/** One reminder: label, when, on/off. Shared by the list and the memory/task screens. */
export function ReminderRow({ r }: { r: ReminderItem }) {
  const past = isPast(r);
  return (
    <IonItem routerLink={`/reminders/${r.id}`} detail={false}>
      <IonIcon slot="start" icon={alarmOutline} aria-hidden />
      <IonLabel>
        <h3>{r.title}</h3>
        <p>
          {describeReminder(r)}
          {past ? ` · ${t('reminders.past')}` : r.taskDone ? ` · ${t('reminders.taskDone')}` : ''}
        </p>
      </IonLabel>
      {!past && (
        <IonToggle
          slot="end"
          checked={r.isEnabled}
          aria-label={t('reminders.enable', { name: r.title })}
          onClick={(e) => e.stopPropagation()}
          onIonChange={(e) => void toggleReminder(r, e.detail.checked)}
        />
      )}
    </IonItem>
  );
}

/** All custom reminders (PRD 4.6). */
export function RemindersPage() {
  const { data = [], loading } = useQuery(() => remindersRepository().list(), []);
  return (
    <PageLayout
      title={t('reminders.title')}
      back="/profile"
      fab={
        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton routerLink="/reminders/new" aria-label={t('reminders.add')}>
            <IonIcon icon={add} aria-hidden />
          </IonFabButton>
        </IonFab>
      }
    >
      {data.length === 0 ? (
        loading ? null : (
          <EmptyState
            icon={alarmOutline}
            image={remindersImg}
            title={t('reminders.empty.title')}
            body={t('reminders.empty.body')}
          />
        )
      ) : (
        <IonList inset>
          {data.map((r) => (
            <ReminderRow key={r.id} r={r} />
          ))}
        </IonList>
      )}
    </PageLayout>
  );
}
