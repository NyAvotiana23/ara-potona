import { IonIcon, IonSelect, IonSelectOption, useIonToast } from '@ionic/react';
import { addOutline, cafeOutline } from 'ionicons/icons';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCategories } from '@/modules/categories/useCategories';
import { memoriesRepository } from '@/modules/memories/memoriesRepository';
import { memoryHeadline, Timeline } from '@/modules/memories/MemoryViews';
import { AppLink, EmptyState, PageLayout } from '@/shared/components';
import { formatLongDate, toLocalDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t, type MessageKey } from '@/shared/i18n';
import { invalidate, useQuery } from '@/shared/useQuery';
import { reviewsRepository, type DaySummary } from './reviewsRepository';

const MOODS: MessageKey[] = ['review.mood.1', 'review.mood.2', 'review.mood.3', 'review.mood.4'];

/** Same day, same sentence: a tiny stable hash of the date picks the line. */
function mood(date: string, s: DaySummary): string {
  if (s.memoryCount === 0) return t('review.mood.tasks');
  const hash = [...date].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return t(MOODS[hash % MOODS.length]!);
}

/** One day: its daily review (PRD 4.3) and its memories. `/day/today` follows the clock. */
export function DayPage() {
  const { date: param = 'today' } = useParams<{ date: string }>();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : toLocalDate(new Date());
  const [toast] = useIonToast();
  const categories = useCategories();
  const review = useQuery(() => reviewsRepository().generate(date), [date]);
  const { data: memories = [] } = useQuery(
    () => memoriesRepository().list({ from: date, to: date }),
    [date],
  );
  const [note, setNote] = useState<string | null>(null); // null = untouched

  async function save(changes: Parameters<ReturnType<typeof reviewsRepository>['edit']>[1]) {
    try {
      await reviewsRepository().edit(date, changes);
      invalidate();
    } catch (error) {
      reportError(error);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  const r = review.data;
  const s = r?.summary;
  const highlight = memories.find((m) => m.id === r?.highlightMemoryId);
  const addHref = `/memories/new?date=${date}`;

  return (
    <PageLayout title={t('review.title')} back="/home">
      {r && s && (
        <article className="ap-review">
          <p className="ap-review__date">{formatLongDate(date)}</p>
          {/* What I did today comes first: it is why the day is opened from home. */}
          <section className="ap-review__block">
            <label className="ap-group__label" htmlFor="review-note">
              {t('review.note')}
            </label>
            <textarea
              id="review-note"
              className="ap-input ap-input--area"
              rows={3}
              placeholder={t('review.note.placeholder')}
              value={note ?? r.userNote ?? ''}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => {
                if (note === null || note === (r.userNote ?? '')) return setNote(null);
                void save({ userNote: note }).then(() => setNote(null));
              }}
            />
          </section>
          {s.memoryCount === 0 && s.tasksDone === 0 ? (
            <EmptyState
              icon={cafeOutline}
              title={t('review.empty.title')}
              body={t('review.empty.body')}
              action={
                <AppLink href={addHref} className="ap-btn ap-btn--tonal">
                  <IonIcon icon={addOutline} aria-hidden />
                  {t('action.addMemory')}
                </AppLink>
              }
            />
          ) : (
            <>
              <h1 className="ap-review__title">{t('review.headline')}</h1>
              <p className="ap-review__mood">{mood(date, s)}</p>
              <dl className="ap-stats">
                <div>
                  <dt>{t('review.stat.moments')}</dt>
                  <dd>{s.memoryCount}</dd>
                </div>
                <div>
                  <dt>{t('review.stat.photos')}</dt>
                  <dd>{s.photoCount}</dd>
                </div>
                <div>
                  <dt>{t('review.stat.tasks')}</dt>
                  <dd>{s.tasksDone}</dd>
                </div>
              </dl>

              {memories.length > 0 && (
                <section className="ap-review__block">
                  <h2 className="ap-group__label">{t('review.highlight')}</h2>
                  {highlight && (
                    <AppLink href={`/memories/${highlight.id}`} className="ap-review__quote">
                      « {memoryHeadline(highlight, categories.byId.get(highlight.categoryId)?.name)}{' '}
                      »
                    </AppLink>
                  )}
                  {memories.length > 1 && (
                    <IonSelect
                      className="ap-review__pick"
                      label={t('review.highlight.change')}
                      interface="action-sheet"
                      value={r.highlightMemoryId}
                      onIonChange={(e) =>
                        void save({ highlightMemoryId: e.detail.value as string })
                      }
                    >
                      {memories.map((m) => (
                        <IonSelectOption key={m.id} value={m.id}>
                          {memoryHeadline(m, categories.byId.get(m.categoryId)?.name)}
                        </IonSelectOption>
                      ))}
                    </IonSelect>
                  )}
                </section>
              )}

              {s.places.length > 0 && (
                <section className="ap-review__block">
                  <h2 className="ap-group__label">{t('review.places')}</h2>
                  <div className="ap-chips ap-chips--wrap">
                    {s.places.map((p) => (
                      <span key={p} className="ap-chip ap-chip--static">
                        {p}
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {memories.length > 0 && (
            <section className="ap-review__block ap-review__block--flush">
              <h2 className="ap-group__label ap-review__pad">{t('review.memories')}</h2>
              <Timeline items={memories} categories={categories.byId} />
              <AppLink href={addHref} className="ap-link ap-review__pad">
                <IonIcon icon={addOutline} aria-hidden />
                {t('action.addMemory')}
              </AppLink>
            </section>
          )}
        </article>
      )}
    </PageLayout>
  );
}
