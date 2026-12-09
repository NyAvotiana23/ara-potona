import {
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonToggle,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import {
  archiveOutline,
  chatbubbleEllipsesOutline,
  journalOutline,
  lockClosedOutline,
  pricetagsOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { env } from '@/app/configuration/env';
import { writeZip } from '@/infrastructure/native';
import { usePinGuard } from '@/modules/security/usePinGuard';
import { Avatar } from '@/shared/Avatar';
import { reportError } from '@/shared/errors';
import { QUOTE_ON_HOME } from '@/modules/quotes/quotesRepository';
import { PageLayout } from '@/shared/components';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import type { ThemePreference } from '@/shared/types/models';
import { buildExport } from './exportData';
import { NotificationSettings } from './NotificationSettings';
import { NAME_MAX, profileRepository } from './profile';
import { settingsRepository } from './settingsRepository';
import { useThemeStore } from './themeStore';

export function ProfilePage() {
  const { theme, setTheme } = useThemeStore();
  const quoteOnHome = useQuery(() => settingsRepository().get(QUOTE_ON_HOME, true), []);
  const name = useQuery(() => profileRepository().name(), []);
  const [exporting, setExporting] = useState(false);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const guard = usePinGuard();

  function rename() {
    void alert({
      header: t('profile.name.edit'),
      inputs: [
        {
          name: 'name',
          value: name.data ?? '',
          placeholder: t('welcome.placeholder'),
          attributes: { maxlength: NAME_MAX, autocapitalize: 'words' },
        },
      ],
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.save'),
          handler: (data: { name?: string }) => {
            if (!data.name?.trim()) return false;
            void profileRepository()
              .setName(data.name)
              .then(() => invalidate(), reportError);
          },
        },
      ],
    });
  }

  async function exportData() {
    if (exporting || !(await guard(true))) return;
    setExporting(true);
    try {
      const zip = await buildExport({ name: name.data ?? null, appVersion: env.version });
      await writeZip(zip.name, zip.entries);
      void toast({ message: t('export.done', { name: zip.name }), duration: 5000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('export.failed'), duration: 5000, color: 'danger' });
    } finally {
      setExporting(false);
    }
  }

  return (
    <PageLayout title={t('tab.profile')} hideMe>
      <section className="ap-me">
        <Avatar seed={name.data ?? ''} size={72} />
        <div className="ap-me__text">
          <h1 className="ap-me__name">{name.data ?? t('profile.name.none')}</h1>
          <button type="button" className="ap-link" onClick={rename}>
            {t('profile.name.edit')}
          </button>
        </div>
      </section>
      <IonList inset>
        <IonItem routerLink="/profile/categories" detail>
          <IonIcon slot="start" icon={pricetagsOutline} aria-hidden />
          <IonLabel>{t('profile.categories')}</IonLabel>
        </IonItem>
        <IonItem routerLink="/profile/security" detail>
          <IonIcon slot="start" icon={lockClosedOutline} aria-hidden />
          <IonLabel>{t('security.title')}</IonLabel>
        </IonItem>
        <IonItem routerLink="/quotes" detail>
          <IonIcon slot="start" icon={chatbubbleEllipsesOutline} aria-hidden />
          <IonLabel>{t('quotes.title')}</IonLabel>
        </IonItem>
        <IonItem>
          <IonToggle
            checked={quoteOnHome.data ?? true}
            onIonChange={(e) =>
              void settingsRepository()
                .set(QUOTE_ON_HOME, e.detail.checked)
                .then(() => invalidate())
            }
          >
            {t('quotes.onHome')}
          </IonToggle>
        </IonItem>
        <IonItem routerLink="/reviews" detail>
          <IonIcon slot="start" icon={journalOutline} aria-hidden />
          <IonLabel>{t('reviews.history')}</IonLabel>
        </IonItem>
      </IonList>
      <NotificationSettings />
      <IonList inset>
        <IonItem lines="none">
          <IonLabel>
            <h2>{t('profile.data')}</h2>
          </IonLabel>
        </IonItem>
        <IonItem button detail={false} disabled={exporting} onClick={() => void exportData()}>
          <IonIcon slot="start" icon={archiveOutline} aria-hidden />
          <IonLabel>
            {t('export.title')}
            <p>{t('export.hint')}</p>
          </IonLabel>
          {exporting && <IonSpinner slot="end" name="crescent" aria-label={t('loading')} />}
        </IonItem>
      </IonList>
      <IonList inset>
        <IonItem lines="none">
          <IonLabel>
            <h2>{t('profile.theme')}</h2>
          </IonLabel>
        </IonItem>
        <IonItem lines="none">
          <IonSegment
            value={theme}
            onIonChange={(e) => void setTheme(e.detail.value as ThemePreference)}
            aria-label={t('profile.theme')}
          >
            {(['light', 'dark', 'system'] as const).map((value) => (
              <IonSegmentButton key={value} value={value}>
                <IonLabel>{t(`profile.theme.${value}`)}</IonLabel>
              </IonSegmentButton>
            ))}
          </IonSegment>
        </IonItem>
        <IonItem lines="none">
          <IonLabel>{t('profile.version')}</IonLabel>
          <IonNote slot="end">
            {env.version}
            {env.name === 'development' ? ' (dev)' : ''}
          </IonNote>
        </IonItem>
      </IonList>
    </PageLayout>
  );
}
