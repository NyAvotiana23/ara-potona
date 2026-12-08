import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import { bookOutline, checkboxOutline, closeOutline, trashOutline } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { requestNotificationPermission } from '@/infrastructure/native';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { memoryHeadline } from '@/modules/memories/MemoryViews';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import { AppLink } from '@/shared/components';
import { toLocalDate, toLocalTime } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import {
  remindersRepository,
  WEEK,
  type ReminderInput,
  type Repeat,
  type Weekday,
} from './remindersRepository';

const KINDS: Repeat['kind'][] = ['none', 'daily', 'weekly', 'monthly'];

/** Next full hour, so a new reminder is never in the past. */
function nextHour(): string {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  return `${toLocalDate(d)}T${toLocalTime(d)}`;
}

/** Create or edit a reminder, optionally tied to a memory or a task (PRD 4.6). */
export function ReminderFormPage() {
  const { id } = useParams<{ id: string }>();
  const params = new URLSearchParams(useLocation().search);
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [alert] = useIonAlert();
  const [value, setValue] = useState<ReminderInput>(() => ({
    title: '',
    body: '',
    memoryId: params.get('memory'),
    taskId: params.get('task'),
    fireAt: nextHour(),
    repeat: { kind: 'none' },
  }));
  const [titleError, setTitleError] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<ReminderInput>) => setValue((v) => ({ ...v, ...patch }));

  useEffect(() => {
    if (!id) return;
    void remindersRepository()
      .get(id)
      .then((r) => r && setValue({ ...r, body: r.body ?? '' }), reportError);
  }, [id]);

  const linked = useQuery(async () => {
    if (value.taskId) return (await tasksRepository().get(value.taskId))?.title ?? null;
    if (value.memoryId) {
      const m = await memoriesRepository().get(value.memoryId);
      return m ? memoryHeadline(m) || t('reminders.memory') : null;
    }
    return null;
  }, [value.taskId, value.memoryId]);

  const date = value.fireAt.slice(0, 10);
  const time = value.fireAt.slice(11, 16);
  const setRepeat = (kind: Repeat['kind']) =>
    set({
      repeat:
        kind === 'weekly'
          ? { kind, days: [(new Date(value.fireAt).getDay() + 1) as Weekday] }
          : { kind },
    });

  async function save() {
    // A reminder for a task may keep the task's name as its title.
    const title = value.title.trim() || (value.taskId ? (linked.data ?? '') : '');
    if (!title) return setTitleError(true);
    if (value.repeat.kind === 'weekly' && value.repeat.days.length === 0) return;
    setSaving(true);
    try {
      const repo = remindersRepository();
      if (id) await repo.update(id, { ...value, title });
      else await repo.create({ ...value, title });
      invalidate();
      router.goBack();
      // Asked after saving: an unanswered prompt must never hold the reminder back.
      const granted = await requestNotificationPermission().catch(() => false);
      void toast(
        granted
          ? { message: t('reminders.saved'), duration: 2000 }
          : { message: t('notif.denied'), duration: 4000 },
      );
      if (granted) invalidate(); // re-plan now that notifications are allowed
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    } finally {
      setSaving(false);
    }
  }

  function remove() {
    void alert({
      header: t('reminders.delete.title'),
      buttons: [
        { text: t('action.cancel'), role: 'cancel' },
        {
          text: t('action.delete'),
          role: 'destructive',
          handler: () => {
            void remindersRepository()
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

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={() => router.goBack()} aria-label={t('action.close')}>
              <IonIcon slot="icon-only" icon={closeOutline} />
            </IonButton>
          </IonButtons>
          <IonTitle>{t(id ? 'reminders.edit' : 'reminders.new')}</IonTitle>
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
              placeholder={(value.taskId && linked.data) || t('reminders.title.placeholder')}
              aria-label={t('form.title')}
              aria-invalid={titleError}
              maxLength={200}
              onChange={(e) => {
                set({ title: e.target.value });
                setTitleError(false);
              }}
            />
            {titleError && (
              <p className="ap-error" role="alert">
                {t('reminders.title.required')}
              </p>
            )}
            <textarea
              className="ap-writing__body"
              value={value.body ?? ''}
              placeholder={t('reminders.body.placeholder')}
              rows={2}
              maxLength={500}
              onChange={(e) => set({ body: e.target.value })}
            />
          </div>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('reminders.repeat')}</h3>
            <div
              className="ap-chips ap-chips--wrap"
              role="radiogroup"
              aria-label={t('reminders.repeat')}
            >
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={value.repeat.kind === k}
                  aria-pressed={value.repeat.kind === k}
                  className="ap-chip"
                  onClick={() => setRepeat(k)}
                >
                  {t(`reminders.repeat.${k}`)}
                </button>
              ))}
            </div>
            {value.repeat.kind === 'weekly' && (
              <div className="ap-chips ap-chips--wrap" aria-label={t('reminders.days')}>
                {WEEK.map((d) => {
                  const days = value.repeat.kind === 'weekly' ? value.repeat.days : [];
                  const on = days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      className="ap-chip"
                      onClick={() =>
                        set({
                          repeat: {
                            kind: 'weekly',
                            days: on ? days.filter((x) => x !== d) : [...days, d],
                          },
                        })
                      }
                    >
                      {t(`reminders.day.${d}`)}
                    </button>
                  );
                })}
              </div>
            )}
            {value.repeat.kind === 'weekly' && value.repeat.days.length === 0 && (
              <p className="ap-error" role="alert">
                {t('reminders.days.required')}
              </p>
            )}
          </section>

          <section className="ap-group">
            {value.repeat.kind !== 'none' && (
              <h3 className="ap-group__label">{t('reminders.from')}</h3>
            )}
            <span className="ap-due">
              <input
                className="ap-input"
                type="date"
                required
                value={date}
                aria-label={t(value.repeat.kind === 'none' ? 'reminders.date' : 'reminders.from')}
                onChange={(e) => e.target.value && set({ fireAt: `${e.target.value}T${time}` })}
              />
              <input
                className="ap-input ap-input--time"
                type="time"
                required
                value={time}
                aria-label={t('reminders.time')}
                onChange={(e) => e.target.value && set({ fireAt: `${date}T${e.target.value}` })}
              />
            </span>
          </section>

          {(value.taskId || value.memoryId) && (
            <section className="ap-group">
              <h3 className="ap-group__label">{t('reminders.linked')}</h3>
              <span className="ap-due">
                <AppLink
                  href={value.taskId ? `/tasks/${value.taskId}` : `/memories/${value.memoryId}`}
                  className="ap-link"
                >
                  <IonIcon icon={value.taskId ? checkboxOutline : bookOutline} aria-hidden />
                  {linked.data ?? ''}
                </AppLink>
                <button
                  type="button"
                  className="ap-iconbtn"
                  aria-label={t('reminders.unlink')}
                  onClick={() => set({ taskId: null, memoryId: null })}
                >
                  <IonIcon icon={closeOutline} aria-hidden />
                </button>
              </span>
            </section>
          )}

          {id && (
            <button type="button" className="ap-btn ap-btn--danger" onClick={remove}>
              <IonIcon icon={trashOutline} aria-hidden />
              {t('reminders.delete')}
            </button>
          )}
        </form>
      </IonContent>
    </IonPage>
  );
}
