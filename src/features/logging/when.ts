// When a sitting happened and how long it took, as the log sheet picks them. Untouched, a log is
// "now": the
// moment the sheet opened, just after the sitting when it is logged straight
// away. Logged later, it is a day and an hour, kept as approximate to the hour.
// The length is optional. Pure, so it can be tested without the interface.

import { localDaysBetween } from '@/i18n/format';

/** Days the day wheel reaches back, today included: a year, so old sittings can be corrected. */
export const DAYS_BACK = 366;

/** A day before the sheet opened (0 = today) and an hour; a null hour is now, today only. */
export interface When {
  readonly daysAgo: number;
  readonly hour: number | null;
}

export const NOW: When = { daysAgo: 0, hour: null };

/** Noon of a day before the sheet opened: a safe instant to name that day by. */
export function noonOf(daysAgo: number, opened: number): number {
  const day = new Date(opened);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - daysAgo, 12).getTime();
}

/** The hour wheel's rows: each hour of the day, up to the current one today, then now. */
export function hourRows(daysAgo: number, opened: number): (number | null)[] {
  const last = daysAgo === 0 ? new Date(opened).getHours() : 23;
  const hours = Array.from({ length: last + 1 }, (_, hour): number | null => hour);
  return daysAgo === 0 ? [...hours, null] : hours;
}

/**
 * The day and hour a recorded time falls in, counted back from the sheet's
 * opening, for correcting a sitting already logged. Beyond the wheels' reach
 * it takes the nearest they have.
 */
export function whenOf(time: number, opened: number): When {
  const daysAgo = Math.min(DAYS_BACK - 1, Math.max(0, localDaysBetween(time, opened)));
  const hour = new Date(time).getHours();
  return { daysAgo, hour: daysAgo === 0 ? Math.min(hour, new Date(opened).getHours()) : hour };
}

/** Moves to another day, keeping the hour where that day has it; otherwise now. */
export function withDay(when: When, daysAgo: number, opened: number): When {
  if (daysAgo === when.daysAgo) return when;
  const hour = when.hour ?? new Date(opened).getHours();
  return hourRows(daysAgo, opened).includes(hour) ? { daysAgo, hour } : NOW;
}

/** The instant a choice stands for: the sheet's opening for now, else the start of that hour. */
export function timeOf(when: When, opened: number): number {
  if (when.hour === null) return opened;
  const day = new Date(opened);
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() - when.daysAgo,
    when.hour,
  ).getTime();
}

/**
 * A session's length is picked as hours and minutes, each minute up to 23:59:
 * a sitting fits in a day. Zero means no length was given.
 */
export const LENGTH_HOURS = 24;

/** A length's whole hours and remaining minutes; no length shows as zero. */
export function splitLength(total: number | null): { hours: number; minutes: number } {
  const value = total ?? 0;
  return { hours: Math.floor(value / 60), minutes: value % 60 };
}

/** Hours and minutes as a length in minutes; zero is no length. */
export function joinLength(hours: number, minutes: number): number | null {
  const total = hours * 60 + minutes;
  return total > 0 ? total : null;
}
