// The wird by week and by year on Activity, each browsed back with its arrows: a week from
// Saturday, a day a column, and a year of the learner's calendar, a month a row. What fills them is
// what fills the wird: recitation from memory, each ayah once a day (reviews/wird.ts), so a day
// reads the same here as in «أيامك» and on Home's ring. A day with nothing logged still asks its
// wird; days still to come, and days before the first log, ask nothing. The year's numbers are in
// the unit chosen under it, ayat or pages, what was recited measured in it exactly; how full a
// month is, and the week's bars, are measured against the wird in its own unit, so they do not move
// when the numbers' unit does (a page of Juz ʿAmma holds about twenty ayat, while a wird set in
// pages turns into ayat at the Mushaf's average of ten). Pure.

import type { AppEvent } from '@/engine/events';
import type { Replay } from '@/engine/replay';
import { measure } from '@/features/reviews/portion';
import {
  amountIn,
  fillsWird,
  reached,
  recitedByDay,
  wirdByDay,
  wirdFor,
  wirdUnit,
  type DayWird,
  type WirdProgress,
} from '@/features/reviews/wird';
import { localDaysBetween, monthIndexOf, monthsAfter, WEEK_START } from '@/i18n/format';
import type { Span } from '@/quran/ranges';
import type { CalendarPreference, PortionUnit, Preferences } from '@/storage/preferences';

type WirdPreferences = Pick<Preferences, 'portion' | 'wird'>;

/** The units the wird charts are shown in, named as Activity's unit row names them. */
export const CHART_UNITS = ['ayat', 'pages'] as const;
export type ChartUnit = (typeof CHART_UNITS)[number];

export const portionUnitOf = (unit: ChartUnit): PortionUnit => (unit === 'ayat' ? 'ayah' : 'page');

/** The charts' unit until one is chosen: the wird's own (`wirdUnit`); pages for hizb or juz. */
export const firstChartUnit = (preferences: WirdPreferences): ChartUnit =>
  wirdUnit(preferences) === 'ayah' ? 'ayat' : 'pages';

/** What the wird charts read, back to the first sitting from memory. */
export interface WirdHistory {
  /** Each day's progress against its wird, by days before now, for the days with a sitting. */
  readonly byDay: ReadonlyMap<number, WirdProgress>;
  /** What each of those days recited from memory. */
  readonly recited: ReadonlyMap<number, readonly Span[]>;
  /** How long ago the first sitting from memory was: -1 for none. */
  readonly firstDaysAgo: number;
}

export function wirdHistory(
  events: readonly AppEvent[],
  replay: Replay,
  now: number,
  preferences: WirdPreferences,
): WirdHistory {
  const firstDaysAgo = replay.reviews
    .filter(fillsWird)
    .reduce((most, review) => Math.max(most, localDaysBetween(review.recitedAt, now)), -1);
  return {
    byDay: wirdByDay(events, replay, now, preferences, firstDaysAgo + 1),
    recited: recitedByDay(replay.reviews, now, firstDaysAgo + 1),
    firstDaysAgo,
  };
}

/** One day of a week: what it asked and what was recited, in the chosen unit. */
export interface WirdDay {
  /** Days before now: 0 is today, below 0 a day still to come. */
  readonly daysAgo: number;
  readonly time: number;
  /** Still to come, or before the first log: nothing to show. */
  readonly blank: boolean;
  readonly amount: number;
  readonly target: number;
  /** The day's whole wird was recited. */
  readonly done: boolean;
}

/** One month of a year; the month in course counts its days so far. */
export interface WirdMonth {
  /** A day in it, for its name. */
  readonly time: number;
  /** What was recited, and what the month's days asked, in the chosen unit. */
  readonly amount: number;
  readonly target: number;
  /** How much of the month's wird was recited, in the wird's own unit: 1 is all of it. */
  readonly share: number;
  readonly done: boolean;
  /** Still to come, or wholly before the first log. */
  readonly blank: boolean;
  readonly current: boolean;
}

/** The time `daysAgo` days before now, as wird.ts counts days. */
function dayTime(now: number, daysAgo: number): number {
  const day = new Date(now);
  day.setDate(day.getDate() - daysAgo);
  return day.getTime();
}

/** Where today sits in its week: 0 on Saturday. */
const weekPlace = (now: number) => (new Date(now).getDay() - WEEK_START + 7) % 7;

