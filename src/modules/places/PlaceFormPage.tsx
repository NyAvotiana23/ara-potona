import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import * as L from 'leaflet';
import { closeOutline, imageOutline, locateOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { deleteFiles, importCover } from '@/infrastructure/media';
import { getCurrentPosition, pickPhoto } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { MediaImage } from '@/shared/MediaImage';
import { invalidate } from '@/shared/useQuery';
import { createMap, DEFAULT_CENTER, placeIcon } from './mapKit';
import { handPickedPlace } from './PlacePicker';
import { placesRepository, type Importance, type PlaceInput } from './placesRepository';

const blank: PlaceInput = {
  name: '',
  address: null,
  latitude: null,
  longitude: null,
  coverMediaPath: null,
  description: null,
  importance: 3,
};

export const IMPORTANCE_LEVELS = [1, 2, 3, 4, 5] as const;

/** 1–5 scale with the PRD's words (Discret … Mémorable). */
export function ImportancePicker(props: { value: Importance; onChange(v: Importance): void }) {
  return (
    <div className="ap-importance ap-importance--flush">
      <span className="ap-importance__label">
        {t('form.importance')}
        <span className="ap-importance__value">{t(`places.importance.${props.value}`)}</span>
      </span>
      <div className="ap-importance__steps" role="radiogroup" aria-label={t('form.importance')}>
        {IMPORTANCE_LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={props.value === n}
            aria-label={t(`places.importance.${n}`)}
            className="ap-importance__step"
            data-on={n <= props.value}
            onClick={() => props.onChange(n)}
          />
        ))}
      </div>
    </div>
  );
}

