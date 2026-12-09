import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  useIonAlert,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import { cameraOutline, closeOutline, heart, imagesOutline, videocamOutline } from 'ionicons/icons';
import { useEffect, useRef, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useLocation, useParams } from 'react-router-dom';
import { z } from 'zod';
import { deleteFiles, importPhoto, importVideo } from '@/infrastructure/media';
import { pickGalleryPhotos, pickPhoto } from '@/infrastructure/native';
import { CategoryIcon, catStyle } from '@/modules/categories/CategoryIcon';
import { useCategories } from '@/modules/categories/useCategories';
import { currentTimezone, toLocalDate, toLocalTime } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { MediaImage, MediaThumb } from '@/shared/MediaImage';
import { invalidate, useQuery } from '@/shared/useQuery';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import { TagsField } from '@/shared/TagsField';
import { useZodForm } from '@/shared/useZodForm';
import { PlacePicker, usePickedPlace } from '@/modules/places/PlacePicker';
import { AudioClip, AudioRecorder } from './Audio';
import {
  memoriesRepository,
  type AudioFile,
  type PhotoFile,
  type VideoFile,
} from './memoriesRepository';

const schema = z.object({
  categoryId: z.string().min(1, t('form.category.required')),
  title: z.string().max(200),
  description: z.string().max(20_000),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  localTime: z.string().regex(/^\d{2}:\d{2}$/),
  isFavorite: z.boolean(),
  importance: z.number().int().min(1).max(5).nullable(),
  tags: z.array(z.string().min(1).max(40)),
  photos: z.array(
    z.object({
      id: z.string(),
      filePath: z.string(),
      thumbnailPath: z.string().nullable(),
      mimeType: z.string(),
      sizeBytes: z.number().nullable(),
    }),
  ),
  placeId: z.string().nullable(),
  videos: z.array(
    z.object({
      id: z.string(),
      filePath: z.string(),
      thumbnailPath: z.string().nullable(),
      mimeType: z.string(),
      sizeBytes: z.number().nullable(),
      durationMs: z.number().nullable(),
    }),
  ),
  audios: z.array(
    z.object({
      id: z.string(),
      filePath: z.string(),
      mimeType: z.string(),
      sizeBytes: z.number().nullable(),
      durationMs: z.number().nullable(),
    }),
  ),
});
type FormValues = z.infer<typeof schema>;

const DRAFT_KEY = 'ap.draft.memory';

function blank(): FormValues {
  const now = new Date();
  return {
    categoryId: '',
    title: '',
    description: '',
    localDate: toLocalDate(now),
    localTime: toLocalTime(now),
    isFavorite: false,
    importance: null,
    tags: [],
    photos: [],
    placeId: null,
    videos: [],
    audios: [],
  };
}

