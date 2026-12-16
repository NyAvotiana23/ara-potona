import { describe, expect, it } from 'vitest';
import { addMinutes, formatShortDateTime, isOverdue } from './dates';

describe('task moments', () => {
  it('adds a duration across midnight', () => {
    expect(addMinutes('2026-12-31T23:30', 45)).toBe('2027-01-01T00:15');
  });

  it('is late past the minute, or past the day for a bare date', () => {
    const now = new Date(2026, 11, 8, 11, 0);
    expect(isOverdue('2026-12-08T10:59', now)).toBe(true);
    expect(isOverdue('2026-12-08T11:01', now)).toBe(false);
    expect(isOverdue('2026-12-08', now)).toBe(false);
    expect(isOverdue('2026-12-07', now)).toBe(true);
  });

  it('shows the time only when there is one', () => {
    expect(formatShortDateTime('2026-12-08T09:30')).toMatch(/8 déc.* · 09:30$/);
    expect(formatShortDateTime('2026-12-08')).not.toContain('·');
  });
});
