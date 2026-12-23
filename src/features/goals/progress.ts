// How far a goal has come and whether it is on pace. Pure.
//
// What counts, by the goal's kind:
// - memorize: the range's ayat memorized (all of it: held now; an amount: newly held since);
// - review: its ayat recited from memory;
// - read: its ayat recited or read, the Mushaf's own sittings included (reading «نظرًا» is reading,
//   and memorization and review still move reading goals).
//
// A goal asks a portion of its range: all of it, an amount in a unit (juz, hizb, rub', page, surah
// or ayah by the range they cover; minutes by the sittings' lengths), or any amount. It asks it by
// a last day, the pace comparing the share done with the share of the time gone and saying how much
// a day is left; or every day, week or month (`repeatOf`), until a last day if it has one. A goal
// set to start later counts from its first day. Goals never change the daily portion.

import { GOAL_UNITS, type GoalPeriod, type GoalUnit } from '@/engine/events';
import type { Goal } from '@/engine/goals';
import type { Replay } from '@/engine/replay';
import { stillOffered, type Finished } from '@/features/mushaf/readingTracker';
import { dayOfMonth, localDaysBetween, monthIndexOf, monthsAfter, WEEK_START } from '@/i18n/format';
import {
  hizbOfOrdinal,
  hizbSpan,
  juzOfOrdinal,
  juzSpan,
  pageOfOrdinal,
  rubOfOrdinal,
  rubSpan,
  spanPages,
} from '@/quran/divisions';
import { mergeSpans, spansOfMask, surahSpan, type Span } from '@/quran/ranges';
import { AYAH_COUNT, surahOfOrdinal, wordsOf } from '@/quran/reference';
import type { CalendarPreference } from '@/storage/preferences';

export type Pace = 'upcoming' | 'done' | 'ahead' | 'onPace' | 'behind' | 'overdue';

/** An amount in a unit, e.g. 2.5 pages. */
export interface Amount {
  readonly amount: number;
  readonly unit: GoalUnit;
}

export interface GoalProgress {
  /** The goal's unit, which `total` and `done` are in. */
  readonly unit: GoalUnit;
  readonly total: number;
  readonly done: number;
  /** done / total, 0–1. */
  readonly share: number;
  /** The share of the time gone, 0–1. */
  readonly expected: number;
  readonly pace: Pace;
  /** Days left, today included; 0 once the last day has passed. */
  readonly daysLeft: number;
  /** What a day asks to finish by the last day; null when done, overdue or not begun. */
  readonly perDay: Amount | null;
  /** 1 for each of the goal's ayat done, by ordinal. */
  readonly doneAyat: Uint8Array;
  /** All of the range: its bar lights what is done where it lies; else an amount fills it. */
  readonly inPlace: boolean;
}

/** Ahead means more than this share beyond the time gone. */
const AHEAD = 0.05;

/** The unit an amount under one of its own steps down to. */
const SMALLER: Readonly<Record<GoalUnit, GoalUnit | null>> = {
  juz: 'page',
  hizb: 'page',
  rub: 'page',
  page: 'ayah',
  surah: 'ayah',
  ayah: null,
  minute: null,
};

/** The parts a unit divides the Qur'an into, each counted as the share of it covered. */
const PARTS: Partial<
  Record<GoalUnit, readonly [of: (ordinal: number) => number, span: (part: number) => Span]>
> = {
  juz: [juzOfOrdinal, juzSpan],
  hizb: [hizbOfOrdinal, hizbSpan],
  rub: [rubOfOrdinal, rubSpan],
  surah: [surahOfOrdinal, surahSpan],
};

/** The last day's end (local), from YYYY-MM-DD. */
export function lastDayOf(by: string): number {
  const [year, month, day] = by.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day, 23, 59, 59, 999).getTime();
}

/** The first day's start (local), from YYYY-MM-DD. */
export function firstDayOf(from: string): number {
  const [year, month, day] = from.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day).getTime();
}

/** When what counts towards a goal begins: its first day, or when it was set. */
export const startOf = (goal: Goal): number =>
  goal.from === null ? goal.since : Math.max(goal.since, firstDayOf(goal.from));

