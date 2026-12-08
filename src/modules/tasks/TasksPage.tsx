import {
  IonContent,
  IonFab,
  IonFabButton,
  IonFabList,
  IonHeader,
  IonIcon,
  IonPage,
  IonSearchbar,
  IonTitle,
  IonToolbar,
  useIonActionSheet,
  useIonRouter,
  useIonToast,
} from '@ionic/react';
import {
  add,
  bookOutline,
  calendarOutline,
  checkboxOutline,
  ellipsisVertical,
  flagOutline,
  searchOutline,
} from 'ionicons/icons';
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AppLink } from '@/shared/components';
import { formatShortDate, toLocalDate } from '@/shared/dates';
import { reportError } from '@/shared/errors';
import { t } from '@/shared/i18n';
import type { TaskStatus } from '@/shared/types/models';
import { invalidate, useQuery } from '@/shared/useQuery';
import { STATUSES, tasksRepository, type TaskCard } from './tasksRepository';

type Filter = 'all' | 'late' | 'high';

interface Drag {
  id: string;
  x: number;
  y: number;
  /** Grab point inside the card, so it does not jump under the finger. */
  dx: number;
  dy: number;
  width: number;
  status: TaskStatus | null;
  beforeId: string | null;
}

/** Column and insertion point under (x, y); the dragged card itself is ignored. */
function dropTarget(x: number, y: number, id: string) {
  const col = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-status]');
  if (!col) return { status: null, beforeId: null };
  const before = [...col.querySelectorAll<HTMLElement>('[data-card]')]
    .filter((c) => c.dataset.card !== id)
    .find((c) => {
      const r = c.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
  return { status: col.dataset.status as TaskStatus, beforeId: before?.dataset.card ?? null };
}

/**
 * Pointer-based drag and drop: HTML5 drag events do not fire on touch screens. Touch starts with
 * a long press so a plain swipe still scrolls; the mouse starts after a few pixels of movement.
 */
function useCardDrag(
  board: React.RefObject<HTMLDivElement | null>,
  onDrop: (id: string, status: TaskStatus, beforeId: string | null) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const current = useRef<Drag | null>(null);
  /** Swallows the click that ends a drag, so the card does not open. */
  const dragged = useRef(false);

  function start(e: ReactPointerEvent<HTMLElement>, id: string) {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = e.clientX;
    const sy = e.clientY;
    const touch = e.pointerType !== 'mouse';
    let active = false;
    let frame = 0;

    const update = (x: number, y: number) => {
      current.current = { ...current.current!, x, y, ...dropTarget(x, y, id) };
      setDrag(current.current);
    };

    // Edge auto-scroll: sideways across columns, up/down inside the column under the pointer.
    const tick = () => {
      const d = current.current;
      const b = board.current;
      if (!d || !b) return;
      const r = b.getBoundingClientRect();
      const step = d.x < r.left + 48 ? -12 : d.x > r.right - 48 ? 12 : 0;
      if (step) b.scrollLeft += step;
      const list = document.elementFromPoint(d.x, d.y)?.closest<HTMLElement>('.ap-kanban__list');
      if (list) {
        const c = list.getBoundingClientRect();
        list.scrollTop += d.y < c.top + 48 ? -10 : d.y > c.bottom - 48 ? 10 : 0;
      }
      if (step) update(d.x, d.y);
      frame = requestAnimationFrame(tick);
    };

    const activate = (x: number, y: number) => {
      active = true;
      dragged.current = true;
      current.current = {
        id,
        x,
        y,
        dx: sx - rect.left,
        dy: sy - rect.top,
        width: rect.width,
        status: null,
        beforeId: null,
      };
      update(x, y);
      navigator.vibrate?.(10);
      frame = requestAnimationFrame(tick);
    };

    const timer = touch ? window.setTimeout(() => activate(sx, sy), 350) : undefined;

    const move = (ev: PointerEvent) => {
      if (!active) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
        if (touch) return stop(); // moved before the long press: it is a scroll
        activate(ev.clientX, ev.clientY);
      }
      update(ev.clientX, ev.clientY);
    };
    // Once dragging, the page must not scroll under the finger.
    const block = (ev: TouchEvent) => active && ev.cancelable && ev.preventDefault();
    const up = () => {
      const d = current.current;
      stop();
      if (active && d?.status) onDrop(id, d.status, d.beforeId);
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      document.removeEventListener('touchmove', block);
      current.current = null;
      setDrag(null);
      if (active) setTimeout(() => (dragged.current = false), 0);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    document.addEventListener('touchmove', block, { passive: false });
  }

  return { drag, start, dragged };
}

/** Kanban board (PRD 4.5): three columns, drag and drop, search and filters. */
export function TasksPage() {
  const today = toLocalDate(new Date());
  const router = useIonRouter();
  const [toast] = useIonToast();
  const [sheet] = useIonActionSheet();
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [tag, setTag] = useState<string | null>(null);
  const board = useQuery(
    () =>
      tasksRepository().board(
        {
          text,
          lateOnly: filter === 'late',
          priority: filter === 'high' ? 'high' : undefined,
          tag: tag ?? undefined,
        },
        today,
      ),
    [text, filter, tag, today],
  );
  const tags = useQuery(() => tasksRepository().tags(), []);
  // Moved card shown at once; dropped as soon as the reloaded board arrives.
  const [optimistic, setOptimistic] = useState<{ base: unknown; cards: TaskCard[] } | null>(null);
  const cards =
    optimistic && optimistic.base === board.data ? optimistic.cards : (board.data ?? []);
  const boardRef = useRef<HTMLDivElement>(null);
  const { drag, start, dragged } = useCardDrag(boardRef, (id, s, b) => void move(id, s, b));

  async function move(id: string, status: TaskStatus, beforeId: string | null) {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    const rest = cards.filter((c) => c.id !== id);
    const at = beforeId ? rest.findIndex((c) => c.id === beforeId) : -1;
    rest.splice(at < 0 ? rest.length : at, 0, { ...card, status });
    setOptimistic({ base: board.data, cards: rest });
    try {
      await tasksRepository().move(id, status, beforeId);
      invalidate();
      // PRD 4.5.4: offer, never create, a memory for a finished task.
      if (status === 'done' && card.status !== 'done' && !card.memoryId) {
        void toast({
          message: t('tasks.done.toast'),
          duration: 5000,
          buttons: [
            { text: t('tasks.toMemory'), handler: () => router.push(`/memories/new?task=${id}`) },
          ],
        });
      }
    } catch (error) {
      reportError(error);
      setOptimistic(null);
      void toast({ message: t('error.save'), duration: 4000, color: 'danger' });
    }
  }

  function moveMenu(card: TaskCard) {
    void sheet({
      header: card.title,
      buttons: [
        ...STATUSES.filter((s) => s !== card.status).map((s) => ({
          text: t('tasks.moveTo', { column: t(`tasks.status.${s}`) }),
          handler: () => void move(card.id, s, null),
        })),
        { text: t('action.edit'), handler: () => router.push(`/tasks/${card.id}`) },
        { text: t('action.cancel'), role: 'cancel' },
      ],
    });
  }

  const filtered = Boolean(text.trim()) || filter !== 'all' || tag !== null;
  const ghost = drag && cards.find((c) => c.id === drag.id);

  return (
    <IonPage>
      <IonHeader className="ap-header">
        <IonToolbar>
          <IonTitle>{t('tab.tasks')}</IonTitle>
        </IonToolbar>
        <IonToolbar className="ap-header__tools">
          <IonSearchbar
            className="ap-search"
            value={text}
            debounce={200}
            searchIcon={searchOutline}
            placeholder={t('tasks.search')}
            onIonInput={(e) => setText(e.detail.value ?? '')}
          />
        </IonToolbar>
        <div className="ap-chips ap-chips--scroll" role="group" aria-label={t('tasks.filters')}>
          {(['all', 'late', 'high'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className="ap-chip"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {t(`tasks.filter.${f}`)}
            </button>
          ))}
          {(tags.data?.length ?? 0) > 0 && <span className="ap-chips__sep" aria-hidden />}
          {tags.data?.map((name) => (
            <button
              key={name}
              type="button"
              className="ap-chip"
              aria-pressed={tag === name}
              onClick={() => setTag(tag === name ? null : name)}
            >
              #{name}
            </button>
          ))}
        </div>
      </IonHeader>
      <IonContent scrollY={false}>
        <div ref={boardRef} className="ap-kanban" data-dragging={Boolean(drag)}>
          {STATUSES.map((status) => {
            const column = cards.filter((c) => c.status === status);
            const over = drag?.status === status;
            const drop = <li key="drop" className="ap-kanban__drop" aria-hidden />;
            return (
              <section
                key={status}
                className="ap-kanban__col"
                data-status={status}
                data-over={over}
                aria-label={t(`tasks.status.${status}`)}
              >
                <h2 className="ap-kanban__head">
                  {t(`tasks.status.${status}`)}
                  <span className="ap-kanban__count">{column.length}</span>
                </h2>
                <ul className="ap-kanban__list">
                  {column.map((c) => [
                    over && drag.beforeId === c.id ? drop : null,
                    <li
                      key={c.id}
                      data-card={c.id}
                      className="ap-task"
                      data-dragging={drag?.id === c.id}
                      data-done={c.status === 'done'}
                      onPointerDown={(e) => start(e, c.id)}
                      onContextMenu={(e) => e.preventDefault()}
                      onClickCapture={(e) => {
                        if (!dragged.current) return;
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
                      <AppLink href={`/tasks/${c.id}`} className="ap-task__link" draggable={false}>
                        <CardBody card={c} today={today} />
                      </AppLink>
                      <button
                        type="button"
                        className="ap-iconbtn"
                        aria-label={t('tasks.move', { name: c.title })}
                        onClick={() => moveMenu(c)}
                      >
                        <IonIcon icon={ellipsisVertical} aria-hidden />
                      </button>
                    </li>,
                  ])}
                  {over && drag.beforeId === null && drop}
                  {column.length === 0 && !over && (
                    <li className="ap-kanban__empty">
                      {filtered ? t('tasks.column.noMatch') : t(`tasks.column.empty.${status}`)}
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
        {ghost && (
          <div
            className="ap-task ap-task--ghost"
            style={{ left: drag.x - drag.dx, top: drag.y - drag.dy, width: drag.width }}
            aria-hidden
          >
            <span className="ap-task__link">
              <CardBody card={ghost} today={today} />
            </span>
          </div>
        )}
        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton aria-label={t('action.add')}>
            <IonIcon icon={add} aria-hidden />
          </IonFabButton>
          <IonFabList side="top">
            <IonFabButton routerLink="/tasks/new" aria-label={t('tasks.new')}>
              <IonIcon icon={checkboxOutline} aria-hidden />
            </IonFabButton>
            <IonFabButton routerLink="/memories/new" aria-label={t('action.addMemory')}>
              <IonIcon icon={bookOutline} aria-hidden />
            </IonFabButton>
          </IonFabList>
        </IonFab>
      </IonContent>
    </IonPage>
  );
}

function CardBody({ card, today }: { card: TaskCard; today: string }) {
  const late = card.status !== 'done' && !!card.dueDate && card.dueDate < today;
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
              ? t('tasks.late', { date: formatShortDate(card.dueDate) })
              : formatShortDate(card.dueDate)}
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
