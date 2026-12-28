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
  useIonActionSheet,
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
import {
  captureVideo,
  isNative,
  pickGalleryMedia,
  pickPhoto,
  Recorder,
  type NativeVideo,
} from '@/infrastructure/native';
import { CategoryIcon, catStyle } from '@/modules/categories/CategoryIcon';
import { useCategories } from '@/modules/categories/useCategories';
import { ImportanceSteps } from '@/shared/components';
import { currentTimezone, toLocalDate, toLocalTime } from '@/shared/dates';
import { reportError, useSaveFailed } from '@/shared/errors';
import { t } from '@/shared/i18n';
import { MediaImage, MediaThumb } from '@/shared/MediaImage';
import { invalidate, useQuery } from '@/shared/useQuery';
import { tasksRepository } from '@/modules/tasks/tasksRepository';
import { TagsField } from '@/shared/TagsField';
import { useZodForm } from '@/shared/useZodForm';
import { PlacePicker, usePickedPlace } from '@/modules/places/PlacePicker';
import { mirrorIfEnabled } from '@/modules/settings/gallery';
import { AudioClip, AudioRecorder, type AudioRecorderHandle } from './Audio';
import type { Media } from '@/shared/types/models';
import {
  memoriesRepository,
  type AudioFile,
  type MediaOrigin,
  type PhotoFile,
  type VideoFile,
} from './memoriesRepository';

/** Taken here or picked from the phone's gallery; drafts from older versions lack it. */
const origin = z.enum(['captured', 'imported']).optional();

const schema = z.object({
  categoryId: z.string().min(1, { error: () => t('form.category.required') }), // lazy: read after the language loads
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
      origin: origin,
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
      origin: origin,
    }),
  ),
  audios: z
    .array(
      z.object({
        id: z.string(),
        filePath: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number().nullable(),
        durationMs: z.number().nullable(),
        origin: origin,
      }),
    )
    // Drafts written up to v0.4.1 may hold the same recording twice.
    .transform((list) => list.filter((a, i) => list.findIndex((b) => b.id === a.id) === i)),
});
type FormValues = z.infer<typeof schema>;
/** A draft may be left before its category or date is chosen: it is still restored. */
const draftSchema = schema.extend({
  categoryId: z.string(),
  localDate: z.string(),
  localTime: z.string(),
});
type MediaKey = 'photos' | 'videos' | 'audios';
type FormMedia = FormValues[MediaKey][number];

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

/** Saved media, split into the form's three lists. */
function mediaFields(media: Media[]): Pick<FormValues, MediaKey> {
  const of = (type: Media['type']) =>
    media
      .filter((x) => x.type === type)
      .map(({ id, filePath, thumbnailPath, mimeType, sizeBytes, durationMs }) => ({
        id,
        filePath,
        thumbnailPath,
        mimeType,
        sizeBytes,
        durationMs,
      }));
  return { photos: of('photo'), videos: of('video'), audios: of('audio') };
}

/** A media's files: the original and, for photos and videos, its thumbnail. */
const filesOf = (m: { filePath: string; thumbnailPath?: string | null }) =>
  m.thumbnailPath ? [m.filePath, m.thumbnailPath] : [m.filePath];