/**
 * How much of a unit some ayat make: ayat by count, pages by their words, and juz, hizb, rub' or
 * surah as the share of each actual one covered, so a whole juz is one juz whatever its pages.
 * Minutes are not measured by ayat: 0.
 */
export function measure(spans: readonly Span[], unit: GoalUnit): number {
  const merged = mergeSpans(spans);
  if (unit === 'ayah') return merged.reduce((sum, span) => sum + span.to - span.from + 1, 0);
  if (unit === 'page') return merged.reduce((sum, span) => sum + spanPages(span), 0);
  const parts = PARTS[unit];
  if (!parts) return 0;
  const [of, spanOfPart] = parts;
  let total = 0;
  for (const span of merged) {
    for (let part = of(span.from); part <= of(span.to); part += 1) {
      const whole = spanOfPart(part);
      const from = Math.max(span.from, whole.from);
      const to = Math.min(span.to, whole.to);
      if (from <= to) total += spanPages({ from, to }) / spanPages(whole);
    }
  }
  return total;
}

/** The goal's ayat, as a mask over the Qur'an. */
function maskOf(spans: readonly Span[]): Uint8Array {
  const mask = new Uint8Array(AYAH_COUNT);
  for (const span of spans) mask.fill(1, span.from, span.to + 1);
  return mask;
}

/**
 * 1 for each of the goal's ayat done, counting what happened from `since`. A memorization goal
 * counts what is held now, whenever it was memorized.
 */
function doneMask(
  goal: Goal,
  replay: Replay,
  sittings: readonly Finished[],
  since: number,
  until = Infinity,
): Uint8Array {
  const inGoal = maskOf(goal.spans);
  const done = new Uint8Array(AYAH_COUNT);
  const mark = (span: Span) => {
    for (let o = span.from; o <= span.to; o += 1) if (inGoal[o] === 1) done[o] = 1;
  };
  if (goal.kind === 'memorize') {
    for (const span of mergeSpans(goal.spans))
      for (let o = span.from; o <= span.to; o += 1) if (replay.memorized[o] === 1) done[o] = 1;
    return done;
  }
  for (const review of replay.reviews) {
    if (review.recitedAt < since || review.recitedAt >= until) continue;
    if (goal.kind === 'review' && review.mode === 'reading') continue;
    review.passages.forEach(mark);
  }
  if (goal.kind === 'read') {
    for (const sitting of sittings) {
      if (sitting.startedAt < since || sitting.startedAt >= until) continue;
      if (stillOffered(sitting, replay.reviews)) sitting.spans.forEach(mark);
    }
  }
  return done;
}

/**
 * 1 for each of the goal's ayat done since `since`. For a memorization goal, what was recited
 * from memory and is held now, but was not held when `since` came (`heldAtSince`).
 */
function maskSince(
  goal: Goal,
  replay: Replay,
  since: number,
  sittings: readonly Finished[],
  heldAtSince: Uint8Array | undefined,
  until = Infinity,
): Uint8Array {
  if (goal.kind !== 'memorize') return doneMask(goal, replay, sittings, since, until);
  const recited = doneMask({ ...goal, kind: 'review' }, replay, sittings, since, until);
  for (let o = 0; o < AYAH_COUNT; o += 1)
    if (recited[o] === 1 && (heldAtSince?.[o] === 1 || replay.memorized[o] !== 1)) recited[o] = 0;
  return recited;
}

/**
 * Minutes spent on the goal's range since `since`: the sittings logged with a length (from memory,
 * or for a reading goal, also «نظرًا») and the Mushaf's own sittings for a reading goal, each by
 * the share of its words that lie in the range. A memorization goal counts the time on its ayat
 * not yet held when it or its period began (`heldAtStart`), as its amounts count them.
 */
