import { App } from '@capacitor/app';
import { useIonRouter } from '@ionic/react';
import { useEffect } from 'react';
import { onNotificationTap } from '@/infrastructure/native';
import { syncNotifications } from '@/modules/settings/dailyNotifications';
import { invalidate, useQuery } from '@/shared/useQuery';

/**
 * Opens the screen a notification points to. Re-plans every notification after each write
 * (`invalidate()`: a reminder, task or memory changed) and on every return to the app (timezone
 * or clock may have changed; a new local day means a new quote of the day).
 */
export function NotificationRouter() {
  const router = useIonRouter();
  useQuery(() => syncNotifications(), []);

  useEffect(() => {
    const off = onNotificationTap((route) => router.push(route));
    const resume = App.addListener('resume', () => {
      invalidate();
    });
    return () => {
      off();
      void resume.then((h) => h.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
