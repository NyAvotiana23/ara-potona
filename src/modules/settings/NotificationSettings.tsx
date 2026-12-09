import { IonIcon, IonItem, IonLabel, IonList, IonToggle, useIonToast } from '@ionic/react';
import {
  alarmOutline,
  notificationsOffOutline,
  paperPlaneOutline,
  timerOutline,
} from 'ionicons/icons';
import {
  exactAlarmsAllowed,
  isNative,
  notificationPermission,
  openExactAlarmSettings,
  requestNotificationPermission,
  testNotification,
} from '@/infrastructure/native';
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
  // Re-read on every invalidate(), which also runs when the app comes back from Settings.
  const status = useQuery(
    async () => ({ permission: await notificationPermission(), exact: await exactAlarmsAllowed() }),
    [],
  );

  async function allow() {
    if (await requestNotificationPermission()) invalidate();
    else void toast({ message: t('notif.denied'), duration: 4000 });
  }

  async function test() {
    try {
      if (!(await requestNotificationPermission())) {
        void toast({ message: t('notif.denied'), duration: 4000 });
        return;
      }
      await testNotification(t('notif.test.title'), t('notif.test.body'));
      void toast({ message: t('notif.test.sent'), duration: 3000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('notif.test.failed'), duration: 4000, color: 'danger' });
    }
  }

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
      {status.data && status.data.permission !== 'granted' && (
        <IonItem lines="none" className="ap-notif-off">
          <IonIcon slot="start" icon={notificationsOffOutline} aria-hidden />
          <IonLabel className="ion-text-wrap">
            {t('notif.off')}
            <p>
              {t(status.data.permission === 'denied' ? 'notif.off.denied' : 'notif.off.prompt')}
            </p>
          </IonLabel>
          {status.data.permission === 'prompt' && (
            <button
              slot="end"
              type="button"
              className="ap-btn ap-btn--tonal"
              onClick={() => void allow()}
            >
              {t('notif.enable')}
            </button>
          )}
        </IonItem>
      )}
      {status.data?.permission === 'granted' && !status.data.exact && (
        <IonItem button detail lines="none" onClick={() => void openExactAlarmSettings()}>
          <IonIcon slot="start" icon={timerOutline} aria-hidden />
          <IonLabel className="ion-text-wrap">
            {t('notif.exact')}
            <p>{t('notif.exact.hint')}</p>
          </IonLabel>
        </IonItem>
      )}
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
      {isNative && (
        <IonItem button detail={false} lines="none" onClick={() => void test()}>
          <IonIcon slot="start" icon={paperPlaneOutline} aria-hidden />
          <IonLabel>{t('notif.test')}</IonLabel>
        </IonItem>
      )}
      <IonItem routerLink="/reminders" detail lines="none">
        <IonIcon slot="start" icon={alarmOutline} aria-hidden />
        <IonLabel>{t('reminders.title')}</IonLabel>
      </IonItem>
    </IonList>
  );
}
