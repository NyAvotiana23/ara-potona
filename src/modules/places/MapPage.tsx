import { IonButton, IonIcon, useIonAlert, useIonToast } from '@ionic/react';
import * as L from 'leaflet';
import { MarkerClusterGroup } from 'leaflet.markercluster';
import {
  addOutline,
  cloudDownloadOutline,
  cloudOfflineOutline,
  listOutline,
  locationOutline,
  mapOutline,
  removeOutline,
} from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { QuickAddFab, AppLink, EmptyState, PageLayout } from '@/shared/components';
import { formatShortDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { MediaImage } from '@/shared/MediaImage';
import { useQuery } from '@/shared/useQuery';
import {
  clusterIcon,
  createMap,
  DEFAULT_CENTER,
  MAX_ZONE_TILES,
  placeIcon,
  saveZone,
  CAN_SAVE_ZONE,
  zoneTiles,
} from './mapKit';
import { placesRepository, type Importance, type PlaceWithStats } from './placesRepository';

export function MapPage() {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<MarkerClusterGroup | null>(null);
  const fitted = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const [saving, setSaving] = useState<{ done: number; total: number } | null>(null);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();
  const focus = new URLSearchParams(useLocation().search).get('place');
  const { data: places = [], loading } = useQuery(() => placesRepository().list(), []);

  const located = places.filter((p) => p.latitude !== null && p.longitude !== null);
  const card = places.find((p) => p.id === selected);

  // Map instance lives as long as the page.
  useEffect(() => {
    if (!el.current) return;
    const m = createMap(el.current, () => setOffline(true));
    m.setView(DEFAULT_CENTER, 12);
    m.on('click', () => setSelected(null));
    const cluster = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      disableClusteringAtZoom: 16,
      iconCreateFunction: (c) =>
        clusterIcon(
          c.getChildCount(),
          Math.max(
            ...c
              .getAllChildMarkers()
              .map((x) => (x.options as { importance?: number }).importance ?? 1),
          ) as Importance,
        ),
    });
    m.addLayer(cluster as unknown as L.Layer); // plugin types target Leaflet 2
    map.current = m;
    layer.current = cluster;
    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  // Markers follow the data and the selection.
  useEffect(() => {
    const cluster = layer.current;
    const m = map.current;
    if (!cluster || !m) return;
    cluster.clearLayers();
    for (const p of located) {
      cluster.addLayer(
        L.marker([p.latitude!, p.longitude!], {
          icon: placeIcon(p.name, p.importance, p.id === selected),
          title: p.name,
          importance: p.importance,
          keyboard: true,
          // Important places stay on top of their neighbours.
          zIndexOffset: p.importance * 100 + (p.id === selected ? 1000 : 0),
        } as L.MarkerOptions).on('click', () => setSelected(p.id)),
      );
    }
    // The map opens on Antananarivo; only a "voir sur la carte" link moves it elsewhere.
    if (!fitted.current && located.length) {
      fitted.current = true;
      const target = located.find((p) => p.id === focus);
      if (target) m.setView([target.latitude!, target.longitude!], 15);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, selected]);

  // Opening the tab from a place ("voir sur la carte") centres on it.
  useEffect(() => {
    const target = located.find((p) => p.id === focus);
    if (!target || !map.current) return;
    setSelected(target.id);
    map.current.setView([target.latitude!, target.longitude!], Math.max(map.current.getZoom(), 15));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, places]);

  function askSaveZone() {
    const m = map.current;
    if (!m) return;
    const urls = zoneTiles(m.getBounds(), m.getZoom(), 2);
    if (urls.length > MAX_ZONE_TILES) {
      void toast({ message: t('map.zone.tooBig'), duration: 3500 });
      return;
    }
    void alert({
      header: t('map.zone.title'),
      message: t('map.zone.body', { n: urls.length }),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('map.zone.save'),
          handler: () => {
            setSaving({ done: 0, total: urls.length });
            void saveZone(urls, (done) => setSaving({ done, total: urls.length })).then(
              (failed) => {
                setSaving(null);
                void toast({
                  message: failed ? t('map.zone.partial', { n: failed }) : t('map.zone.done'),
                  duration: 3000,
                });
              },
            );
          },
        },
      ],
    });
  }

  const zoom = (d: number) => map.current?.setZoom(map.current.getZoom() + d);

  return (
    <PageLayout
      title={t('tab.map')}
      fab={
        <QuickAddFab
          placeHref={() => {
            const m = map.current;
            if (!m) return '/places/new';
            const c = m.getCenter();
            return `/places/new?at=${c.lat.toFixed(5)},${c.lng.toFixed(5)},${m.getZoom()}`;
          }}
        />
      }
      actions={
        <>
          {CAN_SAVE_ZONE && (
            <IonButton onClick={askSaveZone} disabled={!!saving} aria-label={t('map.zone.title')}>
              <IonIcon slot="icon-only" icon={cloudDownloadOutline} />
            </IonButton>
          )}
          <IonButton routerLink="/places" aria-label={t('places.title')}>
            <IonIcon slot="icon-only" icon={listOutline} />
          </IonButton>
        </>
      }
    >
      <div className="ap-map" slot="fixed">
        <div ref={el} className="ap-map__canvas" />

        <div className="ap-map__zoom">
          <button
            type="button"
            className="ap-mapbtn"
            aria-label={t('map.zoomIn')}
            onClick={() => zoom(1)}
          >
            <IonIcon icon={addOutline} aria-hidden />
          </button>
          <button
            type="button"
            className="ap-mapbtn"
            aria-label={t('map.zoomOut')}
            onClick={() => zoom(-1)}
          >
            <IonIcon icon={removeOutline} aria-hidden />
          </button>
        </div>

        {(offline || saving) && (
          <p className="ap-map__notice" role="status">
            <IonIcon icon={saving ? cloudDownloadOutline : cloudOfflineOutline} aria-hidden />
            {saving
              ? t('map.zone.progress', { done: saving.done, total: saving.total })
              : t('map.offline')}
          </p>
        )}

        {!loading && located.length === 0 && (
          <div className="ap-map__empty">
            <EmptyState
              icon={mapOutline}
              title={t('map.empty.title')}
              body={t(places.length ? 'map.empty.noGps' : 'map.empty.body')}
              action={
                <IonButton fill="clear" routerLink={places.length ? '/places' : '/places/new'}>
                  {t(places.length ? 'places.title' : 'places.new')}
                </IonButton>
              }
            />
          </div>
        )}

        {card && <PlaceCard place={card} />}
      </div>
    </PageLayout>
  );
}

function PlaceCard({ place }: { place: PlaceWithStats }) {
  return (
    <AppLink href={`/places/${place.id}`} className="ap-mapcard">
      {place.thumb ? (
        <MediaImage path={place.thumb} className="ap-mapcard__img" />
      ) : (
        <span className="ap-mapcard__img ap-mapcard__img--none" aria-hidden>
          <IonIcon icon={locationOutline} />
        </span>
      )}
      <span className="ap-mapcard__text">
        <span className="ap-mapcard__name">{place.name}</span>
        <span className="ap-mapcard__meta">
          {[
            tp('memories.count', place.memoryCount),
            place.lastDate && t('places.last', { date: formatShortDate(place.lastDate) }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </span>
    </AppLink>
  );
}
