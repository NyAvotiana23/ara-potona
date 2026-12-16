import {
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonToggle,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { imagesOutline } from 'ionicons/icons';
import { useRef, useState } from 'react';
import { isNative } from '@/infrastructure/native';
import { usePinGuard } from '@/modules/security/usePinGuard';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { copyToGallery, GALLERY_MIRROR } from './gallery';
import { settingsRepository } from './settingsRepository';

/** Gallery copy mode and the one-shot "copy everything" (Profile, Android only). */
export function GallerySettings() {
  const mirror = useQuery(() => settingsRepository().get<string | null>(GALLERY_MIRROR, null), []);
  const guard = usePinGuard();
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  // Remounts the toggle when a change is cancelled, so it shows the stored value again.
  const [revision, setRevision] = useState(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const stop = useRef(false);

  if (!isNative) return null;
  const on = !!mirror.data;

  function change(next: boolean) {
    void alert({
      header: t(next ? 'phoneGallery.on.title' : 'phoneGallery.off.title'),
      message: t(next ? 'phoneGallery.on.body' : 'phoneGallery.off.body'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        { text: t(next ? 'phoneGallery.on.confirm' : 'phoneGallery.off.confirm'), role: 'confirm' },
      ],
      onDidDismiss: (e: CustomEvent<{ role?: string }>) => {
        void (async () => {
          // Making files visible asks the PIN; keeping them private never needs it.
          const ok =
            e.detail.role === 'confirm' && (!next || (await guard(true, 'phoneGallery.guard')));
          if (ok) {
            await settingsRepository().set(GALLERY_MIRROR, next ? new Date().toISOString() : null);
            invalidate();
          } else setRevision((r) => r + 1);
        })().catch(reportError);
      },
    });
  }

  async function copyAll() {
    if (!(await guard(true, 'phoneGallery.guard'))) return;
    stop.current = false;
    setProgress({ done: 0, total: 0 });
    try {
      const r = await copyToGallery(
        (done, total) => setProgress({ done, total }),
        () => stop.current,
      );
      void toast({
        message: r.failed
          ? t('phoneGallery.all.partial', { copied: r.copied, failed: r.failed })
          : r.copied
            ? t('phoneGallery.all.done', { copied: r.copied, already: r.already })
            : t('phoneGallery.all.none', { already: r.already }),
        duration: 4000,
      });
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setProgress(null);
    }
  }

  return (
    <IonList inset>
      <IonItem lines="none">
        <IonLabel>
          <h2>{t('phoneGallery.title')}</h2>
        </IonLabel>
      </IonItem>
      <IonItem>
        <IonToggle
          key={revision}
          checked={on}
          disabled={mirror.data === undefined}
          onIonChange={(e) => change(e.detail.checked)}
        >
          <IonLabel className="ion-text-wrap">
            {t('phoneGallery.mirror')}
            <p>{t('phoneGallery.mirror.hint')}</p>
          </IonLabel>
        </IonToggle>
      </IonItem>
      <IonItem
        button
        detail={false}
        lines="none"
        onClick={() => (progress ? (stop.current = true) : void copyAll())}
      >
        <IonIcon slot="start" icon={imagesOutline} aria-hidden />
        <IonLabel className="ion-text-wrap">
          {t('phoneGallery.all')}
          <p>{progress ? t('phoneGallery.all.progress', progress) : t('phoneGallery.all.hint')}</p>
        </IonLabel>
        {progress && (
          <span slot="end" className="ap-link">
            {t('phoneGallery.all.cancel')}
          </span>
        )}
      </IonItem>
    </IonList>
  );
}
