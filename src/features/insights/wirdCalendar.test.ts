import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { localTimestamp } from '@/engine/time';
import { AYAT_PER_PAGE, measure } from '@/features/reviews/portion';
import { monthIndexOf } from '@/i18n/format';
import { spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { createReadingReviewEvent, createSessionReviewEvent } from '@/state/reviewEvent';
import { DEFAULT_PREFERENCES, type DayPlan, type Preferences } from '@/storage/preferences';

import {
  firstChartUnit,
  weekDaysAgo,
  weeksBack,
  wirdHistory,
  wirdWeek,
  wirdYear,
  yearsBack,
  type WirdHistory,
} from './wirdCalendar';

const MULK = { start: '67:1', end: '67:30' } as const;
const NABA = { start: '78:1', end: '78:40' } as const;
const FATIHA = { start: '1:1', end: '1:7' } as const;

/** Local noon on Tuesday 13 Jan 2026: the same calendar day wherever the tests run. */
const TUESDAY = new Date(2026, 0, 13, 12).getTime();
const daysBefore = (now: number, days: number) => {
  const day = new Date(now);
  day.setDate(day.getDate() - days);
  return localTimestamp(day);
};

let counter = 0;
function sitting(events: AppEvent[], now: number, days: number, ...passages: AyahRange[]) {
  events.push(
    createSessionReviewEvent(
      {
        id: `calendar-${(counter += 1)}`,
        recitedAt: daysBefore(now, days),
        recordedAt: daysBefore(now, days),
        passages: passages.map((passage) => ({ ...passage, recitations: 1 })),
        mistakes: surahParts(passages.map(spanOf)).map(({ surahId }) => ({
          surah: surahId,
          count: 0,
        })),
      },
      events,
    ),
  );
}

function looking(events: AppEvent[], now: number, days: number, passage: AyahRange) {
  events.push(
    createReadingReviewEvent({
      id: `calendar-${(counter += 1)}`,
      recitedAt: daysBefore(now, days),
      recordedAt: daysBefore(now, days),
      passages: [{ ...passage, recitations: 1 }],
    }),
  );
}

/** Five ayat a day, one amount. */
const FIVE: Preferences = { ...DEFAULT_PREFERENCES, portion: { unit: 'ayah', amount: 5 } };

const historyOf = (events: AppEvent[], now: number, preferences: Preferences) =>
  wirdHistory(events, replay(events, DEFAULT_MODEL), now, preferences);

/** No sittings, but days back to `firstDaysAgo` to show. */
const empty = (firstDaysAgo: number): WirdHistory => ({
  byDay: new Map(),
  recited: new Map(),
  firstDaysAgo,
});

describe('a week of the wird', () => {
  it('runs from Saturday, with the days after today still to come', () => {
    expect(weekDaysAgo(TUESDAY, 0)).toEqual([3, 2, 1, 0, -1, -2, -3]);
    expect(weekDaysAgo(TUESDAY, 1)).toEqual([10, 9, 8, 7, 6, 5, 4]);
  });

  it('counts recitation from memory, never reading, against each day', () => {
    const events: AppEvent[] = [];
    sitting(events, TUESDAY, 3, FATIHA); // Saturday: 7 ayat, the first sitting
    looking(events, TUESDAY, 2, NABA); // Sunday: reading only
    sitting(events, TUESDAY, 1, MULK); // Monday: 30 ayat
    const history = historyOf(events, TUESDAY, FIVE);
    expect(history.firstDaysAgo).toBe(3);
    const [saturday, sunday, monday, today, wednesday] = wirdWeek(
      history,
      FIVE,
      TUESDAY,
      0,
      'ayah',
    );
    expect(saturday).toMatchObject({ amount: 7, target: 5, done: true, blank: false });
    expect(sunday).toMatchObject({ amount: 0, target: 5, done: false, blank: false });
    expect(monday).toMatchObject({ amount: 30, target: 5, done: true, blank: false });
    expect(today).toMatchObject({ amount: 0, target: 5, done: false, blank: false });
    // After today, and in the week before the first sitting: nothing to show.
    expect(wednesday!.blank).toBe(true);
    expect(wirdWeek(history, FIVE, TUESDAY, 1, 'ayah').every((day) => day.blank)).toBe(true);
  });

  it('measures what was recited in the chosen unit exactly, and turns the wird into it', () => {
    const events: AppEvent[] = [];
    sitting(events, TUESDAY, 1, MULK); // Monday: 30 ayat
    const page: Preferences = { ...DEFAULT_PREFERENCES, portion: { unit: 'page', amount: 1 } };
    const history = historyOf(events, TUESDAY, page);
    const inAyat = wirdWeek(history, page, TUESDAY, 0, 'ayah')[2]!;
    // The ayat as recited, not the pages times an average.
    expect(inAyat.amount).toBe(30);
    expect(inAyat.target).toBeCloseTo(AYAT_PER_PAGE);
    const inPages = wirdWeek(history, page, TUESDAY, 0, 'page')[2]!;
    expect(inPages.amount).toBeCloseTo(measure([spanOf(MULK)], 'page'));
    expect(inPages.target).toBe(1);
    // Done or not is the wird's own call, whatever the unit shown.
    expect(inAyat.done).toBe(true);
    expect(inPages.done).toBe(true);
  });

  it('adds parts set in different units in the chosen one', () => {
    const preferences: Preferences = {
      ...FIVE,
      wird: {
        ...DEFAULT_PREFERENCES.wird,
        apart: true,
        memorize: { unit: 'ayah', amount: 5 },
        review: { unit: 'page', amount: 1 },
      },
    };
    const inAyat = wirdWeek(empty(10), preferences, TUESDAY, 0, 'ayah')[3]!;
    expect(inAyat.target).toBeCloseTo(5 + AYAT_PER_PAGE);
    const inPages = wirdWeek(empty(10), preferences, TUESDAY, 0, 'page')[3]!;
    expect(inPages.target).toBeCloseTo(5 / AYAT_PER_PAGE + 1);
  });

  it('asks each weekday its own amounts when the days differ', () => {
    const week: DayPlan[] = Array.from({ length: 7 }, () => ({
      memorize: null,
      review: { unit: 'ayah', amount: 5 },
    }));
    week[1] = { memorize: { unit: 'ayah', amount: 3 }, review: { unit: 'ayah', amount: 10 } };
    const preferences: Preferences = {
      ...FIVE,
      wird: { ...DEFAULT_PREFERENCES.wird, apart: true, days: true, week },
    };
    const days = wirdWeek(empty(10), preferences, TUESDAY, 0, 'ayah');
    // Monday is getDay() 1: 3 + 10 ayat; every other day 5.
    expect(days[2]).toMatchObject({ target: 13 });
    expect(days[3]).toMatchObject({ target: 5 });
  });

  it('goes back as far as the week of the first sitting', () => {
    expect(weeksBack(TUESDAY, -1)).toBe(0);
    expect(weeksBack(TUESDAY, 3)).toBe(0); // last Saturday: this week
    expect(weeksBack(TUESDAY, 4)).toBe(1); // the Friday before it
    expect(weeksBack(TUESDAY, 17)).toBe(2);
  });
});

describe('a year of the wird', () => {
  it('adds up each Gregorian month, the month in course to today', () => {
    const now = new Date(2026, 2, 15, 12).getTime(); // 15 March 2026
    const events: AppEvent[] = [];
    sitting(events, now, 42, MULK); // 1 February: 30 ayat
    sitting(events, now, 3, NABA); // 12 March: 40 ayat
    const months = wirdYear(historyOf(events, now, FIVE), FIVE, now, 0, 'gregorian', 'ayah');
    expect(months).toHaveLength(12);
    // January is before the first sitting; April on is still to come.
    expect(months[0]!.blank).toBe(true);
    expect(months[3]!.blank).toBe(true);
    // February: 28 days of 5 ayat asked, 30 recited.
    expect(months[1]).toMatchObject({ amount: 30, target: 140, done: false, blank: false });
    // March: its first 15 days asked, 40 recited; it is the month in course.
    expect(months[2]).toMatchObject({ amount: 40, target: 75, current: true });
    expect(new Date(months[1]!.time).getMonth()).toBe(1);
  });

  it('fills a month against the wird in its own unit, whatever unit its numbers are in', () => {
    const now = new Date(2026, 2, 15, 12).getTime();
    const events: AppEvent[] = [];
    sitting(events, now, 3, NABA); // 40 ayat
    const page: Preferences = { ...DEFAULT_PREFERENCES, portion: { unit: 'page', amount: 1 } };
    const history = historyOf(events, now, page);
    const inPages = wirdYear(history, page, now, 0, 'gregorian', 'page')[2]!;
    const inAyat = wirdYear(history, page, now, 0, 'gregorian', 'ayah')[2]!;
    expect(inAyat.amount).toBe(40);
    expect(inPages.amount).toBeCloseTo(measure([spanOf(NABA)], 'page'));
    // Four days asked a page each (12 to 15 March).
    expect(inPages.share).toBeCloseTo(inPages.amount / 4);
    expect(inAyat.share).toBe(inPages.share);
    expect(inAyat.done).toBe(inPages.done);
  });

  it('follows the Hijri calendar when chosen', () => {
    const now = new Date(2026, 2, 15, 12).getTime();
    const events: AppEvent[] = [];
    sitting(events, now, 3, NABA);
    const months = wirdYear(historyOf(events, now, FIVE), FIVE, now, 0, 'hijri', 'ayah');
    const thisMonth = monthIndexOf(now, 'hijri');
    expect(months).toHaveLength(12);
    const current = months.findIndex((month) => month.current);
    expect(current).toBe(((thisMonth % 12) + 12) % 12);
    expect(months.reduce((sum, month) => sum + month.amount, 0)).toBe(40);
  });

  it('goes back as far as the year of the first sitting', () => {
    const now = new Date(2026, 2, 15, 12).getTime();
    expect(yearsBack(now, -1, 'gregorian')).toBe(0);
    expect(yearsBack(now, 60, 'gregorian')).toBe(0); // January 2026
    expect(yearsBack(now, 90, 'gregorian')).toBe(1); // December 2025
  });
});

describe('the unit the charts open in', () => {
  it("is the review's unit, or the one amount's, and pages for a hizb or a juz", () => {
    const apart = (unit: 'ayah' | 'juz'): Preferences => ({
      ...DEFAULT_PREFERENCES,
      wird: { ...DEFAULT_PREFERENCES.wird, apart: true, review: { unit, amount: 1 } },
    });
    expect(firstChartUnit(apart('ayah'))).toBe('ayat');
    expect(firstChartUnit(apart('juz'))).toBe('pages');
    expect(firstChartUnit(FIVE)).toBe('ayat');
    expect(firstChartUnit({ ...FIVE, portion: { unit: 'page', amount: 2 } })).toBe('pages');
  });
});
