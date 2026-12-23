// The day's wird (docs/decisions.md#wird): the one daily amount, or new memorization and review
// apart, a weekday's own amounts when some days differ. A setting, never part of history. What
// fills it: everything recited from memory today, each ayah once; apart, an ayah held before today
// fills review and any other fills new memorization. Reading «نظرًا» never fills it (the wird is
// for memorization and its review).

import type { AppEvent } from '@/engine/events';
import { coverageActions, type ActiveReview, type Replay } from '@/engine/replay';
import { localDaysBetween } from '@/i18n/format';
import { mergeSpans, type Span } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';
import type { DayPlan, Portion, PortionUnit, Preferences } from '@/storage/preferences';

import { AYAT_PER_PAGE, PAGES_PER, measure } from './portion';

/** A sitting that counts towards the wird: recited from memory, not read. */
export const fillsWird = (review: Pick<ActiveReview, 'mode'>) => review.mode !== 'reading';

export type DayWird = { readonly total: Portion } | DayPlan;

export function wirdFor(preferences: Pick<Preferences, 'portion' | 'wird'>, now: number): DayWird {
  const { portion, wird } = preferences;
  if (!wird.apart) return { total: portion };
  const apart = { memorize: wird.memorize, review: wird.review };
  return wird.days ? (wird.week[new Date(now).getDay()] ?? apart) : apart;
}

/**
 * The one unit the wird is added up in where its parts are added together: its review's when it
 * has two amounts, else its one amount's (the one amount's own setting is hidden while there are
 * two, so it must not decide the unit then).
 */
export const wirdUnit = ({ portion, wird }: Pick<Preferences, 'portion' | 'wird'>): PortionUnit =>
  wird.apart ? wird.review.unit : portion.unit;

/** One part of the day's wird: how much is done, of how much, in its unit. */
export interface WirdPart {
  readonly done: number;
  readonly budget: number;
  readonly unit: PortionUnit;
}

export type WirdProgress =
  { readonly total: WirdPart } | { readonly memorize: WirdPart | null; readonly review: WirdPart };

/** An amount in `unit`, exactly (the picker's steps are for choosing, not for adding up). */
export function amountIn(portion: Portion, unit: PortionUnit): number {
  const pages =
    portion.unit === 'ayah'
      ? portion.amount / AYAT_PER_PAGE
      : portion.amount * PAGES_PER[portion.unit];
  return unit === 'ayah' ? pages * AYAT_PER_PAGE : pages / PAGES_PER[unit];
}

/**
 * Seven days of the wird from `now`, in one unit: what a week asks, both parts of each day added
 * (docs/decisions.md#wird: the weekly target is seven days of the plan).
 */
export function weekOfWird(
  preferences: Pick<Preferences, 'portion' | 'wird'>,
  unit: PortionUnit,
  now: number,
): number {
  let total = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    const wird = wirdFor(preferences, day.getTime());
    if ('total' in wird) total += amountIn(wird.total, unit);
    else total += (wird.memorize ? amountIn(wird.memorize, unit) : 0) + amountIn(wird.review, unit);
  }
  return Math.round(total * 10) / 10;
}

/** 1 where an ayah was held before `time`: coverage from what had been recorded by then. */
export function heldBefore(
  events: readonly AppEvent[],
  reviews: readonly ActiveReview[],
  time: number,
): Uint8Array {
  const held = new Uint8Array(AYAH_COUNT);
  for (const action of coverageActions(events, reviews)) {
    if (action.time >= time) break; // in recording order
    held.fill(action.add ? 1 : 0, action.span.from, action.span.to + 1);
  }
  return held;
}

const partOf = (spans: readonly Span[], portion: Portion): WirdPart => ({
  done: measure(spans, portion.unit),
  budget: portion.amount,
  unit: portion.unit,
});

/** Today's wird: what was recited from memory today against the day's amounts. */
export function wirdProgress(
  events: readonly AppEvent[],
  history: Replay,
  now: number,
  day: DayWird,
): WirdProgress {
  const today = history.reviews
    .filter((review) => fillsWird(review) && localDaysBetween(review.recitedAt, now) === 0)
    .flatMap((review) => review.passages);
  if ('total' in day) return { total: partOf(today, day.total) };
  const held = heldBefore(events, history.reviews, midnightOf(now));
  return progressOf(today, held, day);
}

