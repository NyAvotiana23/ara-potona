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
  useIonLoading,
  useIonToast,
} from '@ionic/react';
import {
  archiveOutline,
  calendarOutline,
  bookOutline,
  chatbubbleEllipsesOutline,
  downloadOutline,
  journalOutline,
  lockClosedOutline,
  micOffOutline,
  pricetagsOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { categoriesRepository } from '@/modules/categories/categoriesRepository';
import { env } from '@/app/configuration/env';
import { printHtml, transcriber, writeZip } from '@/infrastructure/native';
import { megabytes } from '@/modules/memories/Transcript';
import { usePinGuard } from '@/modules/security/usePinGuard';
import { Avatar } from '@/shared/Avatar';
import { reportError } from '@/shared/errors';
import { QUOTE_ON_HOME } from '@/modules/quotes/quotesRepository';
import { PageLayout } from '@/shared/components';
import { formatLongDate, toLocalDate } from '@/shared/dates';
import { getLocale, LOCALES, t, tp, type Locale } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import type { ThemePreference } from '@/shared/types/models';
import { buildAlbum } from './album';
import { CHECKSUMS_FILE, previewImport } from './backup';
import { buildExport } from './exportData';
import { discardBackup, pickBackup, restoreBackup } from './importData';
import { GallerySettings } from './GallerySettings';
import { NotificationSettings } from './NotificationSettings';
import { NAME_MAX, profileRepository } from './profile';
import { LOCALE_SETTING, settingsRepository } from './settingsRepository';
import { useThemeStore } from './themeStore';

export function ProfilePage() {
  const { theme, setTheme } = useThemeStore();
  const quoteOnHome = useQuery(() => settingsRepository().get(QUOTE_ON_HOME, true), []);
  const name = useQuery(() => profileRepository().name(), []);
  const model = useQuery(() => transcriber.status(), []);
  const [busy, setBusy] = useState<'export' | 'album' | 'import' | null>(null);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const [loading, stopLoading] = useIonLoading();
  const guard = usePinGuard();

  async function changeLanguage(next: Locale) {
    const prev = getLocale();
    if (next === prev) return;
    try {
      await categoriesRepository().relabelSystem(prev, next);
      await settingsRepository().set(LOCALE_SETTING, next);
      // Every screen, date format and planned notification picks the language up on restart.
      window.location.reload();
    } catch (error) {
      reportError(error);
    }
  }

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

  async function exportData(period?: { from: string; to: string }) {
    if (busy || !(await guard(true))) return;
    setBusy('export');
    try {
      const zip = await buildExport(
        { name: name.data ?? null, appVersion: env.version },
        undefined,
        undefined,
        period,
      );
      await writeZip(zip.name, zip.entries, zip.name.replace(/\.zip$/, `/${CHECKSUMS_FILE}`));
      void toast({ message: t('export.done', { name: zip.name }), duration: 9000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('export.failed'), duration: 5000, color: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  async function makeAlbum(period: { from: string; to: string }) {
    if (busy || !(await guard(true))) return;
    setBusy('album');
    try {
      const album = await buildAlbum(period, name.data ?? null);
      if (!album.count) {
        void toast({ message: t('album.empty'), duration: 4000 });
        return;
      }
      await printHtml(album.html, `ara-potona-${period.from}-au-${period.to}`);
    } catch (error) {
      reportError(error);
      void toast({ message: t('export.failed'), duration: 5000, color: 'danger' });
    } finally {
      setBusy(null);
    }
  }

  function askPeriod(header: string, then: (period: { from: string; to: string }) => void) {
    const today = toLocalDate(new Date());
    void alert({
      header,
      message: t('export.period.hint'),
      inputs: [
        { name: 'from', type: 'date', value: `${today.slice(0, 4)}-01-01`, max: today },
        { name: 'to', type: 'date', value: today, max: today },
      ],
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('export.period.go'),
          handler: (d: { from?: string; to?: string }) => {
            if (!d.from || !d.to || d.from > d.to) return false;
            then({ from: d.from, to: d.to });
          },
        },
      ],
    });
  }

  async function importData() {
    if (busy) return;
    setBusy('import');
    try {
      const picked = await pickBackup();
      if (!picked) return;
      if (typeof picked === 'string') {
        void toast({ message: t(`import.${picked}`), duration: 6000, color: 'danger' });
        return;
      }
      const s = await previewImport(picked.backup);
      const confirmed = await new Promise<boolean>((resolve) => {
        void alert({
          header: t('import.confirm.title'),
          message: t('import.confirm.body', {
            date: formatLongDate(toLocalDate(new Date(picked.backup.exportedAt))),
            memories: tp('import.memories', s.memories),
            fresh: s.newMemories,
            places: s.places,
            tasks: s.tasks,
          }),
          backdropDismiss: false,
          buttons: [
            { text: t('action.cancel'), role: 'cancel', handler: () => resolve(false) },
            { text: t('import.confirm.go'), handler: () => resolve(true) },
          ],
        });
      });
      if (!confirmed) {
        await discardBackup(picked.dir);
        return;
      }
      // ponytail: modal while the import transaction runs, so no other write lands inside it
      // (db.ts serialises only transaction() calls on the single connection).
      await loading({ message: t('import.running'), backdropDismiss: false });
      const added = await restoreBackup(picked).finally(() => void stopLoading());
      invalidate();
      void toast({ message: tp('import.done', added), duration: 5000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('import.failed'), duration: 6000, color: 'danger' });
    } finally {
      setBusy(null);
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
      <GallerySettings />
      <IonList inset>
        <IonItem lines="none">
          <IonLabel>
            <h2>{t('profile.data')}</h2>
          </IonLabel>
        </IonItem>
        <IonItem button detail={false} disabled={!!busy} onClick={() => void exportData()}>
          <IonIcon slot="start" icon={archiveOutline} aria-hidden />
          <IonLabel>
            {t('export.title')}
            <p>{t('export.hint')}</p>
          </IonLabel>
          {busy === 'export' && <IonSpinner slot="end" name="crescent" aria-label={t('loading')} />}
        </IonItem>
        <IonItem
          button
          detail={false}
          disabled={!!busy}
          onClick={() => askPeriod(t('export.period'), (p) => void exportData(p))}
        >
          <IonIcon slot="start" icon={calendarOutline} aria-hidden />
          <IonLabel>
            {t('export.period')}
            <p>{t('export.period.short')}</p>
          </IonLabel>
        </IonItem>
        <IonItem
          button
          detail={false}
          disabled={!!busy}
          onClick={() => askPeriod(t('album.action'), (p) => void makeAlbum(p))}
        >
          <IonIcon slot="start" icon={bookOutline} aria-hidden />
          <IonLabel>
            {t('album.action')}
            <p>{t('album.hint')}</p>
          </IonLabel>
          {busy === 'album' && <IonSpinner slot="end" name="crescent" aria-label={t('loading')} />}
        </IonItem>
        <IonItem button detail={false} disabled={!!busy} onClick={() => void importData()}>
          <IonIcon slot="start" icon={downloadOutline} aria-hidden />
          <IonLabel>
            {t('import.title')}
            <p>{t('import.hint')}</p>
          </IonLabel>
          {busy === 'import' && <IonSpinner slot="end" name="crescent" aria-label={t('loading')} />}
        </IonItem>
        {model.data?.installed && (
          <IonItem
            button
            detail={false}
            onClick={() => void transcriber.remove().then(() => invalidate(), reportError)}
          >
            <IonIcon slot="start" icon={micOffOutline} aria-hidden />
            <IonLabel>
              {t('transcript.model.remove')}
              <p>{t('transcript.model.removeHint', { size: megabytes(model.data.bytes) })}</p>
            </IonLabel>
          </IonItem>
        )}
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
          <IonLabel>
            <h2>{t('profile.language')}</h2>
          </IonLabel>
        </IonItem>
        <IonItem lines="none">
          <IonSegment
            value={getLocale()}
            onIonChange={(e) => void changeLanguage(e.detail.value as Locale)}
            aria-label={t('profile.language')}
          >
            {LOCALES.map((value) => (
              <IonSegmentButton key={value} value={value} lang={value}>
                <IonLabel>{t(`profile.language.${value}`)}</IonLabel>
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
