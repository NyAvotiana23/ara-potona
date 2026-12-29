import { journalOutline } from 'ionicons/icons';
import { AppLink, EmptyState, PageLayout } from '@/shared/components';
import { dayOfMonth, formatLongDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { useQuery } from '@/shared/useQuery';
import { reviewsRepository } from './reviewsRepository';
import reviewsImg from '@/assets/empty/reviews.webp';

/** History of saved daily reviews, newest first (PRD 4.3.3). */
export function ReviewsPage() {
  const { data = [], loading } = useQuery(() => reviewsRepository().history(), []);
  return (
    <PageLayout title={t('reviews.history')} back="/home">
      {data.length === 0 ? (
        loading ? null : (
          <EmptyState
            icon={journalOutline}
            image={reviewsImg}
            title={t('reviews.empty.title')}
            body={t('reviews.empty.body')}
          />
        )
      ) : (
        <ol className="ap-reviews">
          {data.map((r) => (
            <li key={r.localDate}>
              <AppLink href={`/day/${r.localDate}`} className="ap-reviews__row">
                <span className="ap-day__num">{dayOfMonth(r.localDate)}</span>
                <span className="ap-reviews__text">
                  <span className="ap-reviews__date">{formatLongDate(r.localDate)}</span>
                  <span className="ap-reviews__meta">
                    {tp('memories.count', r.summary.memoryCount)} ·{' '}
                    {tp('memories.photos', r.summary.photoCount)}
                    {r.userNote ? ` · ${t('reviews.withNote')}` : ''}
                  </span>
                </span>
              </AppLink>
            </li>
          ))}
        </ol>
      )}
    </PageLayout>
  );
}
