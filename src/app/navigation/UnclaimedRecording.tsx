import { useIonAlert, useIonRouter } from '@ionic/react';
import { useEffect } from 'react';
import { isNative, Recorder } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';

/**
 * At launch (after unlocking): a voice note stopped from its notification while the app was
 * closed has no memory yet. Offer it; "Plus tard" keeps the file and asks again next time.
 */
export function UnclaimedRecording() {
  const [alert] = useIonAlert();
  const router = useIonRouter();

  useEffect(() => {
    if (!isNative) return;
    Recorder.unclaimed()
      .then(({ take }) => {
        if (!take) return;
        void alert({
          header: t('audio.unclaimed.title'),
          message: t('audio.unclaimed.body'),
          buttons: [
            { text: t('audio.unclaimed.later'), role: 'cancel' },
            {
              text: t('audio.unclaimed.use'),
              handler: () => router.push('/memories/new?recording=1'),
            },
          ],
        });
      })
      .catch(reportError);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per launch
  }, []);

  return null;
}