function minutesSince(
  goal: Goal,
  replay: Replay,
  sittings: readonly Finished[],
  since: number,
  until = Infinity,
  heldAtStart?: Uint8Array,
): number {
  const inGoal = maskOf(goal.spans);
  if (goal.kind === 'memorize' && heldAtStart)
    for (let o = 0; o < inGoal.length; o += 1) if (heldAtStart[o] === 1) inGoal[o] = 0;
  const share = (spans: readonly Span[]) => {
    let all = 0;
    let inside = 0;
    for (const span of spans)
      for (let o = span.from; o <= span.to; o += 1) {
        all += wordsOf(o);
        if (inGoal[o] === 1) inside += wordsOf(o);
      }
    return all === 0 ? 0 : inside / all;
  };
  let minutes = 0;
  for (const review of replay.reviews) {
    if (review.recitedAt < since || review.recitedAt >= until || !review.durationMinutes) continue;
    if (goal.kind !== 'read' && review.mode === 'reading') continue;
    minutes += review.durationMinutes * share(review.passages);
  }
  if (goal.kind === 'read')
    for (const sitting of sittings)
      if (
        sitting.startedAt >= since &&
        sitting.startedAt < until &&
        stillOffered(sitting, replay.reviews)
      )
        minutes += sitting.minutes * share(sitting.spans);
  return minutes;
}

/** An amount as it is shown: ayat and minutes whole, other units to a tenth. */
const shown = (amount: number, unit: GoalUnit) =>
  unit === 'ayah' || unit === 'minute' ? Math.round(amount) : Math.round(amount * 10) / 10;

/** An amount left to do over some days, rounded up as it is shown. */
const perDayOf = (left: number, days: number, unit: GoalUnit): Amount => {
  const value = left / Math.max(1, days);
  return {
    amount: unit === 'ayah' || unit === 'minute' ? Math.ceil(value) : Math.ceil(value * 10) / 10,
    unit,
  };
};

/** An amount of some ayat in a unit, stepping down while it is under one. */
export function amountOf(spans: readonly Span[], unit: GoalUnit, perDays = 1): Amount {
  const value = measure(spans, unit) / perDays;
  const smaller = SMALLER[unit];
  if (value > 0 && value < 1 && smaller) return amountOf(spans, smaller, perDays);
  return { amount: unit === 'ayah' ? Math.ceil(value) : Math.ceil(value * 10) / 10, unit };
}

/** The range's ayat a memorization goal could still memorize: those not held at `heldAtSince`. */
function openSpans(goal: Goal, heldAtSince: Uint8Array | undefined): Span[] {
  return spansOfMask(
    maskOf(goal.spans).map((inGoal, o) => inGoal & (heldAtSince?.[o] === 1 ? 0 : 1)),
  );
}

/** A memorization goal whose whole range is held now. */
const allHeld = (goal: Goal, replay: Replay) =>
  mergeSpans(goal.spans).every((span) =>
    replay.memorized.subarray(span.from, span.to + 1).every((held) => held === 1),
  );

/** How far a goal with a last day has come. */
export function progressOf(
  goal: Goal,
  replay: Replay,
  now: number,
  sittings: readonly Finished[] = [],
  /** 1 where an ayah was held when the goal began: an amount to memorize counts the rest. */
  heldAtStart?: Uint8Array,
): GoalProgress {
  const spans = mergeSpans(goal.spans);
  const start = startOf(goal);
  const counted = goal.amount !== null;
  const minutes = goal.unit === 'minute';
  // All of the range counts what is done in it; an amount to memorize, what was newly held.
  const doneAyat =
    counted && goal.kind === 'memorize'
      ? maskSince(goal, replay, start, sittings, heldAtStart)
      : doneMask(goal, replay, sittings, start);
  const done = minutes
    ? shown(minutesSince(goal, replay, sittings, start, Infinity, heldAtStart), 'minute')
    : measure(spansOfMask(doneAyat), goal.unit);
  const capacity = minutes
    ? Infinity
    : measure(
        goal.kind === 'memorize' && counted ? openSpans(goal, heldAtStart) : spans,
        goal.unit,
      );
  const total = counted ? Math.min(goal.amount!, shown(capacity, goal.unit)) : capacity;

  const share = total <= 0 ? 1 : Math.min(1, shown(done, goal.unit) / total);
  // shortcut: a goal that repeats has no last day, so it reads as open-ended here; its own
  // screens use `repeatOf`, not this pace.
  const last = lastDayOf(goal.by ?? '9999-12-31');
  const days = Math.max(1, localDaysBetween(start, last) + 1);
  const gone = Math.min(days, Math.max(0, localDaysBetween(start, now)));
  const expected = gone / days;
  const daysLeft = now > last ? 0 : localDaysBetween(Math.max(now, start), last) + 1;
  const pace: Pace =
    share >= 1
      ? 'done'
      : now < start
        ? 'upcoming'
        : now > last
          ? 'overdue'
          : share >= expected + AHEAD
            ? 'ahead'
            : share >= expected
              ? 'onPace'
              : 'behind';
  const asking = pace !== 'done' && pace !== 'overdue' && pace !== 'upcoming';
  const perDay = !asking
    ? null
    : counted
      ? perDayOf(total - done, daysLeft, goal.unit)
      : amountOf(
          spansOfMask(maskOf(spans).map((inGoal, o) => inGoal & (1 - doneAyat[o]!))),
          goal.unit,
          daysLeft,
        );
  return {
    unit: goal.unit,
    total,
    done,
    share,
    expected,
    pace,
    daysLeft,
    perDay,
    doneAyat,
    inPlace: !counted,
  };
}

