import { IonIcon } from '@ionic/react';
import { addOutline } from 'ionicons/icons';
import { useState } from 'react';
import { AppLink } from '@/shared/components';
import { formatLongDate, isOverdue, toLocalDate } from '@/shared/dates';
import { t, tp } from '@/shared/i18n';
import { currentMonth, MonthCalendar, monthRange } from '@/shared/MonthCalendar';
import { useQuery } from '@/shared/useQuery';
import { CardBody } from './CardBody';
import { tasksRepository, type TaskCard } from './tasksRepository';

/** A task covers every day from its start to its due date (or the one it has). */
const covers = (c: TaskCard, date: string) =>
  (c.startDate ?? c.dueDate)!.slice(0, 10) <= date &&
  date <= (c.dueDate ?? c.startDate)!.slice(0, 10);

/** Tasks by month: the same calendar as memories; a day lists what is planned on it. */
export function TaskCalendar() {
  const today = toLocalDate(new Date());
  const [month, setMonth] = useState(currentMonth);
  const [selected, setSelected] = useState(today);
  const { from, to } = monthRange(month);
  const { data = [] } = useQuery(() => tasksRepository().between(from, to), [from, to]);
  const onDay = data.filter((c) => covers(c, selected));

  return (
    <>
      <MonthCalendar
        month={month}
        onMonth={(m) => {
          setMonth(m);
          setSelected(m === today.slice(0, 7) ? today : `${m}-01`);
        }}
        day={(date, n, isToday) => {
          const list = data.filter((c) => covers(c, date));
          return (
            <button
              key={date}
              type="button"
              className="ap-cal__day"
              data-today={isToday}
              data-has={list.length > 0}
              aria-pressed={date === selected}
              aria-label={`${formatLongDate(date)}, ${tp('tasks.count', list.length)}`}
              onClick={() => setSelected(date)}
            >
              <span className="ap-cal__num">{n}</span>
              <span className="ap-cal__dots" aria-hidden>
                {list.slice(0, 3).map((c) => (
                  <span
                    key={c.id}
                    className="ap-cal__task"
                    data-state={
                      c.status === 'done'
                        ? 'done'
                        : c.dueDate && isOverdue(c.dueDate)
                          ? 'late'
                          : 'open'
                    }
                  />
                ))}
              </span>
            </button>
          );
        }}
      />
      <section className="ap-dayplan" aria-live="polite">
        <h2 className="ap-dayplan__title">{formatLongDate(selected)}</h2>
        {onDay.length > 0 ? (
          <ul className="ap-dayplan__list">
            {onDay.map((c) => (
              <li key={c.id} className="ap-task" data-done={c.status === 'done'}>
                <AppLink href={`/tasks/${c.id}`} className="ap-task__link">
                  <CardBody card={c} />
                </AppLink>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ap-dayplan__empty">{t('tasks.calendar.empty')}</p>
        )}
        <AppLink href={`/tasks/new?due=${selected}`} className="ap-btn ap-btn--tonal">
          <IonIcon icon={addOutline} aria-hidden />
          {t('tasks.calendar.add')}
        </AppLink>
      </section>
    </>
  );
}
