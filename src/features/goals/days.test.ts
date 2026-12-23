// The goal sheet's day wheels: a day's place in the Hijri or Gregorian calendar, and where a turn
// of the month or year wheel lands, forwards or back.

import { describe, expect, it } from 'vitest';

import { dayOfMonth, monthIndexOf } from '@/i18n/format';

import { calendarDayOf, dayInMonth } from './days';

const local = (year: number, month: number, day: number) => new Date(year, month, day).getTime();

describe('a day in the Gregorian calendar', () => {
  it('knows its month, day, first day and length', () => {
    expect(calendarDayOf(local(2026, 1, 10) + 5 * 3_600_000, 'gregorian')).toEqual({
      index: 2026 * 12 + 1,
      year: 2026,
      month: 1,
      day: 10,
      monthStart: local(2026, 1, 1),
      monthLength: 28,
    });
  });

  it('keeps the day of the month on a turn of the month or year, or takes the month’s last', () => {
    const known = calendarDayOf(local(2027, 0, 31), 'gregorian');
    expect(dayInMonth(2027 * 12 + 1, 31, known, 'gregorian')).toBe(local(2027, 1, 28));
    expect(dayInMonth(2026 * 12 + 10, 20, known, 'gregorian')).toBe(local(2026, 10, 20));
    expect(dayInMonth(2029 * 12 + 0, 31, known, 'gregorian')).toBe(local(2029, 0, 31));
  });
});

describe('a day in the Hijri calendar', () => {
  // 20 November 2026 is 10 Jumada al-Akhirah 1448 (Umm al-Qura).
  const known = calendarDayOf(local(2026, 10, 20), 'hijri');

  it('knows its month and day', () => {
    expect(known).toMatchObject({ year: 1448, month: 5, day: 10 });
    expect([29, 30]).toContain(known.monthLength);
    expect(dayOfMonth(known.monthStart, 'hijri')).toBe(1);
  });

  it('lands on the same day of another month, forwards or back', () => {
    for (const index of [1448 * 12 + 8, 1449 * 12 + 0, 1447 * 12 + 11]) {
      const at = dayInMonth(index, 10, known, 'hijri');
      expect(monthIndexOf(at, 'hijri')).toBe(index);
      expect(dayOfMonth(at, 'hijri')).toBe(10);
    }
    // The 30th of a month of 29 days is its last.
    const short = [1448 * 12 + 6, 1448 * 12 + 7, 1448 * 12 + 8, 1448 * 12 + 9].find(
      (index) => calendarDayOf(dayInMonth(index, 1, known, 'hijri'), 'hijri').monthLength === 29,
    )!;
    const last = dayInMonth(short, 30, known, 'hijri');
    expect(monthIndexOf(last, 'hijri')).toBe(short);
    expect(dayOfMonth(last, 'hijri')).toBe(29);
  });
});