/** The start of the day `now` falls in, local time. */
export function midnightOf(now: number): number {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  return midnight.getTime();
}

/** The day, the week (from Saturday) or the month (in the reader's calendar) a time falls in. */
function unitStartOf(every: GoalPeriod, time: number, calendar: CalendarPreference): number {
  const start = new Date(midnightOf(time));
  if (every === 'week') start.setDate(start.getDate() - ((start.getDay() - WEEK_START + 7) % 7));
  if (every === 'month') {
    const date = dayOfMonth(start.getTime(), calendar) ?? start.getDate();
    start.setDate(start.getDate() - (date - 1));
  }
  return start.getTime();
}

/** A day, week or month start moved on by `steps` of them. */
function stepped(
  start: number,
  every: GoalPeriod,
  steps: number,
  calendar: CalendarPreference,
): number {
  if (every === 'month') return monthsAfter(start, steps, calendar);
  const moved = new Date(start);
  moved.setDate(moved.getDate() + steps * (every === 'week' ? 7 : 1));
  return moved.getTime();
}

/**
 * When the period `now` falls in began. A period of one day, week or month is the calendar's: its
 * day, its week from Saturday, its month in the reader's calendar (Gregorian when the runtime
 * cannot give the Hijri one). A longer one runs on from the day, week or month `anchor` (the goal's
 * first day) falls in.
 */
export function periodStartOf(
  every: GoalPeriod,
  now: number,
  calendar: CalendarPreference,
  count = 1,
  anchor = now,
): number {
  const here = unitStartOf(every, now, calendar);
  if (count <= 1) return here;
  const first = unitStartOf(every, anchor, calendar);
  const units =
    every === 'month'
      ? monthIndexOf(here, calendar) - monthIndexOf(first, calendar)
      : Math.round(localDaysBetween(first, here) / (every === 'week' ? 7 : 1));
  return stepped(first, every, Math.floor(units / count) * count, calendar);
}

/** When the period that began at `start` ends, and the next begins. */
export function periodEndOf(
  every: GoalPeriod,
  start: number,
  calendar: CalendarPreference,
  count = 1,
): number {
  return stepped(start, every, count, calendar);
}

/** What was done towards a goal today, in its unit (stepping down while under one). */
export function todayOf(
  goal: Goal,
  replay: Replay,
  now: number,
  sittings: readonly Finished[] = [],
  /** 1 where an ayah was held when today began: what a memorization goal got today is the rest. */
  heldAtMidnight?: Uint8Array,
): Amount {
  const since = Math.max(midnightOf(now), startOf(goal));
  if (goal.unit === 'minute')
    return {
      amount: shown(
        minutesSince(goal, replay, sittings, since, Infinity, heldAtMidnight),
        'minute',
      ),
      unit: 'minute',
    };
  return amountOf(spansOfMask(maskSince(goal, replay, since, sittings, heldAtMidnight)), goal.unit);
}

