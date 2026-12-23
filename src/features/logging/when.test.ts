import { describe, expect, it } from 'vitest';

import {
  DAYS_BACK,
  LENGTH_HOURS,
  NOW,
  hourRows,
  joinLength,
  noonOf,
  splitLength,
  timeOf,
  whenOf,
  withDay,
} from './when';

/** The sheet opened at 21:15 local time on 19 Oct 2026. */
const OPENED = new Date(2026, 9, 19, 21, 15).getTime();

describe('session time', () => {
  it('is the moment the sheet opened when untouched', () => {
    expect(timeOf(NOW, OPENED)).toBe(OPENED);
  });

  it('is the start of the chosen hour on the chosen day', () => {
    expect(timeOf({ daysAgo: 1, hour: 21 }, OPENED)).toBe(new Date(2026, 9, 18, 21).getTime());
    expect(timeOf({ daysAgo: 19, hour: 0 }, OPENED)).toBe(new Date(2026, 8, 30, 0).getTime());
  });

  it('offers today only the hours so far, then now; other days every hour', () => {
    const today = hourRows(0, OPENED);
    expect(today).toHaveLength(23);
    expect(today.at(-2)).toBe(21);
    expect(today.at(-1)).toBeNull();
    expect(hourRows(1, OPENED)).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
  });

  it('keeps the hour across days, falling back to now when today has not reached it', () => {
    expect(withDay(NOW, 1, OPENED)).toEqual({ daysAgo: 1, hour: 21 });
    expect(withDay({ daysAgo: 1, hour: 8 }, 0, OPENED)).toEqual({ daysAgo: 0, hour: 8 });
    expect(withDay({ daysAgo: 1, hour: 23 }, 0, OPENED)).toEqual(NOW);
    // A wheel settling back on the same day keeps "now" rather than its hour.
    expect(withDay(NOW, 0, OPENED)).toBe(NOW);
  });

  it('never lands after the sheet opened', () => {
    for (let daysAgo = 0; daysAgo < DAYS_BACK; daysAgo += 1) {
      for (const hour of hourRows(daysAgo, OPENED)) {
        expect(timeOf({ daysAgo, hour }, OPENED)).toBeLessThanOrEqual(OPENED);
      }
    }
  });

  it('reads a recorded time back as a day and an hour', () => {
    expect(whenOf(new Date(2026, 9, 19, 14, 20).getTime(), OPENED)).toEqual({
      daysAgo: 0,
      hour: 14,
    });
    expect(whenOf(new Date(2026, 9, 18, 23, 59).getTime(), OPENED)).toEqual({
      daysAgo: 1,
      hour: 23,
    });
    // Whatever the wheels can show, the reading is a row they have.
    const clamped = whenOf(new Date(2020, 0, 1, 5).getTime(), OPENED);
    expect(clamped).toEqual({ daysAgo: DAYS_BACK - 1, hour: 5 });
    expect(whenOf(new Date(2026, 9, 19, 23).getTime(), OPENED)).toEqual({ daysAgo: 0, hour: 21 });
    for (const when of [clamped, whenOf(OPENED, OPENED)]) {
      expect(hourRows(when.daysAgo, OPENED)).toContain(when.hour);
    }
  });

  it('names each day by its noon', () => {
    expect(noonOf(2, OPENED)).toBe(new Date(2026, 9, 17, 12).getTime());
  });
});

describe('session length', () => {
  it('reads and writes hours and minutes, with zero as no length', () => {
    expect(splitLength(null)).toEqual({ hours: 0, minutes: 0 });
    expect(splitLength(95)).toEqual({ hours: 1, minutes: 35 });
    expect(joinLength(1, 35)).toBe(95);
    expect(joinLength(0, 0)).toBeNull();
  });

  it('reaches 23:59 at most, within a day', () => {
    const longest = joinLength(LENGTH_HOURS - 1, 59);
    expect(longest).toBe(1439);
    expect(splitLength(longest)).toEqual({ hours: 23, minutes: 59 });
  });
});
