import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import { addOutline, bookOutline, closeOutline, trashOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCategories } from '@/modules/categories/useCategories';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { memoryHeadline } from '@/modules/memories/MemoryViews';
import { RemindersSection } from '@/modules/reminders/RemindersSection';
import { AppLink } from '@/shared/components';
import { formatShortDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { TagsField } from '@/shared/TagsField';
import type { TaskPriority, TaskStatus } from '@/shared/types/models';
import { invalidate, useQuery } from '@/shared/useQuery';
import { PRIORITIES, STATUSES, tasksRepository, type TaskInput } from './tasksRepository';

const blank = (): TaskInput => ({
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  dueDate: null,
  memoryId: null,
  tags: [],
  subtasks: [],
});

/** Create or edit a task: sub-tasks, priority, due date, tags, linked memory (PRD 4.5.2). */
export function TaskFormPage() {
  const { id } = useParams<{ id: string }>();
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [alert] = useIonAlert();
  const categories = useCategories();
  const [value, setValue] = useState<TaskInput>(blank);
  const [initial, setInitial] = useState(() => JSON.stringify(blank()));
  const [newSub, setNewSub] = useState('');
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const tagSuggestions = useQuery(() => tasksRepository().tags(), []);
  // ponytail: 100 latest memories to link; add a search picker if users need older ones.
  const memories = useQuery(() => memoriesRepository().list({}, 100), []);

  useEffect(() => {
    if (!id) return;
    void tasksRepository()
      .get(id)
      .then((task) => {
        if (!task) return;
        const loaded: TaskInput = {
          title: task.title,
          description: task.description ?? '',
          status: task.status,
          priority: task.priority,
          dueDate: task.dueDate,
          memoryId: task.memoryId,
          tags: task.tags,
          subtasks: task.subtasks,
        };
        setValue(loaded);
        setInitial(JSON.stringify(loaded));
      }, reportError);
  }, [id]);

  const set = (patch: Partial<TaskInput>) => setValue((v) => ({ ...v, ...patch }));
  const dirty = JSON.stringify(value) !== initial;

  async function save() {
    if (!value.title.trim()) return setTitleError(true);
    setSaving(true);
    const subtasks = newSub.trim()
      ? [...value.subtasks, { title: newSub, done: false }]
      : value.subtasks;
    try {
      const repo = tasksRepository();
      if (id) await repo.update(id, { ...value, subtasks });
      else await repo.create({ ...value, subtasks });
      setInitial(JSON.stringify(value));
      invalidate();
      router.goBack();
      void toast({ message: t(id ? 'tasks.updated' : 'tasks.saved'), duration: 2000 });
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setSaving(false);
    }
  }

  function close() {
    if (!dirty) return router.goBack();
    void alert({
      header: t('form.leave.title'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        { text: t('form.leave.discard'), role: 'destructive', handler: () => router.goBack() },
      ],
    });
  }

  function remove() {
    void alert({
      header: t('tasks.delete.title'),
      message: t('tasks.delete.body'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.delete'),
          role: 'destructive',
          handler: () => {
            void tasksRepository()
              .remove(id!)
              .then(() => {
                invalidate();
                router.goBack();
              })
              .catch((error: unknown) => {
                reportError(error);
                void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
              });
          },
        },
      ],
    });
  }

  function addSub() {
    if (!newSub.trim()) return;
    set({ subtasks: [...value.subtasks, { title: newSub.trim(), done: false }] });
    setNewSub('');
  }

  const linked = memories.data?.find((m) => m.id === value.memoryId);

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={close} aria-label={t('action.close')}>
              <IonIcon slot="icon-only" icon={closeOutline} />
            </IonButton>
          </IonButtons>
          <IonTitle>{t(id ? 'tasks.edit' : 'tasks.new')}</IonTitle>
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
              value={value.title}
              placeholder={t('tasks.title.placeholder')}
              aria-label={t('form.title')}
              aria-invalid={titleError}
              maxLength={200}
              enterKeyHint="next"
              onChange={(e) => {
                set({ title: e.target.value });
                setTitleError(false);
              }}
            />
            {titleError && (
              <p className="ap-error" role="alert">
                {t('tasks.title.required')}
              </p>
            )}
            <textarea
              className="ap-writing__body"
              value={value.description ?? ''}
              placeholder={t('tasks.description.placeholder')}
              rows={3}
              maxLength={20_000}
              onChange={(e) => set({ description: e.target.value })}
            />
          </div>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('tasks.status')}</h3>
            <IonSegment
              value={value.status}
              onIonChange={(e) => set({ status: e.detail.value as TaskStatus })}
              aria-label={t('tasks.status')}
            >
              {STATUSES.map((s) => (
                <IonSegmentButton key={s} value={s}>
                  <IonLabel>{t(`tasks.status.${s}`)}</IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('tasks.priority')}</h3>
            <div className="ap-chips" role="radiogroup" aria-label={t('tasks.priority')}>
              {PRIORITIES.map((p: TaskPriority) => (
                <button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={value.priority === p}
                  aria-pressed={value.priority === p}
                  className="ap-chip"
                  onClick={() => set({ priority: p })}
                >
                  {t(`tasks.priority.${p}`)}
                </button>
              ))}
            </div>
          </section>

          <section className="ap-group">
            <label className="ap-field">
              <span className="ap-group__label">{t('tasks.due')}</span>
              <span className="ap-due">
                <input
                  className="ap-input"
                  type="date"
                  value={value.dueDate ?? ''}
                  onChange={(e) => set({ dueDate: e.target.value || null })}
                />
                {value.dueDate && (
                  <button
                    type="button"
                    className="ap-iconbtn"
                    aria-label={t('tasks.due.clear')}
                    onClick={() => set({ dueDate: null })}
                  >
                    <IonIcon icon={closeOutline} aria-hidden />
                  </button>
                )}
              </span>
            </label>
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('tasks.subtasks')}</h3>
            <ul className="ap-subtasks">
              {value.subtasks.map((s, i) => (
                <li key={s.id ?? `new-${i}`}>
                  <input
                    type="checkbox"
                    checked={s.done}
                    aria-label={t('tasks.subtask.done', { name: s.title })}
                    onChange={(e) =>
                      set({
                        subtasks: value.subtasks.map((x, j) =>
                          j === i ? { ...x, done: e.target.checked } : x,
                        ),
                      })
                    }
                  />
                  <input
                    className="ap-subtasks__title"
                    value={s.title}
                    data-done={s.done}
                    maxLength={200}
                    aria-label={t('tasks.subtask')}
                    onChange={(e) =>
                      set({
                        subtasks: value.subtasks.map((x, j) =>
                          j === i ? { ...x, title: e.target.value } : x,
                        ),
                      })
                    }
                  />
                  <button
                    type="button"
                    className="ap-iconbtn"
                    aria-label={t('tasks.subtask.remove', { name: s.title })}
                    onClick={() => set({ subtasks: value.subtasks.filter((_, j) => j !== i) })}
                  >
                    <IonIcon icon={closeOutline} aria-hidden />
                  </button>
                </li>
              ))}
              <li>
                <IonIcon icon={addOutline} className="ap-subtasks__plus" aria-hidden />
                <input
                  className="ap-subtasks__title"
                  value={newSub}
                  maxLength={200}
                  placeholder={t('tasks.subtask.add')}
                  aria-label={t('tasks.subtask.add')}
                  enterKeyHint="done"
                  onChange={(e) => setNewSub(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    addSub();
                  }}
                  onBlur={addSub}
                />
              </li>
            </ul>
          </section>

          <TagsField
            value={value.tags}
            onChange={(tags) => set({ tags })}
            suggestions={tagSuggestions.data ?? []}
          />

          <section className="ap-group">
            <h3 className="ap-group__label">{t('tasks.memory')}</h3>
            {value.memoryId ? (
              <span className="ap-due">
                <AppLink href={`/memories/${value.memoryId}`} className="ap-link">
                  <IonIcon icon={bookOutline} aria-hidden />
                  {linked
                    ? `${memoryHeadline(linked, categories.byId.get(linked.categoryId)?.name)} · ${formatShortDate(linked.localDate)}`
                    : t('tasks.memory.open')}
                </AppLink>
                <button
                  type="button"
                  className="ap-iconbtn"
                  aria-label={t('tasks.memory.unlink')}
                  onClick={() => set({ memoryId: null })}
                >
                  <IonIcon icon={closeOutline} aria-hidden />
                </button>
              </span>
            ) : (
              <>
                {id &&
                  value.status === 'done' &&
                  // Saved first, so the new memory links to the stored task.
                  (dirty ? (
                    <p className="ap-field__label">{t('tasks.memory.saveFirst')}</p>
                  ) : (
                    <AppLink href={`/memories/new?task=${id}`} className="ap-btn ap-btn--tonal">
                      <IonIcon icon={addOutline} aria-hidden />
                      {t('tasks.toMemory')}
                    </AppLink>
                  ))}
                {(memories.data?.length ?? 0) > 0 && (
                  <IonSelect
                    className="ap-review__pick"
                    label={t('tasks.memory.link')}
                    interface="action-sheet"
                    value={null}
                    onIonChange={(e) => set({ memoryId: e.detail.value as string })}
                  >
                    {memories.data!.map((m) => (
                      <IonSelectOption key={m.id} value={m.id}>
                        {`${memoryHeadline(m, categories.byId.get(m.categoryId)?.name)} · ${formatShortDate(m.localDate)}`}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                )}
              </>
            )}
          </section>

          {id && <RemindersSection taskId={id} />}

          {id && (
            <button type="button" className="ap-btn ap-btn--danger" onClick={remove}>
              <IonIcon icon={trashOutline} aria-hidden />
              {t('tasks.delete')}
            </button>
          )}
        </form>
      </IonContent>
    </IonPage>
  );
}
