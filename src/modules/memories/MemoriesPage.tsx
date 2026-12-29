import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonPage,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import {
  bookOutline,
  checkmarkCircleOutline,
  downloadOutline,
  heartOutline,
  imagesOutline,
  optionsOutline,
  searchOutline,
} from 'ionicons/icons';
import { useState } from 'react';
import { useCategories } from '@/modules/categories/useCategories';
import { EmptyState, QuickAddFab } from '@/shared/components';
import { t } from '@/shared/i18n';
import { useQuery } from '@/shared/useQuery';
import {
  activeFilterCount,
  CategoryChip,
  emptyFilters,
  FiltersSheet,
  type SheetFilters,
} from './FiltersSheet';
import { Calendar } from './Calendar';
import { memoriesRepository, type MemoryFilters } from './memoriesRepository';
import { CategoryGroups, Gallery, Timeline } from './MemoryViews';
import { useSaveToDevice } from './useSaveToDevice';
import journalImg from '@/assets/empty/journal.webp';
import galleryImg from '@/assets/empty/gallery.webp';
import favoritesImg from '@/assets/empty/favorites.webp';

type View = 'timeline' | 'calendar' | 'gallery' | 'favorites';

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export function MemoriesPage() {
  const [view, setView] = useState<View>('timeline');
  const [text, setText] = useState('');
  const [filters, setFilters] = useState<SheetFilters>(emptyFilters);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [favSort, setFavSort] = useState<'date' | 'category'>('date');
  const categories = useCategories();
  /** Gallery multi-select: null when not selecting. */
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [savingMedia, setSavingMedia] = useState(false);
  const saveToDevice = useSaveToDevice();

  const query: MemoryFilters = {
    ...filters,
    text,
    favoritesOnly: filters.favoritesOnly || view === 'favorites',
    from: filters.from || undefined,
    to: filters.to || undefined,
  };
  const key = JSON.stringify(query);
  const repo = memoriesRepository;
  const memories = useQuery(
    () => (view === 'gallery' || view === 'calendar' ? Promise.resolve([]) : repo().list(query)),
    [key, view],
  );
  const photos = useQuery(
    () => (view === 'gallery' ? repo().listPhotos(query) : Promise.resolve([])),
    [key, view],
  );
  const tags = useQuery(() => repo().listTags(), []);
  const total = useQuery(() => repo().count(), []);

  const filterCount = activeFilterCount(filters);
  const searching = filterCount > 0 || text.trim() !== '';
  const journalEmpty = total.data === 0;
  const clear = () => {
    setFilters(emptyFilters);
    setText('');
  };

  let body;
  if (journalEmpty) {
    body = (
      <EmptyState
        icon={bookOutline}
        image={journalImg}
        title={t('memories.empty.title')}
        body={t('memories.empty.body')}
        action={<IonButton routerLink="/memories/new">{t('action.addMemory')}</IonButton>}
      />
    );
  } else if (view === 'calendar') {
    body = <Calendar filters={query} categories={categories.byId} />;
  } else if (view === 'gallery') {
    const list = photos.data ?? [];
    body =
      list.length > 0 ? (
        <>
          <div className="ap-gallery__bar">
            {selected ? (
              <>
                <button type="button" className="ap-link" onClick={() => setSelected(null)}>
                  {t('action.cancel')}
                </button>
                <span className="ap-gallery__picked" aria-live="polite">
                  {t('gallery.selected', { n: selected.size })}
                </span>
                <button
                  type="button"
                  className="ap-link"
                  onClick={() =>
                    setSelected(
                      selected.size === list.length
                        ? new Set()
                        : new Set(list.map((p) => p.mediaId)),
                    )
                  }
                >
                  {t(selected.size === list.length ? 'gallery.none' : 'gallery.all')}
                </button>
              </>
            ) : (
              <button type="button" className="ap-link" onClick={() => setSelected(new Set())}>
                <IonIcon icon={checkmarkCircleOutline} aria-hidden />
                {t('gallery.select')}
              </button>
            )}
          </div>
          <Gallery
            photos={list}
            selection={
              selected
                ? {
                    ids: selected,
                    toggle: (id) => {
                      const next = new Set(selected);
                      if (!next.delete(id)) next.add(id);
                      setSelected(next);
                    },
                  }
                : undefined
            }
          />
        </>
      ) : photos.loading ? null : searching ? (
        <NoResults onClear={clear} />
      ) : (
        <EmptyState
          icon={imagesOutline}
          image={galleryImg}
          title={t('memories.gallery.empty.title')}
          body={t('memories.gallery.empty.body')}
        />
      );
  } else {
    const list = memories.data ?? [];
    body =
      list.length === 0 ? (
        memories.loading ? null : searching ? (
          <NoResults onClear={clear} />
        ) : (
          <EmptyState
            icon={heartOutline}
            image={favoritesImg}
            title={t('memories.favorites.empty.title')}
            body={t('memories.favorites.empty.body')}
          />
        )
      ) : view === 'favorites' && favSort === 'category' ? (
        <CategoryGroups items={list} categories={categories.list} byId={categories.byId} />
      ) : (
        <Timeline items={list} categories={categories.byId} linkDays />
      );
  }

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonTitle>{t('tab.memories')}</IonTitle>
        </IonToolbar>
        {!journalEmpty && (
          <>
            <IonToolbar className="ap-header__tools">
              <IonSearchbar
                className="ap-search"
                value={text}
                debounce={200}
                searchIcon={searchOutline}
                placeholder={t('memories.search')}
                onIonInput={(e) => setText(e.detail.value ?? '')}
              />
            </IonToolbar>
            <IonToolbar className="ap-header__tools">
              <IonSegment
                scrollable
                value={view}
                onIonChange={(e) => {
                  setView(e.detail.value as View);
                  setSelected(null);
                }}
                aria-label={t('tab.memories')}
              >
                <IonSegmentButton value="timeline">
                  <IonLabel>{t('memories.view.timeline')}</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="calendar">
                  <IonLabel>{t('memories.view.calendar')}</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="gallery">
                  <IonLabel>{t('memories.view.gallery')}</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="favorites">
                  <IonLabel>{t('memories.view.favorites')}</IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </IonToolbar>
            <div
              className="ap-chips ap-chips--scroll"
              role="group"
              aria-label={t('memories.filters')}
            >
              <button
                type="button"
                className="ap-chip ap-chip--filter"
                aria-pressed={filterCount > 0}
                onClick={() => setSheetOpen(true)}
              >
                <IonIcon icon={optionsOutline} aria-hidden />
                {filterCount > 0
                  ? t('memories.filters.active', { n: filterCount })
                  : t('memories.filters')}
              </button>
              {view === 'favorites' && (
                <>
                  <button
                    type="button"
                    className="ap-chip"
                    aria-pressed={favSort === 'date'}
                    onClick={() => setFavSort('date')}
                  >
                    {t('memories.sort.date')}
                  </button>
                  <button
                    type="button"
                    className="ap-chip"
                    aria-pressed={favSort === 'category'}
                    onClick={() => setFavSort('category')}
                  >
                    {t('memories.sort.category')}
                  </button>
                  <span className="ap-chips__sep" aria-hidden />
                </>
              )}
              {categories.list.map((c) => (
                <CategoryChip
                  key={c.id}
                  category={c}
                  selected={filters.categoryIds.includes(c.id)}
                  onToggle={() =>
                    setFilters({ ...filters, categoryIds: toggle(filters.categoryIds, c.id) })
                  }
                />
              ))}
            </div>
          </>
        )}
      </IonHeader>
      <IonContent>
        {body}
        {selected && view === 'gallery' ? (
          <div className="ap-selbar" slot="fixed">
            <button
              type="button"
              className="ap-btn ap-btn--primary"
              disabled={selected.size === 0 || savingMedia}
              onClick={() => {
                setSavingMedia(true);
                const items = (photos.data ?? [])
                  .filter((p) => selected.has(p.mediaId))
                  .map((p) => ({ ...p, id: p.mediaId }));
                void saveToDevice(items)
                  .then((ok) => ok && setSelected(null))
                  .finally(() => setSavingMedia(false));
              }}
            >
              <IonIcon icon={downloadOutline} aria-hidden />
              {t('gallery.save', { n: selected.size })}
            </button>
          </div>
        ) : (
          <QuickAddFab />
        )}
      </IonContent>
      <FiltersSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        filters={filters}
        onChange={setFilters}
        categories={categories.list}
        tags={tags.data ?? []}
      />
    </IonPage>
  );
}

function NoResults({ onClear }: { onClear(): void }) {
  return (
    <EmptyState
      icon={searchOutline}
      title={t('memories.noResults.title')}
      body={t('memories.noResults.body')}
      action={
        <IonButton fill="clear" onClick={onClear}>
          {t('memories.clearFilters')}
        </IonButton>
      }
    />
  );
}
