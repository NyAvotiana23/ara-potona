import { IonIcon } from '@ionic/react';
import { chevronBack, chevronForward, heart, journalOutline } from 'ionicons/icons';
import { useState } from 'react';
import type { CategoryWithCount } from '@/modules/categories/categoriesRepository';
import { AppLink } from '@/shared/components';
import { formatLongDate, formatMonthYear, toLocalDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { useQuery } from '@/shared/useQuery';
import { memoriesRepository, type MemoryFilters } from './memoriesRepository';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Monthly calendar (PRD 4.7). Each day links to its page: memories plus the daily review. */
export function Calendar(props: {
  filters: MemoryFilters;
  categories: Map<string, CategoryWithCount>;
}) {
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(today.slice(0, 7)); // 'YYYY-MM'
  const [y, m] = month.split('-').map(Number) as [number, number];
  const query = { ...props.filters, from: `${month}-01`, to: `${month}-31` };
  const key = JSON.stringify(query);
  const { data = [] } = useQuery(() => memoriesRepository().days(query), [key]);
  const byDate = new Map(data.map((d) => [d.localDate, d]));

  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday first
  const shift = (delta: number) => {
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };

  return (
    <section className="ap-cal" aria-label={formatMonthYear(`${month}-01`)}>
      <header className="ap-cal__head">
        <button
          type="button"
          className="ap-iconbtn"
          onClick={() => shift(-1)}
          aria-label={t('calendar.prev')}
        >
          <IonIcon icon={chevronBack} aria-hidden />
        </button>
        <h2 className="ap-cal__month" aria-live="polite">
          {formatMonthYear(`${month}-01`)}
        </h2>
        <button
          type="button"
          className="ap-iconbtn"
          onClick={() => shift(1)}
          aria-label={t('calendar.next')}
        >
          <IonIcon icon={chevronForward} aria-hidden />
        </button>
      </header>
      <div className="ap-cal__grid">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="ap-cal__wd" aria-hidden>
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const date = `${month}-${pad(i + 1)}`;
          const day = byDate.get(date);
          const label = `${formatLongDate(date)}, ${tp('memories.count', day?.count ?? 0)}`;
          return (
            <AppLink
              key={date}
              href={`/day/${date}`}
              className="ap-cal__day"
              data-today={date === today}
              data-has={!!day}
              aria-label={label}
            >
              <span className="ap-cal__num">{i + 1}</span>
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
        })}
      </div>
      <div className="ap-cal__foot">
        {month !== today.slice(0, 7) && (
          <button type="button" className="ap-link" onClick={() => setMonth(today.slice(0, 7))}>
            {t('calendar.today')}
          </button>
        )}
        <AppLink href="/reviews" className="ap-link">
          <IonIcon icon={journalOutline} aria-hidden />
          {t('reviews.history')}
        </AppLink>
      </div>
    </section>
  );
}
