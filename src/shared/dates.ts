import { intlLocale, t } from '@/shared/i18n';
import type { LocalDate, LocalDateTime, LocalTime } from '@/shared/types/models';

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDate(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toLocalTime(d: Date): LocalTime {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Also takes a task moment ('YYYY-MM-DDTHH:mm') and keeps only its day. */
export function parseLocalDate(s: LocalDate): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

/**
 * Task start and due moments: 'YYYY-MM-DDTHH:mm' in local wall-clock time. Tasks saved before
 * times existed hold a bare 'YYYY-MM-DD', so every reader accepts both.
 */
export const toLocalDateTime = (d: Date): LocalDateTime => `${toLocalDate(d)}T${toLocalTime(d)}`;

export function parseLocalDateTime(s: LocalDateTime): Date {
  const d = parseLocalDate(s);
  const [h = 0, m = 0] = s.length > 10 ? s.slice(11, 16).split(':').map(Number) : [];
  d.setHours(h, m);
  return d;
}

export const addMinutes = (s: LocalDateTime, minutes: number): LocalDateTime =>
  toLocalDateTime(new Date(parseLocalDateTime(s).getTime() + minutes * 60_000));

/** Past its due moment; a bare date is late only from the next day. */
export const isOverdue = (due: LocalDateTime, now = new Date()): boolean =>
  due.length > 10 ? due < toLocalDateTime(now) : due < toLocalDate(now);

export const currentTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Intl formatter built on first use and rebuilt if the language changed. */
function formatter(options: Intl.DateTimeFormatOptions): () => Intl.DateTimeFormat {
  let cached: { tag: string; f: Intl.DateTimeFormat } | undefined;
  return () => {
    if (cached?.tag !== intlLocale()) {
      cached = { tag: intlLocale(), f: new Intl.DateTimeFormat(intlLocale(), options) };
    }
    return cached.f;
  };
}

const weekday = formatter({ weekday: 'long' });
const narrowWeekday = formatter({ weekday: 'narrow' });
const monthYear = formatter({ month: 'long', year: 'numeric' });
const longDate = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = formatter({ day: 'numeric', month: 'short' });

/** One-letter weekday names, Monday first (1 Jan 2024 was a Monday). */
export const weekdayInitials = () =>
  Array.from({ length: 7 }, (_, i) => narrowWeekday().format(new Date(2024, 0, 1 + i)));

/** 'Today', 'Yesterday' or the weekday, in the current language. */
export function dayName(s: LocalDate, today = new Date()): string {
  const d = parseLocalDate(s);
  const diff = Math.round(
    (parseLocalDate(toLocalDate(today)).getTime() - d.getTime()) / 86_400_000,
  );
  if (diff === 0) return t('date.today');
  if (diff === 1) return t('date.yesterday');
  return weekday().format(d);
}

export const formatMonthYear = (s: LocalDate) => monthYear().format(parseLocalDate(s));
export const formatLongDate = (s: LocalDate) => longDate().format(parseLocalDate(s));
export const formatShortDate = (s: LocalDate) => shortDate().format(parseLocalDate(s));
/** '16 déc. · 09:30', or the day alone for a bare date. */
export const formatShortDateTime = (s: LocalDateTime) =>
  s.length > 10 ? `${formatShortDate(s)} · ${s.slice(11, 16)}` : formatShortDate(s);
export const dayOfMonth = (s: LocalDate) => parseLocalDate(s).getDate();

/** Media length as 'm:ss'. */
export function formatDuration(ms: number | null): string {
  const s = Math.max(0, Math.round((ms ?? 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Task estimate: '45 min', '2 h', '1 h 30'. */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}
