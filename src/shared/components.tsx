import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonFabList,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';
import { add, bookOutline, checkboxOutline, locationOutline } from 'ionicons/icons';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { profileRepository } from '@/modules/settings/profile';
import { Avatar } from '@/shared/Avatar';
import { t } from '@/shared/i18n';
import { useQuery } from '@/shared/useQuery';

/** Standard screen: header + scrollable content. `back` shows a back button to that route. */
export function PageLayout(props: {
  title: string;
  back?: string;
  actions?: ReactNode;
  fab?: ReactNode;
  /** Hides the header avatar, for the profile page it links to. */
  hideMe?: boolean;
  children: ReactNode;
}) {
  const name = useQuery(() => profileRepository().name(), []);
  return (
    <IonPage>
      <IonHeader translucent>
        <IonToolbar>
          {props.back && (
            <IonButtons slot="start">
              <IonBackButton defaultHref={props.back} />
            </IonButtons>
          )}
          <IonTitle>{props.title}</IonTitle>
          <IonButtons slot="end">
            {props.actions}
            {!props.hideMe && (
              <AppLink href="/profile" className="ap-header-me" aria-label={t('tab.profile')}>
                <Avatar seed={name.data ?? ''} size={32} />
              </AppLink>
            )}
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        {props.children}
        {props.fab}
      </IonContent>
    </IonPage>
  );
}

/** Kind, never guilt-inducing empty state (PRD 3.3). */
export function EmptyState(props: {
  icon?: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="ap-empty">
      {props.icon && <IonIcon className="ap-empty__icon" icon={props.icon} aria-hidden />}
      <h2>{props.title}</h2>
      <p>{props.body}</p>
      {props.action}
    </div>
  );
}

/** Quick "add memory" action, reachable from every main section (PRD 3.2). */
/**
 * The + on every main tab: the same three shortcuts everywhere (task, memory, place).
 * `placeHref` lets the map open the new place where the user is looking.
 */
export function QuickAddFab({ placeHref }: { placeHref?: () => string }) {
  const router = useIonRouter();
  return (
    <IonFab slot="fixed" vertical="bottom" horizontal="end">
      <IonFabButton aria-label={t('action.add')}>
        <IonIcon icon={add} aria-hidden />
      </IonFabButton>
      <IonFabList side="top">
        <IonFabButton routerLink="/tasks/new" aria-label={t('tasks.new')}>
          <IonIcon icon={checkboxOutline} aria-hidden />
        </IonFabButton>
        <IonFabButton routerLink="/memories/new" aria-label={t('action.addMemory')}>
          <IonIcon icon={bookOutline} aria-hidden />
        </IonFabButton>
        <IonFabButton
          aria-label={t('places.new')}
          onClick={() => router.push(placeHref?.() ?? '/places/new')}
        >
          <IonIcon icon={locationOutline} aria-hidden />
        </IonFabButton>
      </IonFabList>
    </IonFab>
  );
}

/** Real <a> (long-press, accessibility) that navigates through Ionic's router with its transition. */
export function AppLink({
  href,
  ...rest
}: { href: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const router = useIonRouter();
  return (
    <a
      href={href}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.button !== 0) return;
        e.preventDefault();
        router.push(href);
      }}
      {...rest}
    />
  );
}
