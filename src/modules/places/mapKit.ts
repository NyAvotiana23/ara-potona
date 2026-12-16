/**
 * Leaflet setup shared by the map tab and the place form.
 * Tiles go through the Cache API: every tile seen once stays available offline (PRD 3.6), and a
 * small zone can be saved ahead of time. Places and markers never depend on tiles: they come from
 * SQLite, so the map still shows them when no background is available.
 */
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { t } from '@/shared/i18n';
import type { Importance } from './placesRepository';

// OSM's public tiles are fine for viewing (and caching what was seen), but their usage policy
// forbids bulk prefetching: "save this zone" only exists with a provider set in VITE_TILE_URL.
const CUSTOM_TILES = import.meta.env.VITE_TILE_URL as string | undefined;
const TILE_URL = CUSTOM_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const CAN_SAVE_ZONE = Boolean(CUSTOM_TILES);
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const CACHE = 'ap-tiles-v1';
const MAX_ZOOM = 18;
/** Antananarivo: where the map opens when there is nothing else to show. */
export const DEFAULT_CENTER: L.LatLngTuple = [-18.9104, 47.5255];
/** Hard cap for one "save this zone" request. */
export const MAX_ZONE_TILES = 250;

const tileUrl = (z: number, x: number, y: number) =>
  TILE_URL.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

const hasCache = typeof caches !== 'undefined';

/** Cached tile, then network (stored for next time). Null when neither works. */
async function loadTile(url: string): Promise<Blob | null> {
  const cache = hasCache ? await caches.open(CACHE) : null;
  const hit = await cache?.match(url);
  if (hit) return hit.blob();
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    await cache?.put(url, res.clone());
    return res.blob();
  } catch {
    return null;
  }
}

class CachedTiles extends L.TileLayer {
  override createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
    const img = document.createElement('img');
    img.alt = '';
    img.setAttribute('role', 'presentation');
    void loadTile(tileUrl(coords.z, coords.x, coords.y)).then((blob) => {
      if (!blob) return done(new Error('tile unavailable'), img);
      const src = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(src);
        done(undefined, img);
      };
      img.src = src;
    });
    return img;
  }
}

/** A map with cached tiles. `onTilesMissing` fires once when a background tile cannot load. */
export function createMap(el: HTMLElement, onTilesMissing?: () => void): L.Map {
  const map = L.map(el, { zoomControl: false, attributionControl: true, worldCopyJump: true });
  map.attributionControl.setPrefix(false);
  map.attributionControl.setPosition('bottomleft');
  const layer = new CachedTiles('', { maxZoom: MAX_ZOOM, attribution: ATTRIBUTION });
  let warned = false;
  layer.on('tileerror', () => {
    if (warned) return;
    warned = true;
    onTilesMissing?.();
  });
  layer.addTo(map);
  // Ionic animates pages in: re-measure whenever the container size changes.
  const observer = new ResizeObserver(() => map.invalidateSize());
  observer.observe(el);
  map.on('unload', () => observer.disconnect());
  return map;
}

/* ---------- Markers ---------- */

/** Marker diameter by importance: memorable places read first (PRD 3.4). */
const PIN_SIZE: Record<Importance, number> = { 1: 14, 2: 18, 3: 24, 4: 30, 5: 38 };

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function placeIcon(name: string, importance: Importance, selected = false): L.DivIcon {
  const size = PIN_SIZE[importance];
  return L.divIcon({
    className: 'ap-pin-wrap',
    html: `<span class="ap-pin" data-i="${importance}" data-on="${selected}" style="--s:${size}px"></span>${
      importance >= 4 || selected ? `<span class="ap-pin__name">${escapeHtml(name)}</span>` : ''
    }`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/** A cluster is as large as its most important place, so grouping never hides importance. */
export function clusterIcon(count: number, top: Importance): L.DivIcon {
  const size = Math.max(32, PIN_SIZE[top] + 10);
  return L.divIcon({
    className: 'ap-pin-wrap',
    html: `<span class="ap-cluster" data-i="${top}" style="--s:${size}px" aria-label="${t('map.cluster', { n: count })}">${count}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/* ---------- Offline zones ---------- */

function tileRange(bounds: L.LatLngBounds, z: number) {
  const n = 2 ** z;
  const x = (lng: number) => Math.floor(((lng + 180) / 360) * n);
  const y = (lat: number) => {
    const r = (Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180;
    return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n);
  };
  const clamp = (v: number) => Math.max(0, Math.min(n - 1, v));
  return {
    x0: clamp(x(bounds.getWest())),
    x1: clamp(x(bounds.getEast())),
    y0: clamp(y(bounds.getNorth())),
    y1: clamp(y(bounds.getSouth())),
  };
}

/** Tiles covering `bounds` from zoom `z` to `z + depth` (capped at MAX_ZOOM). */
export function zoneTiles(bounds: L.LatLngBounds, z: number, depth = 2): string[] {
  const urls: string[] = [];
  for (let zz = Math.max(0, Math.round(z)); zz <= Math.min(MAX_ZOOM, Math.round(z) + depth); zz++) {
    const r = tileRange(bounds, zz);
    for (let x = r.x0; x <= r.x1; x++)
      for (let y = r.y0; y <= r.y1; y++) urls.push(tileUrl(zz, x, y));
  }
  return urls;
}

/** Saves the tiles not cached yet; returns how many could not be fetched. */
export async function saveZone(
  urls: string[],
  onProgress: (done: number) => void,
): Promise<number> {
  if (!hasCache) return urls.length;
  let failed = 0;
  let done = 0;
  // A few at a time: polite to the tile server, quick enough for a few hundred tiles.
  const queue = [...urls];
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      if (!(await loadTile(url))) failed++;
      onProgress(++done);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return failed;
}
