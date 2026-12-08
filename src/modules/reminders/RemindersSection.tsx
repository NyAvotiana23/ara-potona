import { IonIcon, IonList } from '@ionic/react';
import { addOutline } from 'ionicons/icons';
import { AppLink } from '@/shared/components';
import { t } from '@/shared/i18n';
import { useQuery } from '@/shared/useQuery';
import { ReminderRow } from './RemindersPage';
import { remindersRepository } from './remindersRepository';

/** Reminders of one memory or task, plus a shortcut to add one (PRD 6.3). */
export function RemindersSection(props: { memoryId?: string; taskId?: string }) {
  const { memoryId, taskId } = props;
  const { data = [] } = useQuery(
    () => remindersRepository().list({ memoryId, taskId }),
    [memoryId, taskId],
  );
  const target = memoryId ? `memory=${memoryId}` : `task=${taskId}`;
  return (
    <section className="ap-group">
      <h3 className="ap-group__label">{t('reminders.title')}</h3>
      {data.length > 0 && (
        <IonList lines="none">
          {data.map((r) => (
            <ReminderRow key={r.id} r={r} />
          ))}
        </IonList>
      )}
      <AppLink href={`/reminders/new?${target}`} className="ap-btn ap-btn--tonal">
        <IonIcon icon={addOutline} aria-hidden />
        {t('reminders.add')}
      </AppLink>
    </section>
  );
}
