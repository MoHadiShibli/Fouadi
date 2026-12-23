// Days of the reader's calendar, for the goal sheet's day wheels: a day's month and day in the
// Hijri or Gregorian calendar, and the day a turn of the month or year wheel lands on, forwards or
// back. Pure.

import { dayOfMonth, monthIndexOf } from '@/i18n/format';
import type { CalendarPreference } from '@/storage/preferences';

/** Local midnight `days` after the day `time` falls on. */
export function addDays(time: number, days: number): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime();
}

/** A day in the calendar, with its month's first day and length. */
export interface CalendarDay {
  /** Its month, counted from year 0: year × 12 + month. */
  readonly index: number;
  readonly year: number;
  /** 0–11. */
  readonly month: number;
  /** 1–31. */
  readonly day: number;
  /** Local midnight of its month's first day. */
  readonly monthStart: number;
  readonly monthLength: number;
}

/** The day `time` falls on, in the calendar (Gregorian when the runtime cannot give Hijri). */
export function calendarDayOf(time: number, calendar: CalendarPreference): CalendarDay {
  const start = addDays(time, 0);
  const index = monthIndexOf(start, calendar);
  const day = dayOfMonth(start, calendar) ?? new Date(start).getDate();
  const monthStart = addDays(start, 1 - day);
  let monthLength = 28;
  while (monthLength < 31 && monthIndexOf(addDays(monthStart, monthLength), calendar) === index) {
    monthLength += 1;
  }
  return { index, year: Math.floor(index / 12), month: index % 12, day, monthStart, monthLength };
}

/** Each calendar's average month in days, to reckon roughly where another month lies. */
const AVERAGE_MONTH: Readonly<Record<CalendarPreference, number>> = {
  hijri: 29.53,
  gregorian: 30.44,
};

/** About the middle of the month `index`, reckoned from a known day's month: enough to name it. */
export function middleOfMonth(
  index: number,
  known: CalendarDay,
  calendar: CalendarPreference,
): number {
  return addDays(
    known.monthStart,
    14 + Math.round((index - known.index) * AVERAGE_MONTH[calendar]),
  );
}

/**
 * The day `day` of the month `index`, or that month's last when it is shorter: where a turn of the
 * month or year wheel lands, keeping the day of the month.
 */
export function dayInMonth(
  index: number,
  day: number,
  known: CalendarDay,
  calendar: CalendarPreference,
): number {
  let at = middleOfMonth(index, known, calendar);
  // The reckoning can miss by a few days: walk into the month.
  for (let step = 0; step < 31; step += 1) {
    const off = monthIndexOf(at, calendar) - index;
    if (off === 0) break;
    at = addDays(at, off < 0 ? 1 : -1);
  }
  const month = calendarDayOf(at, calendar);
  return addDays(month.monthStart, Math.min(day, month.monthLength) - 1);
}