function midnightOf(time: number): number {
  const midnight = new Date(time);
  midnight.setHours(0, 0, 0, 0);
  return midnight.getTime();
}

/** A day's logged spans against its wird: apart, by whether each ayah was held as it began. */
function progressOf(spans: readonly Span[], held: Uint8Array, day: DayWird): WirdProgress {
  if ('total' in day) return { total: partOf(spans, day.total) };
  const fresh: Span[] = [];
  const kept: Span[] = [];
  for (const span of mergeSpans(spans)) {
    let from = span.from;
    for (let ordinal = span.from + 1; ordinal <= span.to + 1; ordinal += 1) {
      if (ordinal > span.to || held[ordinal] !== held[from]) {
        (held[from] === 1 ? kept : fresh).push({ from, to: ordinal - 1 });
        from = ordinal;
      }
    }
  }
  return {
    memorize: day.memorize && partOf(fresh, day.memorize),
    review: partOf(kept, day.review),
  };
}

/** Whether a day's wird was reached: every part of it. */
export function reached(progress: WirdProgress): boolean {
  const full = (part: WirdPart) => part.done >= part.budget;
  if ('total' in progress) return full(progress.total);
  return full(progress.review) && (progress.memorize === null || full(progress.memorize));
}

/**
 * What was recited from memory on each of the last `days` days (0 = today) that has a sitting, by
 * whole local days before `now`: the passages of every sitting that fills the wird.
 */
export function recitedByDay(
  reviews: readonly ActiveReview[],
  now: number,
  days: number,
): Map<number, Span[]> {
  const logged = new Map<number, Span[]>();
  for (const review of reviews) {
    if (!fillsWird(review)) continue;
    const daysAgo = Math.max(0, localDaysBetween(review.recitedAt, now));
    if (daysAgo >= days) continue;
    logged.set(daysAgo, [...(logged.get(daysAgo) ?? []), ...review.passages]);
  }
  return logged;
}

/**
 * How far the wird got on each of the last `days` days (0 = today) that has a log, by whole
 * local days before `now`: what was recited from memory, against the wird as it
 * is set now for that weekday (docs/decisions.md#wird). One pass over coverage.
 */
export function wirdByDay(
  events: readonly AppEvent[],
  history: Replay,
  now: number,
  preferences: Pick<Preferences, 'portion' | 'wird'>,
  days: number,
): Map<number, WirdProgress> {
  const logged = recitedByDay(history.reviews, now, days);
  const actions = coverageActions(events, history.reviews);
  const held = new Uint8Array(AYAH_COUNT);
  let next = 0;
  const result = new Map<number, WirdProgress>();
  // Oldest first, so coverage only moves forward.
  for (const daysAgo of [...logged.keys()].sort((a, b) => b - a)) {
    const day = new Date(now);
    day.setDate(day.getDate() - daysAgo);
    const midnight = midnightOf(day.getTime());
    for (; next < actions.length && actions[next]!.time < midnight; next += 1) {
      const action = actions[next]!;
      held.fill(action.add ? 1 : 0, action.span.from, action.span.to + 1);
    }
    result.set(
      daysAgo,
      progressOf(logged.get(daysAgo)!, held, wirdFor(preferences, day.getTime())),
    );
  }
  return result;
}

/**
 * The sittings from memory that recited an ayah not yet held when they were logged: new
 * memorization (a reading never is), by id.
 */
export function freshSittings(
  events: readonly AppEvent[],
  reviews: readonly ActiveReview[],
): Set<string> {
  const actions = coverageActions(events, reviews);
  const held = new Uint8Array(AYAH_COUNT);
  const fresh = new Set<string>();
  let next = 0;
  const sittings = reviews
    .filter((review) => review.mode !== 'reading')
    .sort((a, b) => a.recordedAt - b.recordedAt);
  for (const review of sittings) {
    for (; next < actions.length && actions[next]!.time < review.recordedAt; next += 1) {
      const action = actions[next]!;
      held.fill(action.add ? 1 : 0, action.span.from, action.span.to + 1);
    }
    const spans = review.parts.flatMap((part) => part.spans);
    if (spans.some((span) => held.subarray(span.from, span.to + 1).includes(0))) {
      fresh.add(review.id);
    }
  }
  return fresh;
}