function readDraft(): FormValues | null {
  try {
    if (!localStorage.getItem(DRAFT_KEY)) return null;
    const parsed = draftSchema.safeParse({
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
  /** Editing, or starting from a task, must leave the draft of another new memory alone. */
  const ownsDraft = !editing && !taskParam;
  const router = useIonRouter();
  const [toast] = useIonToast();
  const saveFailed = useSaveFailed();
  const [alert] = useIonAlert();
  const categories = useCategories();
  const tagSuggestions = useQuery(() => memoriesRepository().listTags(), []);
  const [importing, setImporting] = useState(0);
  const [saving, setSaving] = useState(false);
  /** Same as `saving`, but immediate: a double tap must not create two memories. */
  const busy = useRef(false);
  const recorder = useRef<AudioRecorderHandle>(null);
  /** Photos imported in this session: their files go if the user abandons the form. */
  const fresh = useRef(new Set<string>());

  const form = useZodForm(schema, { defaultValues: blank() });
  const { control, handleSubmit, reset, setValue, getValues, formState } = form;
  const photos = useWatch({ control, name: 'photos' });
  const videos = useWatch({ control, name: 'videos' });
  const audios = useWatch({ control, name: 'audios' });
  // Browser (dev) stand-in for the native picker: photos and videos from a file input.
  const fileInput = useRef<HTMLInputElement>(null);
  const [sheet] = useIonActionSheet();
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
            placeId: m.placeId,
            ...mediaFields(m.media),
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

  // Opened from the launch prompt: a voice note stopped while the app was closed. Runs after the
  // draft restore above, so it is added to it rather than overwritten.
  useEffect(() => {
    if (id || params.get('recording') !== '1') return;
    Recorder.unclaimed()
      .then(({ take }) => {
        if (!take) return;
        addAudio({ ...take, origin: 'captured' });
        return Recorder.claim({ id: take.id });
      })
      .catch(reportError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back from "Nouveau lieu" opened by the place picker: that place is the memory's place.
  usePickedPlace((placeId) => setValue('placeId', placeId, { shouldDirty: true }));

  // Autosave the draft of a new memory (PRD 3.3: forms survive interruptions).
  useEffect(() => {
    if (!ownsDraft || !formState.isDirty) return;
    const timer = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(values)), 400);
    return () => clearTimeout(timer);
  }, [values, ownsDraft, formState.isDirty]);

  async function discard() {
    const all: FormMedia[] = [
      ...getValues('photos'),
      ...getValues('videos'),
      ...getValues('audios'),
    ];
    await deleteFiles(all.filter((m) => fresh.current.has(m.id)).flatMap(filesOf));
    fresh.current.clear();
    if (ownsDraft) localStorage.removeItem(DRAFT_KEY);
    reset(blank());
  }

  function close() {
    if (!formState.isDirty) return router.goBack();
    const leave = () => void discard().then(() => router.goBack());
    if (!ownsDraft) {
      return void alert({
        header: t('form.leave.title'),
        buttons: [
          { text: t('action.cancel'), role: 'cancel' },
          { text: t('form.leave.discard'), role: 'destructive', handler: leave },
        ],
      });
    }
    void alert({
      header: t('form.keepDraft.title'),
      message: t('form.keepDraft.body'),
      buttons: [
        { text: t('action.delete'), role: 'destructive', handler: leave },
        { text: t('form.keepDraft.keep'), handler: () => router.goBack() },
      ],
    });
  }

  // `as never`: react-hook-form cannot type a value for a key chosen at run time; callers are
  // typed by addPhoto/addVideo/addAudio and by the lists the remove buttons come from.
  function addMedia(key: MediaKey, file: FormMedia) {
    // The same file twice would break the media primary key, and the whole save with it.
    if ((getValues(key) as FormMedia[]).some((x) => x.id === file.id)) return;
    fresh.current.add(file.id);
    setValue(key, [...getValues(key), file] as never, { shouldDirty: true });
  }

  function removeMedia(key: MediaKey, file: FormMedia) {
    const rest = (getValues(key) as FormMedia[]).filter((x) => x.id !== file.id);
    setValue(key, rest as never, { shouldDirty: true });
    // Files of media already saved are deleted only when the memory is saved.
    if (fresh.current.delete(file.id)) void deleteFiles(filesOf(file));
  }

  const addPhoto = (file: PhotoFile) => addMedia('photos', file);
  const addVideo = (file: VideoFile) => addMedia('videos', file);
  const addAudio = (file: AudioFile) => addMedia('audios', file);

  const fromNative = (v: NativeVideo, from: MediaOrigin): VideoFile => ({
    id: v.id,
    filePath: v.filePath,
    thumbnailPath: v.thumbnailPath,
    mimeType: v.mimeType,
    sizeBytes: v.sizeBytes,
    durationMs: v.durationMs,
    origin: from,
  });

  /** "Prendre": the phone's camera app, in photo or video mode. */
  function take() {
    void sheet({
      header: t('form.media.take'),
      buttons: [
        { text: t('form.media.photo'), icon: cameraOutline, handler: () => void takePhoto() },
        { text: t('form.media.video'), icon: videocamOutline, handler: () => void takeVideo() },
        { text: t('action.cancel'), role: 'cancel' },
      ],
    });
  }

  async function takePhoto() {
    setImporting((n) => n + 1);
    try {
      const path = (await pickPhoto('camera'))?.webPath;
      if (!path) return;
      addPhoto({ ...(await importPhoto(path)), origin: 'captured' });
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.photo'), duration: 3000 });
    } finally {
      setImporting((n) => n - 1);
    }
  }

  async function takeVideo() {
    if (!isNative) return fileInput.current?.click();
    setImporting((n) => n + 1); // the plugin still copies the file: no saving without it
    try {
      const video = await captureVideo();
      if (video === 'denied') {
        void toast({ message: t('form.media.cameraDenied'), duration: 4000 });
      } else if (video) addVideo(fromNative(video, 'captured'));
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.video'), duration: 3000 });
    } finally {
      setImporting((n) => n - 1);
    }
  }

  /** "Galerie": the system picker, photos and videos together; they are already in the gallery. */
  async function fromGallery() {
    if (!isNative) return fileInput.current?.click();
    let failed = 0;
    setImporting((n) => n + 1); // videos are copied before pick() returns
    try {
      const items = await pickGalleryMedia();
      setImporting((n) => n + items.length);
      for (const item of items) {
        try {
          if (item.kind === 'photo') {
            addPhoto({ ...(await importPhoto(item.webPath)), origin: 'imported' });
          } else if (item.kind === 'video') addVideo(fromNative(item, 'imported'));
          else failed++;
        } catch (error) {
          reportError(error);
          failed++;
        } finally {
          setImporting((n) => n - 1);
        }
      }
    } catch (error) {
      reportError(error);
      failed++;
    } finally {
      setImporting((n) => n - 1);
    }
    if (failed) void toast({ message: t('form.media.someFailed'), duration: 3000 });
  }

  async function addFiles(files: FileList | null) {
    const list = [...(files ?? [])];
    setImporting((n) => n + list.length);
    for (const file of list) {
      try {
        if (file.type.startsWith('video/'))
          addVideo({ ...(await importVideo(file)), origin: 'imported' });
        else {
          const url = URL.createObjectURL(file);
          try {
            addPhoto({ ...(await importPhoto(url)), origin: 'imported' });
          } finally {
            URL.revokeObjectURL(url);
          }
        }
      } catch (error) {
        reportError(error);
        void toast({ message: t('form.media.someFailed'), duration: 3000 });
      } finally {
        setImporting((n) => n - 1);
      }
    }
  }

  async function save() {
    if (busy.current || importing > 0) return;
    busy.current = true;
    setSaving(true);
    let saved = false;
    try {
      // Saving while recording ends the take and includes it. If that fails, stay on the form.
      if (recorder.current && !(await recorder.current.finish())) return;
      saved = await submit();
    } finally {
      // A new memory leaves the form: it stays locked during the page transition.
      if (!saved || editing) busy.current = false;
      setSaving(false);
    }
  }

  /** Validates and writes. True once the memory is committed. */
  async function submit(): Promise<boolean> {
    let saved = false;
    await handleSubmit(
      async (v) => {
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
            // The memory exists from here on: a failed link must not invite a second save.
            if (taskParam) await tasksRepository().linkMemory(taskParam, newId).catch(reportError);
            if (ownsDraft) localStorage.removeItem(DRAFT_KEY);
            router.push(`/memories/${newId}`, 'forward', 'replace');
          }
          saved = true;
          fresh.current.clear();
          reset(v);
          invalidate();
          // After the commit, in the background: a failed copy never blocks the memory.
          void mirrorIfEnabled().catch(reportError);
          if (id) router.goBack();
          void toast({ message: t(id ? 'form.updated' : 'form.saved'), duration: 2000 });
        } catch (error) {
          saveFailed(error);
        }
      },
      (errors) => {
        const when = errors.localDate ?? errors.localTime;
        if (!errors.categoryId && when) {
          void toast({ message: t('form.when.required'), duration: 4000 });
        }
        document
          .querySelector(errors.categoryId ? '.ap-catgrid' : '.ap-row-2')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      },
    )();
    return saved;
  }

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
              <button type="button" className="ap-photos__add" onClick={take}>
                <IonIcon icon={cameraOutline} aria-hidden />
                {t('form.photos.camera')}
              </button>
              <button type="button" className="ap-photos__add" onClick={() => void fromGallery()}>
                <IonIcon icon={imagesOutline} aria-hidden />
                {t('form.photos.gallery')}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept="image/*,video/*"
                multiple
                hidden
                onChange={(e) => {
                  void addFiles(e.target.files);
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
                    onClick={() => removeMedia('photos', p)}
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
                    onClick={() => removeMedia('videos', v)}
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
                onRemove={() => removeMedia('audios', a)}
              />
            ))}
            <AudioRecorder ref={recorder} onRecorded={addAudio} />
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
                <ImportanceSteps
                  value={field.value}
                  valueLabel={
                    field.value
                      ? t('form.importance.value', { n: field.value })
                      : t('form.importance.none')
                  }
                  levelLabel={(n) => t('form.importance.level', { n })}
                  onChange={(n) => field.onChange(field.value === n ? null : n)}
                />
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
