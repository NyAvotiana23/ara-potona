import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import {
  addOutline,
  createOutline,
  locationOutline,
  mapOutline,
  trashOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { deleteFiles } from '@/infrastructure/media';
import { useCategories } from '@/modules/categories/useCategories';
import { CategoryChip } from '@/modules/memories/FiltersSheet';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { Timeline } from '@/modules/memories/MemoryViews';
import { AppLink, EmptyState } from '@/shared/components';
import { toLocalDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t, tp } from '@/shared/i18n';
import { MediaImage } from '@/shared/MediaImage';
import { invalidate, useQuery } from '@/shared/useQuery';
import { ImportancePicker } from './PlaceFormPage';
import { placesRepository, type Importance } from './placesRepository';

type Period = 'all' | 'year' | 'last';

function periodFrom(p: Period): string | undefined {
  const now = new Date();
  if (p === 'year') return toLocalDate(new Date(now.getFullYear(), 0, 1));
  if (p === 'last')
    return toLocalDate(new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()));
  return undefined;
}

export function PlaceDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const router = useIonRouter();
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const categories = useCategories();
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [period, setPeriod] = useState<Period>('all');
  const { data: place, loading } = useQuery(() => placesRepository().get(id), [id]);
  const filters = { placeId: id, categoryIds, from: periodFrom(period) };
  const key = JSON.stringify(filters);
  const { data: memories = [] } = useQuery(() => memoriesRepository().list(filters), [key]);
  const { data: photos = [] } = useQuery(() => memoriesRepository().listPhotos(filters), [key]);
  // Only offer the categories that actually happened here.
  const { data: here = [] } = useQuery(() => memoriesRepository().list({ placeId: id }), [id]);
  const usedCategories = categories.list.filter((c) => here.some((m) => m.categoryId === c.id));

  function confirmDelete() {
    if (!place) return;
    void alert({
      header: t('places.delete.title', { name: place.name }),
      message: t('places.delete.body'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.delete'),
          role: 'destructive',
          handler: () => {
            void placesRepository()
              .remove(place.id)
              .then(async (cover) => {
                if (cover) await deleteFiles([cover]);
                invalidate();
                router.goBack();
              })
              .catch((error: unknown) => {
                reportError(error);
                void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
              });
          },
        },
      ],
    });
  }

  async function setImportance(importance: Importance) {
    if (!place) return;
    try {
      await placesRepository().update(place.id, { ...place, importance });
      invalidate();
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  const hasGps = place && place.latitude !== null;

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/places" text="" />
          </IonButtons>
          {place && (
            <IonButtons slot="end">
              <IonButton routerLink={`/places/${id}/edit`} aria-label={t('action.edit')}>
                <IonIcon slot="icon-only" icon={createOutline} />
              </IonButton>
              <IonButton onClick={confirmDelete} aria-label={t('action.delete')}>
                <IonIcon slot="icon-only" icon={trashOutline} />
              </IonButton>
            </IonButtons>
          )}
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {!place ? (
          loading ? null : (
            <EmptyState
              icon={locationOutline}
              title={t('places.notFound.title')}
              body={t('places.notFound.body')}
            />
          )
        ) : (
          <article className="ap-detail">
            {place.coverMediaPath && (
              <div className="ap-place__cover">
                <MediaImage path={place.coverMediaPath} />
              </div>
            )}
            <div className="ap-detail__body">
              <h1 className="ap-detail__title ap-detail__title--flush">{place.name}</h1>
              {place.address && <p className="ap-detail__when">{place.address}</p>}
              <div className="ap-place__facts">
                <span>{tp('memories.count', place.memoryCount)}</span>
                {hasGps ? (
                  <AppLink href={`/map?place=${place.id}`} className="ap-link">
                    <IonIcon icon={mapOutline} aria-hidden />
                    {t('places.showOnMap')}
                  </AppLink>
                ) : (
                  <AppLink href={`/places/${id}/edit`} className="ap-link">
                    {t('places.addGps')}
                  </AppLink>
                )}
              </div>
              <div className="ap-group--list ap-place__importance">
                <ImportancePicker
                  value={place.importance}
                  onChange={(v) => void setImportance(v)}
                />
              </div>
              <AppLink
                href={`/memories/new?place=${place.id}`}
                className="ap-btn ap-btn--tonal ap-place__add"
              >
                <IonIcon icon={addOutline} aria-hidden />
                {t('places.addMemory')}
              </AppLink>
              {place.description && <p className="ap-detail__text">{place.description}</p>}
            </div>

            {place.memoryCount > 0 && (
              <div className="ap-place__filters">
                <div className="ap-chips ap-chips--scroll">
                  {(['all', 'year', 'last'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="ap-chip"
                      aria-pressed={period === p}
                      onClick={() => setPeriod(p)}
                    >
                      {t(`places.period.${p}`)}
                    </button>
                  ))}
                  {usedCategories.length > 1 && <span className="ap-chips__sep" aria-hidden />}
                  {usedCategories.length > 1 &&
                    usedCategories.map((c) => (
                      <CategoryChip
                        key={c.id}
                        category={c}
                        selected={categoryIds.includes(c.id)}
                        onToggle={() =>
                          setCategoryIds((l) =>
                            l.includes(c.id) ? l.filter((x) => x !== c.id) : [...l, c.id],
                          )
                        }
                      />
                    ))}
                </div>
              </div>
            )}

            {photos.length > 0 && (
              <div className="ap-place__photos">
                {photos.slice(0, 12).map((p) => (
                  <AppLink
                    key={p.mediaId}
                    href={`/memories/${p.memoryId}`}
                    className="ap-gallery__cell"
                  >
                    <MediaImage path={p.thumbnailPath ?? p.filePath} />
                  </AppLink>
                ))}
              </div>
            )}

            {place.memoryCount === 0 ? (
              <EmptyState
                title={t('places.memories.empty.title')}
                body={t('places.memories.empty.body')}
              />
            ) : memories.length === 0 ? (
              <EmptyState title={t('memories.noResults.title')} body={t('places.noResults.body')} />
            ) : (
              <Timeline items={memories} categories={categories.byId} />
            )}
          </article>
        )}
      </IonContent>
    </IonPage>
  );
}
