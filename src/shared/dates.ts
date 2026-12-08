import type { LocalDate, LocalTime } from '@/shared/types/models';

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDate(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toLocalTime(d: Date): LocalTime {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseLocalDate(s: LocalDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
}

export const currentTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long' });
const monthYear = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const longDate = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

/** 'Aujourd’hui', 'Hier' or the weekday. */
export function dayName(s: LocalDate, today = new Date()): string {
  const d = parseLocalDate(s);
  const diff = Math.round(
    (parseLocalDate(toLocalDate(today)).getTime() - d.getTime()) / 86_400_000,
  );
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return weekday.format(d);
}

export const formatMonthYear = (s: LocalDate) => monthYear.format(parseLocalDate(s));
export const formatLongDate = (s: LocalDate) => longDate.format(parseLocalDate(s));
export const formatShortDate = (s: LocalDate) => shortDate.format(parseLocalDate(s));
export const dayOfMonth = (s: LocalDate) => parseLocalDate(s).getDate();
