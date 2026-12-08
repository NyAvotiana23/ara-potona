import { IonIcon } from '@ionic/react';
import {
  airplaneOutline,
  bookOutline,
  briefcaseOutline,
  bulbOutline,
  cameraOutline,
  cloudOutline,
  ellipseOutline,
  flowerOutline,
  footballOutline,
  giftOutline,
  happyOutline,
  heartOutline,
  homeOutline,
  leafOutline,
  musicalNotesOutline,
  pawOutline,
  peopleOutline,
  rainyOutline,
  restaurantOutline,
  schoolOutline,
  sparklesOutline,
  sunnyOutline,
  thunderstormOutline,
  trophyOutline,
} from 'ionicons/icons';
import type { CSSProperties } from 'react';
import type { Category } from '@/shared/types/models';

export const ICONS: Record<string, string> = {
  sunny: sunnyOutline,
  heart: heartOutline,
  sparkles: sparklesOutline,
  leaf: leafOutline,
  trophy: trophyOutline,
  rainy: rainyOutline,
  thunderstorm: thunderstormOutline,
  cloud: cloudOutline,
  bulb: bulbOutline,
  ellipse: ellipseOutline,
  happy: happyOutline,
  flower: flowerOutline,
  'musical-notes': musicalNotesOutline,
  airplane: airplaneOutline,
  restaurant: restaurantOutline,
  book: bookOutline,
  people: peopleOutline,
  home: homeOutline,
  paw: pawOutline,
  football: footballOutline,
  camera: cameraOutline,
  gift: giftOutline,
  school: schoolOutline,
  briefcase: briefcaseOutline,
};

export const ICON_LABELS: Record<string, string> = {
  sunny: 'Soleil',
  heart: 'Cœur',
  sparkles: 'Étincelles',
  leaf: 'Feuille',
  trophy: 'Trophée',
  rainy: 'Pluie',
  thunderstorm: 'Orage',
  cloud: 'Nuage',
  bulb: 'Ampoule',
  ellipse: 'Cercle',
  happy: 'Sourire',
  flower: 'Fleur',
  'musical-notes': 'Musique',
  airplane: 'Avion',
  restaurant: 'Repas',
  book: 'Livre',
  people: 'Personnes',
  home: 'Maison',
  paw: 'Animal',
  football: 'Sport',
  camera: 'Photo',
  gift: 'Cadeau',
  school: 'École',
  briefcase: 'Travail',
};

/** Sets `--c` so CSS can derive tints and ink from the category colour. */
export const catStyle = (color: string) => ({ '--c': color }) as CSSProperties;

/** Round plate: tinted category colour with the icon in a deeper shade. */
export function CategoryIcon(props: {
  category: Pick<Category, 'color' | 'icon'> | undefined;
  size?: 'sm' | 'md' | 'lg';
}) {
  const c = props.category;
  return (
    <span
      className={`ap-cat ap-cat--${props.size ?? 'md'}`}
      style={catStyle(c?.color ?? '#888888')}
      aria-hidden
    >
      <IonIcon icon={ICONS[c?.icon ?? 'ellipse'] ?? ellipseOutline} />
    </span>
  );
}