/** This period's part of a goal that repeats. */
export interface RepeatProgress {
  readonly every: GoalPeriod;
  /** How many days, weeks or months the period is. */
  readonly count: number;
  /** When this period began, and when the next begins. */
  readonly since: number;
  readonly until: number;
  readonly unit: GoalUnit;
  /** What each period asks, in the unit: the amount, or all of the range; 0 for any amount. */
  readonly target: number;
  /** What this period has done, in the unit, as shown (ayat and minutes whole, else a tenth). */
  readonly done: number;
  /** done / what the period can ask, 0–1; any amount: 1 once anything is done. */
  readonly share: number;
  /** 1 for each of the goal's ayat done this period: an all-of-it goal's bar lights them. */
  readonly doneAyat: Uint8Array;
  /** All of the range: its bar lights what is done where it lies; else an amount fills it. */
  readonly inPlace: boolean;
  /** A memorization goal whose whole range is held now: there is nothing left to ask. */
  readonly finished: boolean;
  /** Before its first day: nothing counts yet. */
  readonly upcoming: boolean;
}

/** A goal that repeats until a last day, once that day has passed. */
export const endedOf = (goal: Goal, now: number): boolean =>
  goal.every !== null && goal.by !== null && now > lastDayOf(goal.by);

/**
 * The period of a goal that repeats as `now` stands, within its first and last days: before its
 * first day, the first period (upcoming); after its last, the last. A goal that starts later runs
 * its periods on from its first day, and its first period counts from that day (a week from
 * Saturday begun on a Wednesday counts from the Wednesday); one without counts all of its period,
 * even before it was set.
 */
export function repeatPeriodOf(
  goal: Goal,
  now: number,
  calendar: CalendarPreference,
): { since: number; until: number; upcoming: boolean } {
  const every = goal.every ?? 'day';
  const count = goal.everyCount;
  const first = goal.from === null ? null : firstDayOf(goal.from);
  const last = goal.by === null ? Infinity : lastDayOf(goal.by);
  const begins = periodStartOf(
    every,
    Math.max(first ?? -Infinity, Math.min(now, last)),
    calendar,
    count,
    first ?? goal.since,
  );
  return {
    since: first === null ? begins : Math.max(begins, first),
    until: Math.min(periodEndOf(every, begins, calendar, count), last + 1),
    upcoming: first !== null && now < first,
  };
}

/**
 * How far this period has come towards a goal that repeats. All of the period counts, from its
 * first day, even before the goal was set: today's reading counts towards a goal set tonight.
 * A period never asks more than the range holds, nor, for memorization, more than was still to
 * memorize when it began. A goal that stops on a last day ends its last period there, and once
 * the day has passed reads as it stood on it.
 */
export function repeatOf(
  goal: Goal,
  replay: Replay,
  now: number,
  calendar: CalendarPreference,
  sittings: readonly Finished[] = [],
  /** 1 where an ayah was held when the period began. */
  heldAtStart?: Uint8Array,
): RepeatProgress {
  const every = goal.every ?? 'day';
  const count = goal.everyCount;
  const { since, until, upcoming } = repeatPeriodOf(goal, now, calendar);
  const finished = goal.kind === 'memorize' && allHeld(goal, replay);
  // Before its first day nothing counts towards it.
  const doneAyat = upcoming
    ? new Uint8Array(AYAH_COUNT)
    : maskSince(goal, replay, since, sittings, heldAtStart, until);
  const base = {
    every,
    count,
    since,
    until,
    unit: goal.unit,
    doneAyat,
    finished,
    upcoming,
    inPlace: false,
  };
  if (goal.unit === 'minute') {
    const target = goal.amount ?? 0;
    const done = upcoming
      ? 0
      : shown(minutesSince(goal, replay, sittings, since, until, heldAtStart), 'minute');
    return { ...base, target, done, share: target <= 0 ? 1 : Math.min(1, done / target) };
  }
  const done = shown(measure(spansOfMask(doneAyat), goal.unit), goal.unit);
  if (goal.any) return { ...base, target: 0, done, share: doneAyat.includes(1) ? 1 : 0 };
  const capacity = shown(
    measure(goal.kind === 'memorize' ? openSpans(goal, heldAtStart) : goal.spans, goal.unit),
    goal.unit,
  );
  const target = goal.amount ?? capacity;
  const asked = Math.min(target, capacity);
  return {
    ...base,
    target,
    done,
    share: asked <= 0 ? 1 : Math.min(1, done / asked),
    inPlace: goal.amount === null,
  };
}

