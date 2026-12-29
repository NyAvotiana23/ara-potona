import { IonButton, IonIcon } from '@ionic/react';
import { addOutline, locationOutline } from 'ionicons/icons';
import { AppLink, EmptyState, PageLayout } from '@/shared/components';
import { t, tp } from '@/shared/i18n';
import { MediaImage } from '@/shared/MediaImage';
import { useQuery } from '@/shared/useQuery';
import { placesRepository } from './placesRepository';
import placesImg from '@/assets/empty/places.webp';

/** Every place, most important first. Places without GPS live here, not on the map. */
export function PlacesPage() {
  const { data: places = [], loading } = useQuery(() => placesRepository().list(), []);

  return (
    <PageLayout
      title={t('places.title')}
      back="/map"
      actions={
        <IonButton routerLink="/places/new">
          <IonIcon slot="start" icon={addOutline} aria-hidden />
          {t('categories.add')}
        </IonButton>
      }
    >
      {!loading && places.length === 0 ? (
        <EmptyState
          icon={locationOutline}
          image={placesImg}
          title={t('places.empty.title')}
          body={t('places.empty.body')}
          action={
            <IonButton fill="clear" routerLink="/places/new">
              {t('places.new')}
            </IonButton>
          }
        />
      ) : (
        <ul className="ap-catlist">
          {places.map((p) => (
            <li key={p.id}>
              <AppLink href={`/places/${p.id}`} className="ap-catlist__row">
                {p.thumb ? (
                  <MediaImage path={p.thumb} className="ap-placethumb" />
                ) : (
                  <span className="ap-placethumb ap-placethumb--none" aria-hidden>
                    <IonIcon icon={locationOutline} />
                  </span>
                )}
                <span className="ap-catlist__text">
                  <span className="ap-catlist__name">{p.name}</span>
                  <span className="ap-catlist__count">
                    {[tp('memories.count', p.memoryCount), p.address].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {p.latitude === null && (
                  <span className="ap-catlist__system">{t('places.noGps')}</span>
                )}
              </AppLink>
            </li>
          ))}
        </ul>
      )}
    </PageLayout>
  );
}
