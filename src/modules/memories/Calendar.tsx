import { IonIcon } from '@ionic/react';
import { heart, journalOutline } from 'ionicons/icons';
import { useState } from 'react';
import type { CategoryWithCount } from '@/modules/categories/categoriesRepository';
import { AppLink } from '@/shared/components';
import { formatLongDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { currentMonth, MonthCalendar, monthRange } from '@/shared/MonthCalendar';
import { useQuery } from '@/shared/useQuery';
import { memoriesRepository, type MemoryFilters } from './memoriesRepository';

/** Memories by month (PRD 4.7). Each day links to its page: memories plus the daily review. */
export function Calendar(props: {
  filters: MemoryFilters;
  categories: Map<string, CategoryWithCount>;
}) {
  const [month, setMonth] = useState(currentMonth);
  const query = { ...props.filters, ...monthRange(month) };
  const key = JSON.stringify(query);
  const { data = [] } = useQuery(() => memoriesRepository().days(query), [key]);
  const byDate = new Map(data.map((d) => [d.localDate, d]));

  return (
    <MonthCalendar
      month={month}
      onMonth={setMonth}
      day={(date, n, today) => {
        const day = byDate.get(date);
        return (
          <AppLink
            key={date}
            href={`/day/${date}`}
            className="ap-cal__day"
            data-today={today}
            data-has={!!day}
            aria-label={`${formatLongDate(date)}, ${tp('memories.count', day?.count ?? 0)}`}
          >
            <span className="ap-cal__num">{n}</span>
            <span className="ap-cal__dots" aria-hidden>
              {day?.categoryIds.slice(0, 3).map((id) => (
                <span
                  key={id}
                  style={{ background: props.categories.get(id)?.color ?? 'var(--ap-text-3)' }}
                />
              ))}
            </span>
            {day?.hasFavorite && <IonIcon className="ap-cal__fav" icon={heart} aria-hidden />}
          </AppLink>
        );
      }}
      footer={
        <AppLink href="/reviews" className="ap-link">
          <IonIcon icon={journalOutline} aria-hidden />
          {t('reviews.history')}
        </AppLink>
      }
    />
  );
}