function readDraft(): FormValues | null {
  try {
    if (!localStorage.getItem(DRAFT_KEY)) return null;
    const parsed = schema.safeParse({
      ...blank(), // drafts saved by an older version lack newer fields
      ...JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null'),
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function MemoryFormPage() {
  const { id } = useParams<{ id: string }>();
  const editing = Boolean(id);
  const params = new URLSearchParams(useLocation().search);
  const placeParam = params.get('place');
  // "Ajouter un souvenir" from a past day (calendar, review): start on that date.
  const dateParam = params.get('date')?.match(/^\d{4}-\d{2}-\d{2}$/)?.[0];
  // "En faire un souvenir" from a finished task (PRD 4.5.4): pre-filled, linked on save.
  const taskParam = params.get('task');
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [alert] = useIonAlert();
  const categories = useCategories();
  const tagSuggestions = useQuery(() => memoriesRepository().listTags(), []);
  const [importing, setImporting] = useState(0);
  const [saving, setSaving] = useState(false);
  /** Photos imported in this session: their files go if the user abandons the form. */
  const fresh = useRef(new Set<string>());

  const form = useZodForm(schema, { defaultValues: blank() });
  const { control, handleSubmit, reset, setValue, getValues, formState } = form;
  const photos = useWatch({ control, name: 'photos' });
  const videos = useWatch({ control, name: 'videos' });
  const audios = useWatch({ control, name: 'audios' });
  const videoInput = useRef<HTMLInputElement>(null);
  const values = useWatch({ control });

  // Load the memory (edit) or restore the draft (new).
  useEffect(() => {
    if (id) {
      void memoriesRepository()
        .get(id)
        .then((m) => {
          if (!m) return;
          reset({
            categoryId: m.categoryId,
            title: m.title ?? '',
            description: m.description ?? '',
            localDate: m.localDate,
            localTime: m.localTime,
            isFavorite: m.isFavorite,
            importance: m.importance,
            tags: m.tags.map((x) => x.name),
            photos: m.media
              .filter((x) => x.type === 'photo')
              .map((x) => ({
                id: x.id,
                filePath: x.filePath,
                thumbnailPath: x.thumbnailPath,
                mimeType: x.mimeType,
                sizeBytes: x.sizeBytes,
              })),
            placeId: m.placeId,
            videos: m.media
              .filter((x) => x.type === 'video')
              .map((x) => ({
                id: x.id,
                filePath: x.filePath,
                thumbnailPath: x.thumbnailPath,
                mimeType: x.mimeType,
                sizeBytes: x.sizeBytes,
                durationMs: x.durationMs,
              })),
            audios: m.media
              .filter((x) => x.type === 'audio')
              .map((x) => ({
                id: x.id,
                filePath: x.filePath,
                mimeType: x.mimeType,
                sizeBytes: x.sizeBytes,
                durationMs: x.durationMs,
              })),
          });
        });
      return;
    }
    const draft = readDraft();
    // "Ajouter un souvenir ici" from a place: start with that place.
    if (placeParam) setValue('placeId', placeParam, { shouldDirty: true });
    if (dateParam) setValue('localDate', dateParam, { shouldDirty: true });
    if (taskParam) {
      void tasksRepository()
        .get(taskParam)
        .then((task) => {
          if (!task) return;
          setValue('title', task.title, { shouldDirty: true });
          if (task.description) setValue('description', task.description, { shouldDirty: true });
          if (task.completedAt) {
            setValue('localDate', toLocalDate(new Date(task.completedAt)), { shouldDirty: true });
          }
        }, reportError);
      return; // a fresh memory: no draft restore
    }
    if (!draft) return;
    if (placeParam) draft.placeId = placeParam;
    if (dateParam) draft.localDate = dateParam;
    reset(draft, { keepDefaultValues: true });
    [...draft.photos, ...draft.videos, ...draft.audios].forEach((p) => fresh.current.add(p.id));
    void toast({
      message: t('form.draftRestored'),
      duration: 4000,
      position: 'bottom',
      buttons: [{ text: t('action.clear'), handler: () => void discard() }],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Back from "Nouveau lieu" opened by the place picker: that place is the memory's place.
  usePickedPlace((placeId) => setValue('placeId', placeId, { shouldDirty: true }));

  // Autosave the draft of a new memory (PRD 3.3: forms survive interruptions).
  useEffect(() => {
    if (editing || taskParam || !formState.isDirty) return;
    const timer = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(values)), 400);
    return () => clearTimeout(timer);
  }, [values, editing, taskParam, formState.isDirty]);

  async function discard() {
    const drop = [...getValues('photos'), ...getValues('videos')].filter((p) =>
      fresh.current.has(p.id),
    );
    await deleteFiles([
      ...drop.flatMap((p) => [p.filePath, p.thumbnailPath ?? p.filePath]),
      ...getValues('audios')
        .filter((a) => fresh.current.has(a.id))
        .map((a) => a.filePath),
    ]);
    fresh.current.clear();
    localStorage.removeItem(DRAFT_KEY);
    reset(blank());
  }

  function close() {
    if (!formState.isDirty) return router.goBack();
    if (editing || taskParam) {
      return void alert({
        header: t('form.leave.title'),
        buttons: [
          { text: t('action.cancel'), role: 'cancel' },
          {
            text: t('form.leave.discard'),
            role: 'destructive',
            handler: () => {
              void discard().then(() => router.goBack());
            },
          },
        ],
      });
    }
    void alert({
      header: t('form.keepDraft.title'),
      message: t('form.keepDraft.body'),
      buttons: [
        {
          text: t('action.delete'),
          role: 'destructive',
          handler: () => {
            void discard().then(() => router.goBack());
          },
        },
        { text: t('form.keepDraft.keep'), handler: () => router.goBack() },
      ],
    });
  }

  async function addPhotos(source: 'camera' | 'gallery') {
    const paths =
      source === 'camera'
        ? [(await pickPhoto('camera'))?.webPath].filter((p): p is string => !!p)
        : await pickGalleryPhotos();
    setImporting((n) => n + paths.length);
    for (const path of paths) {
      try {
        const file = await importPhoto(path);
        fresh.current.add(file.id);
        setValue('photos', [...getValues('photos'), file], { shouldDirty: true });
      } catch (error) {
        reportError(error);
        void toast({ message: t('error.photo'), duration: 3000 });
      } finally {
        setImporting((n) => n - 1);
      }
    }
  }

  function removePhoto(p: PhotoFile) {
    setValue(
      'photos',
      getValues('photos').filter((x) => x.id !== p.id),
      { shouldDirty: true },
    );
    // Files of photos already saved are deleted only when the memory is saved.
    if (fresh.current.delete(p.id)) void deleteFiles([p.filePath, p.thumbnailPath ?? p.filePath]);
  }

  async function addVideos(files: FileList | null) {
    const list = [...(files ?? [])];
    setImporting((n) => n + list.length);
    for (const file of list) {
      try {
        const video = await importVideo(file);
        fresh.current.add(video.id);
        setValue('videos', [...getValues('videos'), video], { shouldDirty: true });
      } catch (error) {
        reportError(error);
        void toast({ message: t('error.video'), duration: 3000 });
      } finally {
        setImporting((n) => n - 1);
      }
    }
  }

  function removeVideo(v: VideoFile) {
    setValue(
      'videos',
      getValues('videos').filter((x) => x.id !== v.id),
      { shouldDirty: true },
    );
    if (fresh.current.delete(v.id)) void deleteFiles([v.filePath, v.thumbnailPath ?? v.filePath]);
  }

  function addAudio(file: AudioFile) {
    fresh.current.add(file.id);
    setValue('audios', [...getValues('audios'), file], { shouldDirty: true });
  }

  function removeAudio(a: AudioFile) {
    setValue(
      'audios',
      getValues('audios').filter((x) => x.id !== a.id),
      { shouldDirty: true },
    );
    if (fresh.current.delete(a.id)) void deleteFiles([a.filePath]);
  }

  const save = handleSubmit(
    async (v) => {
      setSaving(true);
      const input = {
        ...v,
        title: v.title || null,
        description: v.description || null,
        timezone: currentTimezone(),
      };
      try {
        const repo = memoriesRepository();
        if (id) {
          await deleteFiles(await repo.update(id, input));
        } else {
          const newId = await repo.create(input);
          if (taskParam) await tasksRepository().linkMemory(taskParam, newId);
          localStorage.removeItem(DRAFT_KEY);
          router.push(`/memories/${newId}`, 'forward', 'replace');
        }
        fresh.current.clear();
        reset(v);
        invalidate();
        if (id) router.goBack();
        void toast({ message: t(id ? 'form.updated' : 'form.saved'), duration: 2000 });
      } catch (error) {
        reportError(error);
        void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
      } finally {
        setSaving(false);
      }
    },
    () =>
      document
        .querySelector('.ap-catgrid')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
  );

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={close} aria-label={t('action.close')}>
              <IonIcon slot="icon-only" icon={closeOutline} />
            </IonButton>
          </IonButtons>
          <IonTitle>{t(editing ? 'form.edit' : 'form.new')}</IonTitle>
          <IonButtons slot="end">
            <IonButton
              className="ap-save"
              color="primary"
              fill="solid"
              onClick={() => void save()}
              disabled={saving || importing > 0}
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
          <Controller
            control={control}
            name="categoryId"
            render={({ field, fieldState }) => (
              <fieldset className="ap-group">
                <legend className="ap-group__label">{t('form.category')}</legend>
                <div className="ap-catgrid" role="radiogroup" aria-label={t('form.category')}>
                  {categories.list.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={field.value === c.id}
                      className="ap-catgrid__item"
                      style={catStyle(c.color)}
                      onClick={() => field.onChange(c.id)}
                    >
                      <CategoryIcon category={c} size="lg" />
                      <span className="ap-catgrid__name">{c.name}</span>
                    </button>
                  ))}
                </div>
                {fieldState.error && (
                  <p className="ap-error" role="alert">
                    {fieldState.error.message}
                  </p>
                )}
              </fieldset>
            )}
          />

          <div className="ap-writing">
            <Controller
              control={control}
              name="title"
              render={({ field }) => (
                <input
                  {...field}
                  className="ap-writing__title"
                  placeholder={t('form.title.placeholder')}
                  aria-label={t('form.title')}
                  maxLength={200}
                  enterKeyHint="next"
                />
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field }) => (
                <textarea
                  {...field}
                  className="ap-writing__body"
                  placeholder={t('form.description.placeholder')}
                  rows={4}
                />
              )}
            />
          </div>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('form.visuals')}</h3>
            <div className="ap-photos">
              <button
                type="button"
                className="ap-photos__add"
                onClick={() => void addPhotos('camera')}
              >
                <IonIcon icon={cameraOutline} aria-hidden />
                {t('form.photos.camera')}
              </button>
              <button
                type="button"
                className="ap-photos__add"
                onClick={() => void addPhotos('gallery')}
              >
                <IonIcon icon={imagesOutline} aria-hidden />
                {t('form.photos.gallery')}
              </button>
              <button
                type="button"
                className="ap-photos__add"
                onClick={() => videoInput.current?.click()}
              >
                <IonIcon icon={videocamOutline} aria-hidden />
                {t('form.videos.add')}
              </button>
              {/* The WebView's chooser offers both the camera and the gallery for video. */}
              <input
                ref={videoInput}
                type="file"
                accept="video/*"
                multiple
                hidden
                onChange={(e) => {
                  void addVideos(e.target.files);
                  e.target.value = '';
                }}
              />
              {photos.map((p) => (
                <div key={p.id} className="ap-photos__item">
                  <MediaImage path={p.thumbnailPath ?? p.filePath} />
                  <button
                    type="button"
                    className="ap-photos__remove"
                    aria-label={t('form.photos.remove')}
                    onClick={() => removePhoto(p)}
                  >
                    <IonIcon icon={closeOutline} aria-hidden />
                  </button>
                </div>
              ))}
              {videos.map((v) => (
                <div key={v.id} className="ap-photos__item">
                  <MediaThumb media={{ ...v, type: 'video' }} />
                  <button
                    type="button"
                    className="ap-photos__remove"
                    aria-label={t('form.videos.remove')}
                    onClick={() => removeVideo(v)}
                  >
                    <IonIcon icon={closeOutline} aria-hidden />
                  </button>
                </div>
              ))}
              {Array.from({ length: importing }, (_, i) => (
                <div key={`loading-${i}`} className="ap-photos__item ap-photos__item--loading">
                  <IonSpinner name="crescent" />
                </div>
              ))}
            </div>
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('form.audio')}</h3>
            {audios.map((a, i) => (
              <AudioClip
                key={a.id}
                file={a}
                label={t('audio.label', { i: i + 1 })}
                onRemove={() => removeAudio(a)}
              />
            ))}
            <AudioRecorder onRecorded={addAudio} />
          </section>

          <section className="ap-group">
            <h3 className="ap-group__label">{t('form.when')}</h3>
            <div className="ap-row-2">
              <Controller
                control={control}
                name="localDate"
                render={({ field }) => (
                  <label className="ap-field">
                    <span className="ap-field__label">{t('form.date')}</span>
                    <input {...field} className="ap-input" type="date" required />
                  </label>
                )}
              />
              <Controller
                control={control}
                name="localTime"
                render={({ field }) => (
                  <label className="ap-field">
                    <span className="ap-field__label">{t('form.time')}</span>
                    <input {...field} className="ap-input" type="time" required />
                  </label>
                )}
              />
            </div>
          </section>

          <Controller
            control={control}
            name="placeId"
            render={({ field }) => <PlacePicker value={field.value} onChange={field.onChange} />}
          />

          <section className="ap-group ap-group--list">
            <Controller
              control={control}
              name="isFavorite"
              render={({ field }) => (
                <IonToggle
                  className="ap-toggle"
                  alignment="center"
                  checked={field.value}
                  onIonChange={(e) => field.onChange(e.detail.checked)}
                >
                  <span className="ap-toggle__label">
                    <IonIcon icon={heart} className="ap-toggle__heart" aria-hidden />
                    {t('form.favorite')}
                  </span>
                  <span className="ap-toggle__hint">{t('form.favorite.hint')}</span>
                </IonToggle>
              )}
            />
            <Controller
              control={control}
              name="importance"
              render={({ field }) => (
                <div className="ap-importance">
                  <span className="ap-importance__label">
                    {t('form.importance')}
                    <span className="ap-importance__value">
                      {field.value
                        ? t('form.importance.value', { n: field.value })
                        : t('form.importance.none')}
                    </span>
                  </span>
                  <div
                    className="ap-importance__steps"
                    role="radiogroup"
                    aria-label={t('form.importance')}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={field.value === n}
                        aria-label={t('form.importance.level', { n })}
                        className="ap-importance__step"
                        data-on={field.value !== null && n <= field.value}
                        onClick={() => field.onChange(field.value === n ? null : n)}
                      />
                    ))}
                  </div>
                </div>
              )}
            />
          </section>

          <Controller
            control={control}
            name="tags"
            render={({ field }) => (
              <TagsField
                value={field.value}
                onChange={field.onChange}
                suggestions={(tagSuggestions.data ?? []).map((x) => x.name)}
              />
            )}
          />

          <button type="submit" hidden />
        </form>
      </IonContent>
    </IonPage>
  );
}
