import {
  IonButton,
  IonContent,
  IonHeader,
  IonModal,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import type { CategoryWithCount } from '@/modules/categories/categoriesRepository';
import { catStyle } from '@/modules/categories/CategoryIcon';
import { AppLink } from '@/shared/components';
import { toLocalDate } from '@/shared/dates';
import { t } from '@/shared/i18n';
import type { Tag } from '@/shared/types/models';
import type { MemoryFilters } from './memoriesRepository';

export type SheetFilters = Required<Omit<MemoryFilters, 'text' | 'placeId'>>;

export const emptyFilters: SheetFilters = {
  categoryIds: [],
  tagIds: [],
  from: '',
  to: '',
  favoritesOnly: false,
};

export function activeFilterCount(f: SheetFilters): number {
  return (
    f.categoryIds.length + f.tagIds.length + (f.from || f.to ? 1 : 0) + (f.favoritesOnly ? 1 : 0)
  );
}

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

function ranges(today = new Date()) {
  const y = today.getFullYear();
  const m = today.getMonth();
  const to = toLocalDate(today);
  return [
    { label: t('filters.last7'), from: toLocalDate(new Date(y, m, today.getDate() - 6)), to },
    { label: t('filters.thisMonth'), from: toLocalDate(new Date(y, m, 1)), to },
    { label: t('filters.thisYear'), from: toLocalDate(new Date(y, 0, 1)), to },
  ];
}

export function CategoryChip(props: {
  category: CategoryWithCount;
  selected: boolean;
  onToggle(): void;
}) {
  return (
    <button
      type="button"
      className="ap-chip ap-chip--cat"
      style={catStyle(props.category.color)}
      aria-pressed={props.selected}
      onClick={props.onToggle}
    >
      <span className="ap-chip__dot" aria-hidden />
      {props.category.name}
    </button>
  );
}

/** Bottom sheet: filters apply live, so the list behind updates while the sheet is half open. */
export function FiltersSheet(props: {
  open: boolean;
  onClose(): void;
  filters: SheetFilters;
  onChange(next: SheetFilters): void;
  categories: CategoryWithCount[];
  tags: Tag[];
}) {
  const f = props.filters;
  const set = (patch: Partial<SheetFilters>) => props.onChange({ ...f, ...patch });

  return (
    <IonModal
      isOpen={props.open}
      onDidDismiss={props.onClose}
      initialBreakpoint={0.75}
      breakpoints={[0, 0.75, 1]}
      className="ap-sheet"
    >
      <IonHeader>
        <IonToolbar>
          <IonTitle>{t('memories.filters')}</IonTitle>
          <IonButton
            slot="end"
            fill="clear"
            disabled={activeFilterCount(f) === 0}
            onClick={() => props.onChange(emptyFilters)}
          >
            {t('action.clear')}
          </IonButton>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="ap-sheet__body">
          <section className="ap-group">
            <h3 className="ap-group__label">{t('filters.period')}</h3>
            <div className="ap-chips ap-chips--wrap">
              {ranges().map((r) => (
                <button
                  key={r.label}
                  type="button"
                  className="ap-chip"
                  aria-pressed={f.from === r.from && f.to === r.to}
                  onClick={() =>
                    f.from === r.from && f.to === r.to
                      ? set({ from: '', to: '' })
                      : set({ from: r.from, to: r.to })
                  }
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="ap-row-2">
              <label className="ap-field">
                <span className="ap-field__label">{t('filters.from')}</span>
                <input
                  className="ap-input"
                  type="date"
                  value={f.from}
                  max={f.to || undefined}
                  onChange={(e) => set({ from: e.target.value })}
                />
              </label>
              <label className="ap-field">
                <span className="ap-field__label">{t('filters.to')}</span>
                <input
                  className="ap-input"
                  type="date"
                  value={f.to}
                  min={f.from || undefined}
                  onChange={(e) => set({ to: e.target.value })}
                />
              </label>
            </div>
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('filters.categories')}</h3>
            <div className="ap-chips ap-chips--wrap">
              {props.categories.map((c) => (
                <CategoryChip
                  key={c.id}
                  category={c}
                  selected={f.categoryIds.includes(c.id)}
                  onToggle={() => set({ categoryIds: toggle(f.categoryIds, c.id) })}
                />
              ))}
            </div>
            <AppLink href="/profile/categories" className="ap-link" onClickCapture={props.onClose}>
              {t('filters.manageCategories')}
            </AppLink>
          </section>

          {props.tags.length > 0 && (
            <section className="ap-group">
              <h3 className="ap-group__label">{t('filters.tags')}</h3>
              <div className="ap-chips ap-chips--wrap">
                {props.tags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    className="ap-chip"
                    aria-pressed={f.tagIds.includes(tag.id)}
                    onClick={() => set({ tagIds: toggle(f.tagIds, tag.id) })}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="ap-group">
            <IonToggle
              className="ap-toggle"
              alignment="center"
              checked={f.favoritesOnly}
              onIonChange={(e) => set({ favoritesOnly: e.detail.checked })}
            >
              {t('filters.favoritesOnly')}
            </IonToggle>
          </section>

          <IonButton expand="block" className="ap-sheet__done" onClick={props.onClose}>
            {t('action.done')}
          </IonButton>
        </div>
      </IonContent>
    </IonModal>
  );
}
