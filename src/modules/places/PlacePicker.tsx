import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonRouter,
  useIonToast,
  useIonViewWillEnter,
} from '@ionic/react';
import {
  addOutline,
  closeOutline,
  createOutline,
  locateOutline,
  locationOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { getCurrentPosition } from '@/infrastructure/native';
import { reportError } from '@/shared/errors';
import { t, tp } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { placesRepository } from './placesRepository';

const PICKED = 'ap.pickedPlace';

/** Called by the place form when it was opened from a picker: hands the new place back. */
export function handPickedPlace(id: string): void {
  sessionStorage.setItem(PICKED, id);
}

/** In the page holding a PlacePicker: receives the place created in the full place form. */
export function usePickedPlace(onPick: (id: string) => void): void {
  useIonViewWillEnter(() => {
    const id = sessionStorage.getItem(PICKED);
    if (!id) return;
    sessionStorage.removeItem(PICKED);
    onPick(id);
  });
}

/**
 * Place field of the memory and task forms: pick a saved place, create one by name on the spot, or
 * open the full place form; the place saved there comes back selected (usePickedPlace).
 */
export function PlacePicker(props: {
  value: string | null;
  onChange(id: string | null): void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast] = useIonToast();
  const router = useIonRouter();
  const { data: places = [] } = useQuery(() => placesRepository().list(), []);
  const selected = places.find((p) => p.id === props.value);

  const q = query.trim().toLowerCase();
  const matches = q ? places.filter((p) => p.name.toLowerCase().includes(q)) : places;
  const exact = places.find((p) => p.name.toLowerCase() === q);

  function choose(id: string | null) {
    props.onChange(id);
    setOpen(false);
    setQuery('');
  }

  async function create(withPosition: boolean) {
    setBusy(true);
    try {
      const position = withPosition ? await getCurrentPosition() : null;
      if (withPosition && !position)
        void toast({ message: t('places.gps.failed'), duration: 3000 });
      const repo = placesRepository();
      // Reuse a place with the same name rather than creating a duplicate.
      const existing = await repo.findByName(query);
      const id =
        existing?.id ??
        (await repo.create({
          name: query,
          address: null,
          latitude: position?.latitude ?? null,
          longitude: position?.longitude ?? null,
          coverMediaPath: null,
          description: null,
          importance: 3,
        }));
      invalidate();
      choose(id);
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="ap-group">
      <h3 className="ap-group__label">{props.label ?? t('form.place')}</h3>
      {selected ? (
        <div className="ap-placefield">
          <IonIcon icon={locationOutline} aria-hidden />
          <button type="button" className="ap-placefield__name" onClick={() => setOpen(true)}>
            {selected.name}
          </button>
          <button
            type="button"
            className="ap-iconbtn"
            aria-label={t('form.place.remove')}
            onClick={() => props.onChange(null)}
          >
            <IonIcon icon={closeOutline} aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="ap-placefield ap-placefield--empty"
          onClick={() => setOpen(true)}
        >
          <IonIcon icon={locationOutline} aria-hidden />
          {t('form.place.add')}
        </button>
      )}

      <IonModal
        isOpen={open}
        onDidDismiss={() => setOpen(false)}
        className="ap-sheet"
        breakpoints={[0, 0.75, 1]}
        initialBreakpoint={0.75}
      >
        <IonHeader>
          <IonToolbar>
            <IonTitle>{t('form.place')}</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={() => setOpen(false)}>{t('action.close')}</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <div className="ap-sheet__body ap-picker">
            <input
              className="ap-input"
              value={query}
              placeholder={t('places.search')}
              aria-label={t('places.search')}
              enterKeyHint="search"
              onChange={(e) => setQuery(e.target.value)}
            />
            {q && !exact && (
              <div className="ap-picker__create">
                <button
                  type="button"
                  className="ap-btn ap-btn--tonal"
                  disabled={busy}
                  onClick={() => void create(false)}
                >
                  <IonIcon icon={addOutline} aria-hidden />
                  {t('places.create', { name: query.trim() })}
                </button>
                <button
                  type="button"
                  className="ap-link"
                  disabled={busy}
                  onClick={() => void create(true)}
                >
                  {busy ? <IonSpinner name="dots" /> : <IonIcon icon={locateOutline} aria-hidden />}
                  {t('places.create.here')}
                </button>
              </div>
            )}
            <button
              type="button"
              className="ap-link ap-picker__full"
              onClick={() => {
                setOpen(false);
                router.push(`/places/new?pick=1&name=${encodeURIComponent(query.trim())}`);
                setQuery('');
              }}
            >
              <IonIcon icon={createOutline} aria-hidden />
              {t('places.create.full')}
            </button>
            {matches.length > 0 ? (
              <ul className="ap-catlist ap-catlist--flush">
                {matches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="ap-catlist__row"
                      aria-current={p.id === props.value}
                      onClick={() => choose(p.id)}
                    >
                      <IonIcon icon={locationOutline} className="ap-picker__pin" aria-hidden />
                      <span className="ap-catlist__text">
                        <span className="ap-catlist__name">{p.name}</span>
                        <span className="ap-catlist__count">
                          {[p.address, tp('memories.count', p.memoryCount)]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              !q && <p className="ap-footnote ap-footnote--flush">{t('places.picker.empty')}</p>
            )}
          </div>
        </IonContent>
      </IonModal>
    </section>
  );
}
