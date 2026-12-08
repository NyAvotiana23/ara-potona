import { IonIcon, IonItem, IonLabel, IonList, IonToggle, useIonToast } from '@ionic/react';
import { alarmOutline } from 'ionicons/icons';
import { requestNotificationPermission } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import type { NotificationKind } from '@/shared/types/models';
import { invalidate, useQuery } from '@/shared/useQuery';
import { DEFAULT_TIMES, notificationsRepository } from './dailyNotifications';

const KINDS: NotificationKind[] = ['daily_review', 'quote', 'memory_anniversary', 'task', 'memory'];

/** Each notification type on/off, with its hour when it has one (PRD 4.6). */
export function NotificationSettings() {
  const [toast] = useIonToast();
  const { data } = useQuery(
    () => Promise.all(KINDS.map((k) => notificationsRepository().get(k))),
    [],
  );

  async function save(kind: NotificationKind, isEnabled: boolean, time: string | null) {
    try {
      await notificationsRepository().set(kind, isEnabled, time);
      invalidate();
      // Asked after saving: an unanswered prompt must never hold the setting back.
      if (isEnabled && !(await requestNotificationPermission())) {
        void toast({ message: t('notif.denied'), duration: 4000 });
      } else if (isEnabled) invalidate(); // re-plan now that notifications are allowed
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  return (
    <IonList inset>
      <IonItem lines="none">
        <IonLabel>
          <h2>{t('profile.notifications')}</h2>
        </IonLabel>
      </IonItem>
      {data?.map((p) => {
        const time = DEFAULT_TIMES[p.kind] ? (p.time ?? DEFAULT_TIMES[p.kind]!) : null;
        return (
          <IonItem key={p.kind} lines="none">
            <IonToggle
              checked={p.isEnabled}
              onIonChange={(e) => void save(p.kind, e.detail.checked, time)}
            >
              {t(`notif.kind.${p.kind}`)}
            </IonToggle>
            {time && (
              <input
                slot="end"
                type="time"
                className="ap-input ap-input--time"
                value={time}
                disabled={!p.isEnabled}
                aria-label={t('notif.time', { name: t(`notif.kind.${p.kind}`) })}
                onChange={(e) => e.target.value && void save(p.kind, true, e.target.value)}
              />
            )}
          </IonItem>
        );
      })}
      <IonItem routerLink="/reminders" detail lines="none">
        <IonIcon slot="start" icon={alarmOutline} aria-hidden />
        <IonLabel>{t('reminders.title')}</IonLabel>
      </IonItem>
    </IonList>
  );
}
