import { IonIcon } from '@ionic/react';
import { chevronBack, chevronForward } from 'ionicons/icons';
import type { ReactNode } from 'react';
import { formatMonthYear, toLocalDate } from '@/shared/dates';
import { t } from '@/shared/i18n';

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const pad = (n: number) => String(n).padStart(2, '0');

export const currentMonth = () => toLocalDate(new Date()).slice(0, 7);

/** First and last day of a 'YYYY-MM' month. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return { from: `${month}-01`, to: `${month}-${pad(new Date(y, m, 0).getDate())}` };
}

/**
 * Month grid, Monday first (PRD 4.7). The caller renders each day cell (a link for memories, a
 * button for tasks) with the `ap-cal__day` look; `footer` goes under the grid.
 */
export function MonthCalendar(props: {
  month: string;
  onMonth(month: string): void;
  day(date: string, dayOfMonth: number, today: boolean): ReactNode;
  footer?: ReactNode;
}) {
  const today = toLocalDate(new Date());
  const { month } = props;
  const [y, m] = month.split('-').map(Number) as [number, number];
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const shift = (delta: number) => {
    const d = new Date(y, m - 1 + delta, 1);
    props.onMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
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
          return props.day(date, i + 1, date === today);
        })}
      </div>
      <div className="ap-cal__foot">
        {month !== today.slice(0, 7) && (
          <button
            type="button"
            className="ap-link"
            onClick={() => props.onMonth(today.slice(0, 7))}
          >
            {t('calendar.today')}
          </button>
        )}
        {props.footer}
      </div>
    </section>
  );
}
