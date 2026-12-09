import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonPage,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import {
  addOutline,
  checkmarkCircle,
  closeOutline,
  createOutline,
  downloadOutline,
  ellipseOutline,
  documentTextOutline,
  heart,
  heartOutline,
  locationOutline,
  trashOutline,
} from 'ionicons/icons';
import { useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { deleteFiles } from '@/infrastructure/media';
import { CategoryIcon, catStyle } from '@/modules/categories/CategoryIcon';
import { useCategories } from '@/modules/categories/useCategories';
import { placesRepository } from '@/modules/places/placesRepository';
import { AppLink, EmptyState } from '@/shared/components';
import { formatLongDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { MediaImage, MediaVideo } from '@/shared/MediaImage';
import type { Media } from '@/shared/types/models';
import { invalidate, useQuery } from '@/shared/useQuery';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import { memoriesRepository } from './memoriesRepository';
import { RemindersSection } from '@/modules/reminders/RemindersSection';
import { AudioClip } from './Audio';
import { memoryHeadline } from './MemoryViews';
import { useSaveToDevice } from './useSaveToDevice';

export function MemoryDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const router = useIonRouter();
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const { byId } = useCategories();
  const { data: memory, loading } = useQuery(() => memoriesRepository().get(id), [id]);
  const { data: place } = useQuery(
    () => (memory?.placeId ? placesRepository().get(memory.placeId) : Promise.resolve(null)),
    [memory?.placeId],
  );
  const { data: tasks = [] } = useQuery(() => tasksRepository().forMemory(id), [id]);
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const [slide, setSlide] = useState(0);

  const category = memory ? byId.get(memory.categoryId) : undefined;
  const photos = memory?.media.filter((m) => m.type === 'photo') ?? [];
  // Hero order: photos first, then videos, as in the form.
  const visuals = [...photos, ...(memory?.media.filter((m) => m.type === 'video') ?? [])];
  const saveToDevice = useSaveToDevice();
  const audios = memory?.media.filter((m) => m.type === 'audio') ?? [];

  async function toggleFavorite() {
    if (!memory) return;
    await memoriesRepository().setFavorite(memory.id, !memory.isFavorite);
    invalidate();
  }

  function confirmDelete() {
    void alert({
      header: t('detail.delete.title'),
      message: t('detail.delete.body'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.delete'),
          role: 'destructive',
          cssClass: 'ap-alert-danger',
          handler: () => {
            void (async () => {
              try {
                await deleteFiles(await memoriesRepository().remove(id));
                invalidate();
                router.goBack();
                void toast({ message: t('detail.deleted'), duration: 2000 });
              } catch (error) {
                reportError(error);
                void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
              }
            })();
          },
        },
      ],
    });
  }

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/memories" text="" />
          </IonButtons>
          {memory && (
            <IonButtons slot="end">
              <IonButton
                onClick={() => void toggleFavorite()}
                aria-pressed={memory.isFavorite}
                aria-label={t(memory.isFavorite ? 'detail.favorite.remove' : 'detail.favorite.add')}
                className={memory.isFavorite ? 'ap-fav-on' : undefined}
              >
                <IonIcon slot="icon-only" icon={memory.isFavorite ? heart : heartOutline} />
              </IonButton>
              {memory.media.length > 0 && (
                <IonButton
                  onClick={() =>
                    void saveToDevice(
                      memory.media.map((m) => ({ ...m, localDate: memory.localDate })),
                    )
                  }
                  aria-label={t('deviceSave.memory')}
                >
                  <IonIcon slot="icon-only" icon={downloadOutline} />
                </IonButton>
              )}
              <IonButton routerLink={`/memories/${id}/edit`} aria-label={t('action.edit')}>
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
        {!memory ? (
          loading ? null : (
            <EmptyState
              icon={documentTextOutline}
              title={t('detail.notFound.title')}
              body={t('detail.notFound.body')}
            />
          )
        ) : (
          <article className="ap-detail" style={catStyle(category?.color ?? '#888')}>
            {visuals.length > 0 && (
              <div className="ap-hero">
                <div
                  className="ap-hero__track"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    setSlide(Math.round(el.scrollLeft / el.clientWidth));
                  }}
                >
                  {visuals.map((p, i) =>
                    p.type === 'video' ? (
                      <div key={p.id} className="ap-hero__slide ap-hero__slide--video">
                        <MediaVideo
                          path={p.filePath}
                          mimeType={p.mimeType}
                          poster={p.thumbnailPath}
                          label={t('detail.video', { i: i - photos.length + 1 })}
                        />
                      </div>
                    ) : (
                      <button
                        key={p.id}
                        type="button"
                        className="ap-hero__slide"
                        aria-label={t('detail.photo', { i: i + 1, n: photos.length })}
                        onClick={() => setViewerAt(i)}
                      >
                        <MediaImage path={p.filePath} />
                      </button>
                    ),
                  )}
                </div>
                {visuals.length > 1 && (
                  <div className="ap-hero__dots" aria-hidden>
                    {visuals.map((p, i) => (
                      <span key={p.id} data-on={i === slide} />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="ap-detail__body">
              <span className="ap-detail__cat">
                <CategoryIcon category={category} size="sm" />
                {category?.name}
              </span>
              <h1 className="ap-detail__title">{memoryHeadline(memory, category?.name)}</h1>
              <p className="ap-detail__when">
                {t('detail.at', { date: formatLongDate(memory.localDate), time: memory.localTime })}
              </p>
              {place && (
                <AppLink href={`/places/${place.id}`} className="ap-detail__place">
                  <IonIcon icon={locationOutline} aria-hidden />
                  {place.name}
                </AppLink>
              )}

              {memory.description && (memory.title || memory.description.includes('\n')) && (
                <p className="ap-detail__text">
                  {memory.title
                    ? memory.description
                    : memory.description.split('\n').slice(1).join('\n')}
                </p>
              )}

              {audios.length > 0 && (
                <div className="ap-detail__audio">
                  {audios.map((a, i) => (
                    <AudioClip key={a.id} file={a} label={t('audio.label', { i: i + 1 })} />
                  ))}
                </div>
              )}

              {(memory.tags.length > 0 || memory.importance) && (
                <footer className="ap-detail__facts">
                  {memory.importance && (
                    <div className="ap-fact">
                      <span className="ap-fact__label">{t('form.importance')}</span>
                      <span
                        className="ap-meter"
                        aria-label={t('form.importance.level', { n: memory.importance })}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <span key={n} data-on={n <= memory.importance!} />
                        ))}
                      </span>
                    </div>
                  )}
                  {memory.tags.length > 0 && (
                    <div className="ap-fact">
                      <span className="ap-fact__label">{t('form.tags')}</span>
                      <span className="ap-chips ap-chips--wrap">
                        {memory.tags.map((tag) => (
                          <span key={tag.id} className="ap-chip ap-chip--static">
                            {tag.name}
                          </span>
                        ))}
                      </span>
                    </div>
                  )}
                </footer>
              )}
              <section className="ap-linked" aria-labelledby="linked-tasks">
                <h2 id="linked-tasks" className="ap-linked__title">
                  {t('tasks.linked')}
                </h2>
                {tasks.length > 0 && (
                  <ul className="ap-card ap-tasklist">
                    {tasks.map((task) => (
                      <li key={task.id}>
                        <AppLink
                          href={`/tasks/${task.id}`}
                          className="ap-tasklist__row"
                          data-done={task.status === 'done'}
                        >
                          <IonIcon
                            icon={task.status === 'done' ? checkmarkCircle : ellipseOutline}
                            aria-label={t(`tasks.status.${task.status}`)}
                          />
                          <span>{task.title}</span>
                        </AppLink>
                      </li>
                    ))}
                  </ul>
                )}
                <AppLink href={`/tasks/new?memory=${memory.id}`} className="ap-link">
                  <IonIcon icon={addOutline} aria-hidden />
                  {t('tasks.addForMemory')}
                </AppLink>
              </section>
              <RemindersSection memoryId={memory.id} />
            </div>
          </article>
        )}
      </IonContent>
      <PhotoViewer photos={photos} start={viewerAt} onClose={() => setViewerAt(null)} />
    </IonPage>
  );
}

/** Full-screen photos on black, swipe between them. */
function PhotoViewer(props: { photos: Media[]; start: number | null; onClose(): void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  return (
    <IonModal
      isOpen={props.start !== null}
      onWillPresent={() => {
        const el = track.current;
        if (el) el.scrollLeft = (props.start ?? 0) * el.clientWidth;
        setIndex(props.start ?? 0);
      }}
      onDidDismiss={props.onClose}
      className="ap-viewer"
    >
      <div className="ap-viewer__bar">
        <IonButton fill="clear" onClick={props.onClose} aria-label={t('action.close')}>
          <IonIcon slot="icon-only" icon={closeOutline} />
        </IonButton>
        {props.photos.length > 1 && (
          <span className="ap-viewer__count">
            {index + 1} / {props.photos.length}
          </span>
        )}
      </div>
      <div
        ref={track}
        className="ap-viewer__track"
        onScroll={(e) =>
          setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))
        }
      >
        {props.photos.map((p, i) => (
          <ZoomSlide
            key={p.id}
            onZoomChange={(z) => track.current?.toggleAttribute('data-zoomed', z)}
          >
            <MediaImage
              path={p.filePath}
              alt={t('detail.photo', { i: i + 1, n: props.photos.length })}
            />
          </ZoomSlide>
        ))}
      </div>
    </IonModal>
  );
}

const MAX_ZOOM = 4;

/**
 * Pinch to zoom (1x to 4x), drag to pan while zoomed, double tap to toggle 2.5x.
 * While zoomed, the track stops swiping so panning does not change photo.
 */
function ZoomSlide(props: { children: ReactNode; onZoomChange(zoomed: boolean): void }) {
  const el = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const view = useRef({ scale: 1, x: 0, y: 0 });
  const gesture = useRef<{ dist: number; scale: number; mid: { x: number; y: number } } | null>(
    null,
  );
  const lastTap = useRef(0);
  /** Set when the current touch moved or pinched: then its release is not a tap. */
  const dragged = useRef(false);

  function apply(next: { scale: number; x: number; y: number }, animate = false) {
    const box = el.current;
    if (!box) return;
    const scale = Math.min(MAX_ZOOM, Math.max(1, next.scale));
    // Keep the photo covering the slide: pan is bounded by how much it overflows.
    const maxX = (box.clientWidth * (scale - 1)) / 2;
    const maxY = (box.clientHeight * (scale - 1)) / 2;
    const v = {
      scale,
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
    const wasZoomed = view.current.scale > 1;
    view.current = v;
    const img = box.firstElementChild as HTMLElement | null;
    if (img) {
      img.style.transition = animate ? 'transform var(--ap-base) var(--ap-ease)' : 'none';
      img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
    }
    if (wasZoomed !== v.scale > 1) props.onZoomChange(v.scale > 1);
  }

  const center = (box: HTMLElement) => {
    const r = box.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  function down(e: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) dragged.current = false;
    if (pointers.current.size === 2) {
      dragged.current = true;
      const [a, b] = [...pointers.current.values()] as [
        { x: number; y: number },
        { x: number; y: number },
      ];
      gesture.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        scale: view.current.scale,
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (view.current.scale > 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }

  function move(e: ReactPointerEvent<HTMLDivElement>) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const point = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, point);
    if (Math.hypot(point.x - prev.x, point.y - prev.y) > 2) dragged.current = true;
    const g = gesture.current;
    if (g && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [typeof point, typeof point];
      const scale = (g.scale * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist;
      const c = center(e.currentTarget);
      // Zoom toward the pinch midpoint.
      const k = scale / view.current.scale;
      apply({
        scale,
        x: (g.mid.x - c.x) * (1 - k) + view.current.x * k,
        y: (g.mid.y - c.y) * (1 - k) + view.current.y * k,
      });
    } else if (view.current.scale > 1) {
      apply({
        ...view.current,
        x: view.current.x + point.x - prev.x,
        y: view.current.y + point.y - prev.y,
      });
    }
  }

  function up(e: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
    if (pointers.current.size > 0) return;
    if (dragged.current) {
      lastTap.current = 0;
      return;
    }
    const now = performance.now();
    if (now - lastTap.current < 300) {
      const c = center(e.currentTarget);
      const zoomIn = view.current.scale === 1;
      apply(
        zoomIn
          ? { scale: 2.5, x: (c.x - e.clientX) * 1.5, y: (c.y - e.clientY) * 1.5 }
          : { scale: 1, x: 0, y: 0 },
        true,
      );
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }

  return (
    <div
      ref={el}
      className="ap-viewer__slide"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {props.children}
    </div>
  );
}
