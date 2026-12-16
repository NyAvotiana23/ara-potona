import { IonIcon } from '@ionic/react';
import { checkmark, chevronForward, heart } from 'ionicons/icons';
import type { CategoryWithCount } from '@/modules/categories/categoriesRepository';
import { CategoryIcon, catStyle } from '@/modules/categories/CategoryIcon';
import { AppLink } from '@/shared/components';
import { dayName, dayOfMonth, formatMonthYear, formatShortDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { MediaImage, MediaThumb } from '@/shared/MediaImage';
import type { GalleryPhoto, MemoryListItem } from './memoriesRepository';

type Categories = Map<string, CategoryWithCount>;

function groupBy<T>(items: T[], key: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const group = groups.get(k);
    if (group) group.push(item);
    else groups.set(k, [item]);
  }
  return [...groups];
}

/** Untitled memories lead with their text, then their category: never "Sans titre". */
export function memoryHeadline(
  m: Pick<MemoryListItem, 'title' | 'description'>,
  category?: string,
) {
  return m.title ?? m.description?.split('\n')[0] ?? category ?? '';
}

function Entry({
  m,
  categories,
  dated = false,
}: {
  m: MemoryListItem;
  categories: Categories;
  dated?: boolean;
}) {
  const category = categories.get(m.categoryId);
  const headline = memoryHeadline(m, category?.name);
  const excerpt = m.title ? m.description : m.description?.split('\n').slice(1).join(' ');
  return (
    <li>
      <AppLink
        href={`/memories/${m.id}`}
        className="ap-entry"
        style={catStyle(category?.color ?? '#888')}
      >
        <time className="ap-entry__time" dateTime={`${m.localDate}T${m.localTime}`}>
          {dated ? formatShortDate(m.localDate) : m.localTime}
        </time>
        <span className="ap-entry__dot" aria-hidden />
        <span className="ap-entry__body">
          <span className="ap-entry__title">{headline}</span>
          {excerpt && <span className="ap-entry__excerpt">{excerpt}</span>}
          <span className="ap-entry__meta">
            <span className="ap-entry__cat">{category?.name}</span>
            {m.placeName && <span>{m.placeName}</span>}
            {m.isFavorite && (
              <IonIcon className="ap-entry__fav" icon={heart} aria-label={t('form.favorite')} />
            )}
          </span>
        </span>
        {m.coverThumb && (
          <span className="ap-entry__thumb">
            <MediaImage path={m.coverThumb} />
            {m.photoCount > 1 && <span className="ap-entry__count">{m.photoCount}</span>}
          </span>
        )}
      </AppLink>
    </li>
  );
}

/** Day-by-day journal. The time rail is the app's signature: every moment sits on its hour. */
export function Timeline({
  items,
  categories,
  linkDays = false,
}: {
  items: MemoryListItem[];
  categories: Categories;
  /** Day headers open that day's review (/day/:date). */
  linkDays?: boolean;
}) {
  return (
    <div className="ap-timeline">
      {groupBy(items, (m) => m.localDate).map(([date, entries]) => {
        const head = (
          <>
            <span className="ap-day__num">{dayOfMonth(date)}</span>
            <span className="ap-day__meta">
              <span className="ap-day__name">{dayName(date)}</span>
              <span className="ap-day__month">{formatMonthYear(date)}</span>
            </span>
            <span className="ap-day__count">{tp('memories.count', entries.length)}</span>
          </>
        );
        return (
          <section key={date} className="ap-day" aria-label={`${dayName(date)} ${date}`}>
            {linkDays ? (
              <AppLink href={`/day/${date}`} className="ap-day__head ap-day__head--link">
                {head}
                <IonIcon icon={chevronForward} className="ap-day__go" aria-hidden />
              </AppLink>
            ) : (
              <header className="ap-day__head">{head}</header>
            )}
            <ol className="ap-rail">
              {entries.map((m) => (
                <Entry key={m.id} m={m} categories={categories} />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** Favourites sorted by category: one block per category, in the category order. */
export function CategoryGroups(props: {
  items: MemoryListItem[];
  categories: CategoryWithCount[];
  byId: Categories;
}) {
  const groups = groupBy(props.items, (m) => m.categoryId);
  const order = new Map(props.categories.map((c, i) => [c.id, i]));
  groups.sort(([a], [b]) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
  return (
    <div className="ap-timeline">
      {groups.map(([categoryId, entries]) => {
        const category = props.byId.get(categoryId);
        return (
          <section key={categoryId} className="ap-day" aria-label={category?.name}>
            <header className="ap-day__head ap-day__head--cat">
              <CategoryIcon category={category} />
              <span className="ap-day__meta">
                <span className="ap-day__name">{category?.name}</span>
              </span>
              <span className="ap-day__count">{tp('memories.count', entries.length)}</span>
            </header>
            <ol className="ap-rail ap-rail--dated">
              {entries.map((m) => (
                <Entry key={m.id} m={m} categories={props.byId} dated />
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

/** Photos and videos by month. With `selection`, cells toggle instead of opening the memory. */
export function Gallery({
  photos,
  selection,
}: {
  photos: GalleryPhoto[];
  selection?: { ids: Set<string>; toggle(id: string): void };
}) {
  return (
    <div className="ap-gallery" data-selecting={Boolean(selection)}>
      {groupBy(photos, (p) => p.localDate.slice(0, 7)).map(([month, list]) => (
        <section key={month} aria-label={formatMonthYear(`${month}-01`)}>
          <h2 className="ap-gallery__month">
            <span>{formatMonthYear(`${month}-01`)}</span>
            <span className="ap-gallery__count">{tp('memories.photos', list.length)}</span>
          </h2>
          <div className="ap-gallery__grid">
            {list.map((p) =>
              selection ? (
                <button
                  key={p.mediaId}
                  type="button"
                  className="ap-gallery__cell"
                  aria-pressed={selection.ids.has(p.mediaId)}
                  aria-label={t(p.type === 'video' ? 'gallery.video' : 'gallery.photo', {
                    date: formatShortDate(p.localDate),
                  })}
                  onClick={() => selection.toggle(p.mediaId)}
                >
                  <MediaThumb media={p} />
                  <span className="ap-gallery__check" aria-hidden>
                    <IonIcon icon={checkmark} />
                  </span>
                </button>
              ) : (
                <AppLink
                  key={p.mediaId}
                  href={`/memories/${p.memoryId}`}
                  className="ap-gallery__cell"
                >
                  <MediaThumb media={p} />
                </AppLink>
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
