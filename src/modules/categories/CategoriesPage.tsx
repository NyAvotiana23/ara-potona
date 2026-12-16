import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonReorder,
  IonReorderGroup,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { addOutline, lockClosedOutline, reorderTwoOutline } from 'ionicons/icons';
import { useState } from 'react';
import { PageLayout } from '@/shared/components';
import { reportError } from '@/shared/errors';
import { t, tp, type MessageKey } from '@/shared/i18n';
import { invalidate } from '@/shared/useQuery';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  categoriesRepository,
  type CategoryInput,
  type CategoryWithCount,
} from './categoriesRepository';
import { CategoryIcon, catStyle, ICONS } from './CategoryIcon';
import { useCategories } from './useCategories';

type Editing = { category: CategoryWithCount | null } | null;

export function CategoriesPage() {
  const { list } = useCategories();
  const [editing, setEditing] = useState<Editing>(null);
  const [sorting, setSorting] = useState(false);
  const [toast] = useIonToast();

  async function move(from: number, to: number, complete: () => void) {
    complete(); // the DOM moves at once; the saved order follows
    if (from === to) return;
    const ids = list.map((c) => c.id);
    ids.splice(to, 0, ...ids.splice(from, 1));
    try {
      await categoriesRepository().reorder(ids);
      invalidate();
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  return (
    <PageLayout
      title={t('categories.title')}
      back="/profile"
      actions={
        sorting ? (
          <IonButton onClick={() => setSorting(false)}>{t('categories.sort.done')}</IonButton>
        ) : (
          <>
            <IonButton onClick={() => setSorting(true)} aria-label={t('categories.sort')}>
              <IonIcon slot="icon-only" icon={reorderTwoOutline} />
            </IonButton>
            <IonButton onClick={() => setEditing({ category: null })}>
              <IonIcon slot="start" icon={addOutline} aria-hidden />
              {t('categories.add')}
            </IonButton>
          </>
        )
      }
    >
      {sorting && <p className="ap-footnote ap-footnote--top">{t('categories.sort.hint')}</p>}
      <IonReorderGroup
        className="ap-catlist"
        disabled={!sorting}
        onIonReorderEnd={(e) => void move(e.detail.from, e.detail.to, () => e.detail.complete())}
      >
        {list.map((c) => (
          <div key={c.id} className="ap-catlist__item">
            <button
              type="button"
              className="ap-catlist__row"
              disabled={sorting}
              onClick={() => setEditing({ category: c })}
            >
              <CategoryIcon category={c} />
              <span className="ap-catlist__text">
                <span className="ap-catlist__name">{c.name}</span>
                <span className="ap-catlist__count">{tp('memories.count', c.memoryCount)}</span>
              </span>
              {c.systemKey && (
                <span className="ap-catlist__system">
                  <IonIcon icon={lockClosedOutline} aria-hidden />
                  {t('categories.system')}
                </span>
              )}
            </button>
            <IonReorder
              className="ap-catlist__handle"
              aria-label={t('categories.sort.handle', { name: c.name })}
            />
          </div>
        ))}
      </IonReorderGroup>
      <p className="ap-footnote">{t('categories.delete.systemHint')}</p>
      <CategoryEditor editing={editing} others={list} onClose={() => setEditing(null)} />
    </PageLayout>
  );
}

function CategoryEditor(props: { editing: Editing; others: CategoryWithCount[]; onClose(): void }) {
  const current = props.editing?.category ?? null;
  const [value, setValue] = useState<CategoryInput>({
    name: '',
    color: CATEGORY_COLORS[0],
    icon: 'happy',
  });
  const [error, setError] = useState(false);
  const [alert] = useIonAlert();
  const [toast] = useIonToast();

  const fail = (e: unknown) => {
    reportError(e);
    void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
  };

  async function save() {
    if (!value.name.trim()) return setError(true);
    try {
      const repo = categoriesRepository();
      if (current) await repo.update(current.id, value);
      else await repo.create(value);
      invalidate();
      props.onClose();
    } catch (e) {
      fail(e);
    }
  }

  function remove() {
    if (!current) return;
    const targets = props.others.filter((c) => c.id !== current.id);
    const run = (to: string | null) =>
      categoriesRepository()
        .remove(current.id, to)
        .then(() => {
          invalidate();
          props.onClose();
        }, fail);
    void alert({
      header: t('categories.delete.title', { name: current.name }),
      message:
        current.memoryCount > 0
          ? `${tp('memories.count', current.memoryCount)}. ${t('categories.delete.move')}`
          : t('categories.delete.empty'),
      inputs:
        current.memoryCount > 0
          ? targets.map((c, i) => ({
              type: 'radio' as const,
              label: c.name,
              value: c.id,
              checked: i === 0,
            }))
          : undefined,
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.delete'),
          role: 'destructive',
          handler: (to?: string) =>
            void run(current.memoryCount > 0 ? (to ?? targets[0]!.id) : null),
        },
      ],
    });
  }

  return (
    <IonModal
      isOpen={props.editing !== null}
      onWillPresent={() => {
        setError(false);
        setValue(
          current
            ? { name: current.name, color: current.color, icon: current.icon }
            : {
                name: '',
                color: CATEGORY_COLORS[(props.others.length + 3) % CATEGORY_COLORS.length]!,
                icon: 'happy',
              },
        );
      }}
      onDidDismiss={props.onClose}
      initialBreakpoint={1}
      breakpoints={[0, 1]}
      className="ap-sheet ap-sheet--auto"
    >
      <IonHeader>
        <IonToolbar>
          <IonTitle>{t(current ? 'categories.edit' : 'categories.new')}</IonTitle>
          <IonButton
            slot="end"
            fill="solid"
            className="ap-save"
            color="primary"
            onClick={() => void save()}
          >
            {t('action.save')}
          </IonButton>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="ap-sheet__body" style={catStyle(value.color)}>
          <div className="ap-catpreview">
            <CategoryIcon category={value} size="lg" />
            <label className="ap-field ap-field--grow">
              <span className="ap-field__label">{t('categories.name')}</span>
              <input
                className="ap-input"
                value={value.name}
                maxLength={40}
                aria-invalid={error}
                onChange={(e) => {
                  setError(false);
                  setValue({ ...value, name: e.target.value });
                }}
              />
            </label>
          </div>
          {error && (
            <p className="ap-error" role="alert">
              {t('categories.name.required')}
            </p>
          )}

          <fieldset className="ap-group">
            <legend className="ap-group__label">{t('categories.color')}</legend>
            <div className="ap-swatches" role="radiogroup">
              {CATEGORY_COLORS.map((color, i) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={value.color === color}
                  aria-label={t('categories.color.label', { n: i + 1 })}
                  className="ap-swatch"
                  style={catStyle(color)}
                  onClick={() => setValue({ ...value, color })}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="ap-group">
            <legend className="ap-group__label">{t('categories.icon')}</legend>
            <div className="ap-iconpick" role="radiogroup">
              {CATEGORY_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  role="radio"
                  aria-checked={value.icon === icon}
                  aria-label={t(`icon.${icon}` as MessageKey)}
                  className="ap-iconpick__item"
                  onClick={() => setValue({ ...value, icon })}
                >
                  <IonIcon icon={ICONS[icon]} aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>

          {current && !current.systemKey && (
            <IonButton fill="clear" color="danger" className="ap-sheet__delete" onClick={remove}>
              {t('action.delete')}
            </IonButton>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
}
