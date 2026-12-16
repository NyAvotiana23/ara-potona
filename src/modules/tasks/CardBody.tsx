import { IonIcon } from '@ionic/react';
import {
  bookOutline,
  calendarOutline,
  checkboxOutline,
  flagOutline,
  hourglassOutline,
} from 'ionicons/icons';
import { formatMinutes, formatShortDateTime, isOverdue } from '@/shared/dates';
import { t } from '@/shared/i18n';
import type { TaskCard } from './tasksRepository';

/** Title and meta line of a task card (board and calendar). */
export function CardBody({ card }: { card: TaskCard }) {
  const late = card.status !== 'done' && !!card.dueDate && isOverdue(card.dueDate);
  return (
    <>
      <span className="ap-task__title">{card.title}</span>
      <span className="ap-task__meta">
        {card.priority !== 'medium' && (
          <span className="ap-task__prio" data-p={card.priority}>
            <IonIcon icon={flagOutline} aria-hidden />
            {t(`tasks.priority.${card.priority}`)}
          </span>
        )}
        {card.dueDate && (
          <span className="ap-task__due" data-late={late}>
            <IonIcon icon={calendarOutline} aria-hidden />
            {late
              ? t('tasks.late', { date: formatShortDateTime(card.dueDate) })
              : formatShortDateTime(card.dueDate)}
          </span>
        )}
        {card.estimatedMinutes && (
          <span>
            <IonIcon icon={hourglassOutline} aria-hidden />
            {formatMinutes(card.estimatedMinutes)}
          </span>
        )}
        {card.subtasks > 0 && (
          <span>
            <IonIcon icon={checkboxOutline} aria-hidden />
            {card.subtasksDone}/{card.subtasks}
          </span>
        )}
        {card.memoryId && (
          <span>
            <IonIcon icon={bookOutline} aria-hidden />
            {t('tasks.hasMemory')}
          </span>
        )}
        {card.tags.map((name) => (
          <span key={name}>#{name}</span>
        ))}
      </span>
    </>
  );
}