/** A week's days as days before now, Saturday first: this week when `weeksAgo` is 0. */
export function weekDaysAgo(now: number, weeksAgo: number): number[] {
  const saturday = weekPlace(now) + weeksAgo * 7;
  return Array.from({ length: 7 }, (_, index) => saturday - index);
}

/** What a day's wird asks in `unit`, both parts added; converted only from another unit. */
function targetIn(wird: DayWird, unit: PortionUnit): number {
  const parts = 'total' in wird ? [wird.total] : [wird.memorize, wird.review];
  return parts.reduce(
    (sum, part) =>
      part === null ? sum : sum + (part.unit === unit ? part.amount : amountIn(part, unit)),
    0,
  );
}

/** What a day recited from memory, measured in `unit`, each ayah once. */
const recitedIn = (history: WirdHistory, daysAgo: number, unit: PortionUnit) =>
  measure(history.recited.get(daysAgo) ?? [], unit);

/** The days of a week, Saturday first. */
export function wirdWeek(
  history: WirdHistory,
  preferences: WirdPreferences,
  now: number,
  weeksAgo: number,
  unit: PortionUnit,
): WirdDay[] {
  return weekDaysAgo(now, weeksAgo).map((daysAgo) => {
    const time = dayTime(now, daysAgo);
    const logged = history.byDay.get(daysAgo);
    return {
      daysAgo,
      time,
      blank: daysAgo < 0 || daysAgo > history.firstDaysAgo,
      amount: daysAgo < 0 ? 0 : recitedIn(history, daysAgo, unit),
      target: targetIn(wirdFor(preferences, time), unit),
      done: logged !== undefined && reached(logged),
    };
  });
}

/** The first month (a running index, as `monthIndexOf`) of the calendar year `yearsAgo` back. */
function yearStart(now: number, yearsAgo: number, calendar: CalendarPreference): number {
  const month = monthIndexOf(now, calendar);
  return month - (((month % 12) + 12) % 12) - 12 * yearsAgo;
}

/** The twelve months of a calendar year, its first month first. */
export function wirdYear(
  history: WirdHistory,
  preferences: WirdPreferences,
  now: number,
  yearsAgo: number,
  calendar: CalendarPreference,
  unit: PortionUnit,
): WirdMonth[] {
  const own = portionUnitOf(firstChartUnit(preferences));
  const thisMonth = monthIndexOf(now, calendar);
  const start = yearStart(now, yearsAgo, calendar);
  const months = Array.from({ length: 12 }, () => ({
    time: 0,
    amount: 0,
    target: 0,
    ownAmount: 0,
    ownTarget: 0,
    counted: false,
  }));
  // Back from today through the year, day by day: only days that have passed are counted.
  for (let daysAgo = 0; ; daysAgo += 1) {
    const time = dayTime(now, daysAgo);
    const index = monthIndexOf(time, calendar) - start;
    if (index < 0) break;
    if (index > 11) continue;
    const month = months[index]!;
    month.time = time;
    if (daysAgo > history.firstDaysAgo) continue;
    const wird = wirdFor(preferences, time);
    month.amount += recitedIn(history, daysAgo, unit);
    month.target += targetIn(wird, unit);
    month.ownAmount += recitedIn(history, daysAgo, own);
    month.ownTarget += targetIn(wird, own);
    month.counted = true;
  }
  return months.map((month, offset) => ({
    // A month still to come is named by the same day of it (only ever forward from now).
    time: month.time || monthsAfter(now, start + offset - thisMonth, calendar),
    amount: month.amount,
    target: month.target,
    share: month.ownTarget > 0 ? month.ownAmount / month.ownTarget : 0,
    done: month.ownTarget > 0 && month.ownAmount >= month.ownTarget,
    blank: !month.counted,
    current: start + offset === thisMonth,
  }));
}

/** How many weeks back there is anything to show: to the week of the first sitting. */
export function weeksBack(now: number, firstDaysAgo: number): number {
  if (firstDaysAgo < 0) return 0;
  return Math.max(0, Math.floor((firstDaysAgo - weekPlace(now) + 6) / 7));
}

/** How many calendar years back there is anything to show: to the year of the first sitting. */
export function yearsBack(now: number, firstDaysAgo: number, calendar: CalendarPreference): number {
  if (firstDaysAgo < 0) return 0;
  const first = monthIndexOf(dayTime(now, firstDaysAgo), calendar);
  return Math.max(0, Math.floor((yearStart(now, 0, calendar) - first + 11) / 12));
}