/**
 * Whether Home shows a goal: begun, and still asking something or within its days. A dated goal
 * that is done stays until its last day passes; one past its day unfinished stays, saying so. A
 * goal that repeats stays while it asks something, until its last day if it has one.
 */
export function onHome(
  goal: Goal,
  replay: Replay,
  now: number,
  calendar: CalendarPreference,
  sittings: readonly Finished[] = [],
): boolean {
  if (startOf(goal) > now) return false;
  if (goal.every !== null)
    return !endedOf(goal, now) && !repeatOf(goal, replay, now, calendar, sittings).finished;
  return !(
    goal.by !== null &&
    now > lastDayOf(goal.by) &&
    progressOf(goal, replay, now, sittings).pace === 'done'
  );
}

/**
 * The units an amount of a range can be counted in: those it holds more than one of (a range of
 * a few ayat is not counted in juz, and «سورة واحدة من الملك» is all of al-Mulk), and always
 * ayat. Minutes are not of the range.
 */
export function unitsFor(spans: readonly Span[]): GoalUnit[] {
  return GOAL_UNITS.filter(
    (unit) =>
      unit !== 'minute' && (unit === 'ayah' || Math.round(measure(spans, unit) * 100) / 100 > 1),
  );
}

/**
 * The first of the goal's ayat not done yet, in the Mushaf's order; null once all are. Done
 * counts from the goal's start, or from `since` (a goal that repeats: this period).
 */
export function nextAyahOf(
  goal: Goal,
  replay: Replay,
  sittings: readonly Finished[] = [],
  since = startOf(goal),
): number | null {
  const done = doneMask(goal, replay, sittings, since);
  for (const span of mergeSpans(goal.spans))
    for (let o = span.from; o <= span.to; o += 1) if (done[o] !== 1) return o;
  return null;
}

/**
 * What to review next for a review goal: from its first ayah not reviewed since it began (or
 * since `since`), on while not reviewed, within that ayah's surah and page.
 */
export function nextReviewOf(goal: Goal, replay: Replay, since = startOf(goal)): Span | null {
  const first = nextAyahOf(goal, replay, [], since);
  if (first === null) return null;
  const done = doneMask(goal, replay, [], since);
  const inGoal = maskOf(goal.spans);
  const surah = surahSpan(surahOfOrdinal(first));
  const page = pageOfOrdinal(first);
  let to = first;
  while (
    to + 1 <= surah.to &&
    inGoal[to + 1] === 1 &&
    done[to + 1] !== 1 &&
    pageOfOrdinal(to + 1) === page
  )
    to += 1;
  return { from: first, to };
}

/**
 * The unit all of a range is shown in: whole juz count in juz, whole hizb in hizb, whole quarters
 * in rub', whole pages in pages, anything else in ayat.
 */
export function unitOfRange(spans: readonly Span[]): GoalUnit {
  const merged = mergeSpans(spans);
  if (merged.length === 0) return 'ayah';
  const whole = (of: (ordinal: number) => number) =>
    merged.every(
      (span) =>
        (span.from === 0 || of(span.from - 1) !== of(span.from)) &&
        (span.to === AYAH_COUNT - 1 || of(span.to + 1) !== of(span.to)),
    );
  if (whole(juzOfOrdinal)) return 'juz';
  if (whole(hizbOfOrdinal)) return 'hizb';
  if (whole(rubOfOrdinal)) return 'rub';
  if (whole(pageOfOrdinal)) return 'page';
  return 'ayah';
}