export function PlaceFormPage() {
  const { id } = useParams<{ id: string }>();
  const params = new URLSearchParams(useLocation().search);
  // Opened from a memory/task place picker: go back there with this place chosen.
  const pick = params.get('pick') === '1';
  const [startAt] = useState(() => params.get('at'));
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [alert] = useIonAlert();
  const [value, setValue] = useState<PlaceInput>(() => ({
    ...blank,
    name: params.get('name')?.slice(0, 120) ?? '',
  }));
  const [initialCover, setInitialCover] = useState<string | null>(null);
  const [nameError, setNameError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef<L.Marker | null>(null);

  const set = (patch: Partial<PlaceInput>) => setValue((v) => ({ ...v, ...patch }));

  useEffect(() => {
    if (!id) return;
    void placesRepository()
      .get(id)
      .then((p) => {
        if (!p) return;
        setValue({
          name: p.name,
          address: p.address,
          latitude: p.latitude,
          longitude: p.longitude,
          coverMediaPath: p.coverMediaPath,
          description: p.description,
          importance: p.importance,
        });
        setInitialCover(p.coverMediaPath);
        if (p.latitude !== null && map.current) {
          map.current.setView([p.latitude, p.longitude!], 15);
        }
      });
  }, [id]);

  // Small map: tap anywhere to put the place there.
  useEffect(() => {
    if (!mapEl.current) return;
    const m = createMap(mapEl.current);
    // Opened from the map's +: start where the user was looking, without guessing a pin.
    const [lat, lng, zoom] = (startAt ?? '').split(',').map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Number.isFinite(zoom)) {
      m.setView([lat!, lng!], Math.min(zoom!, 18));
    } else m.setView(DEFAULT_CENTER, 12);
    m.on('click', (e: L.LeafletMouseEvent) =>
      set({
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(L.Util.wrapNum(e.latlng.lng, [-180, 180], true).toFixed(6)),
      }),
    );
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
  }, [startAt]);

  // Keep the pin in sync with the coordinates.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    pin.current?.remove();
    pin.current = null;
    if (value.latitude === null || value.longitude === null) return;
    pin.current = L.marker([value.latitude, value.longitude], {
      icon: placeIcon(value.name || t('places.new'), value.importance, true),
      interactive: false,
    }).addTo(m);
  }, [value.latitude, value.longitude, value.importance, value.name]);

  async function locate() {
    setLocating(true);
    const pos = await getCurrentPosition();
    setLocating(false);
    if (!pos) {
      void toast({ message: t('places.gps.failed'), duration: 3500 });
      return;
    }
    set({ latitude: Number(pos.latitude.toFixed(6)), longitude: Number(pos.longitude.toFixed(6)) });
    map.current?.setView([pos.latitude, pos.longitude], 16);
  }

  async function pickCover() {
    const photo = await pickPhoto('gallery');
    if (!photo?.webPath) return;
    try {
      const path = await importCover(photo.webPath);
      // A cover picked then replaced in this session is not referenced anywhere: drop it.
      if (value.coverMediaPath && value.coverMediaPath !== initialCover) {
        void deleteFiles([value.coverMediaPath]);
      }
      set({ coverMediaPath: path });
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.photo'), duration: 3000 });
    }
  }

  function removeCover() {
    if (value.coverMediaPath && value.coverMediaPath !== initialCover) {
      void deleteFiles([value.coverMediaPath]);
    }
    set({ coverMediaPath: null });
  }

  async function persist() {
    setSaving(true);
    try {
      const repo = placesRepository();
      if (id) {
        const old = await repo.update(id, value);
        if (old) await deleteFiles([old]);
        invalidate();
        router.goBack();
      } else {
        const newId = await repo.create(value);
        invalidate();
        if (pick) {
          handPickedPlace(newId);
          router.goBack();
        } else router.push(`/places/${newId}`, 'forward', 'replace');
      }
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (!value.name.trim()) {
      setNameError(true);
      return;
    }
    if (!id) {
      const twin = await placesRepository().findByName(value.name);
      if (twin) {
        void alert({
          header: t('places.duplicate.title'),
          message: t('places.duplicate.body', { name: twin.name }),
          buttons: [
            pick
              ? {
                  text: t('places.duplicate.use'),
                  handler: () => {
                    handPickedPlace(twin.id);
                    router.goBack();
                  },
                }
              : {
                  text: t('places.duplicate.open'),
                  handler: () => router.push(`/places/${twin.id}`, 'forward', 'replace'),
                },
            { text: t('places.duplicate.create'), handler: () => void persist() },
          ],
        });
        return;
      }
    }
    await persist();
  }

  function close() {
    if (value.coverMediaPath && value.coverMediaPath !== initialCover) {
      void deleteFiles([value.coverMediaPath]);
    }
    router.goBack();
  }

  const hasGps = value.latitude !== null && value.longitude !== null;

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={close} aria-label={t('action.close')}>
              <IonIcon slot="icon-only" icon={closeOutline} />
            </IonButton>
          </IonButtons>
          <IonTitle>{t(id ? 'places.edit' : 'places.new')}</IonTitle>
          <IonButtons slot="end">
            <IonButton
              className="ap-save"
              color="primary"
              fill="solid"
              onClick={() => void save()}
              disabled={saving}
            >
              {t('action.save')}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <form
          className="ap-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="ap-writing">
            <input
              className="ap-writing__title"
              value={value.name}
              placeholder={t('places.name.placeholder')}
              aria-label={t('places.name')}
              aria-invalid={nameError}
              maxLength={120}
              onChange={(e) => {
                set({ name: e.target.value });
                setNameError(false);
              }}
            />
            <input
              className="ap-writing__body ap-writing__line"
              value={value.address ?? ''}
              placeholder={t('places.address.placeholder')}
              aria-label={t('places.address')}
              maxLength={240}
              onChange={(e) => set({ address: e.target.value })}
            />
          </div>
          {nameError && (
            <p className="ap-error ap-error--tight" role="alert">
              {t('places.name.required')}
            </p>
          )}

          <section className="ap-group">
            <h3 className="ap-group__label">{t('places.position')}</h3>
            <div className="ap-minimap">
              <div ref={mapEl} className="ap-minimap__canvas" />
              {!hasGps && <p className="ap-minimap__hint">{t('places.position.hint')}</p>}
            </div>
            <div className="ap-place__gps">
              <button
                type="button"
                className="ap-btn ap-btn--tonal"
                onClick={() => void locate()}
                disabled={locating}
              >
                {locating ? (
                  <IonSpinner name="dots" />
                ) : (
                  <IonIcon icon={locateOutline} aria-hidden />
                )}
                {t('places.position.mine')}
              </button>
              {hasGps && (
                <>
                  <span className="ap-place__coords">
                    {value.latitude!.toFixed(5)}, {value.longitude!.toFixed(5)}
                  </span>
                  <button
                    type="button"
                    className="ap-link"
                    onClick={() => set({ latitude: null, longitude: null })}
                  >
                    {t('places.position.clear')}
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('places.cover')}</h3>
            <div className="ap-photos">
              {value.coverMediaPath ? (
                <div className="ap-photos__item ap-photos__item--wide">
                  <MediaImage path={value.coverMediaPath} />
                  <button
                    type="button"
                    className="ap-photos__remove"
                    aria-label={t('places.cover.remove')}
                    onClick={removeCover}
                  >
                    <IonIcon icon={closeOutline} aria-hidden />
                  </button>
                </div>
              ) : (
                <button type="button" className="ap-photos__add" onClick={() => void pickCover()}>
                  <IonIcon icon={imageOutline} aria-hidden />
                  {t('form.photos.gallery')}
                </button>
              )}
            </div>
          </section>

          <section className="ap-group ap-group--list">
            <ImportancePicker
              value={value.importance}
              onChange={(importance) => set({ importance })}
            />
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('places.description')}</h3>
            <textarea
              className="ap-input ap-input--area"
              value={value.description ?? ''}
              placeholder={t('places.description.placeholder')}
              rows={3}
              maxLength={4000}
              onChange={(e) => set({ description: e.target.value })}
            />
          </section>
          <button type="submit" hidden />
        </form>
      </IonContent>
    </IonPage>
  );
}
