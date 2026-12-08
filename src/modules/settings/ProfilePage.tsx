import {
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonToggle,
} from '@ionic/react';
import {
  chatbubbleEllipsesOutline,
  journalOutline,
  lockClosedOutline,
  pricetagsOutline,
} from 'ionicons/icons';
import { env } from '@/app/configuration/env';
import { QUOTE_ON_HOME } from '@/modules/quotes/quotesRepository';
import { PageLayout } from '@/shared/components';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import type { ThemePreference } from '@/shared/types/models';
import { NotificationSettings } from './NotificationSettings';
import { settingsRepository } from './settingsRepository';
import { useThemeStore } from './themeStore';

export function ProfilePage() {
  const { theme, setTheme } = useThemeStore();
  const quoteOnHome = useQuery(() => settingsRepository().get(QUOTE_ON_HOME, true), []);

  return (
    <PageLayout title={t('tab.profile')}>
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
