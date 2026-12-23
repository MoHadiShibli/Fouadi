// What the memory chart draws and where its cursor can stop, worked out from the
// surah's view. Pure, so the chart only draws and this can be tested.

import { BAND_FLOORS } from '@/engine/summary';
import { DAY_MS } from '@/engine/time';

import type { SurahReview } from './surahView';

export type ChartRange = 'month' | 'quarter' | 'all';
export const CHART_RANGES: readonly ChartRange[] = ['month', 'quarter', 'all'];
const RANGE_DAYS = { month: 30, quarter: 90 } as const;
/** All of history, but never so short that a week of reviews is a sliver. */
const ALL_MIN_DAYS = 14;
/** How far ahead the chart looks when there is no projection. */
const AHEAD_DAYS = 30;

export interface Frame {
  readonly from: number;
  readonly to: number;
  readonly pastDays: number;
  readonly futureDays: number;
}

export function chartFrame(
  range: ChartRange,
  now: number,
  firstAt: number,
  aheadTo: number | null,
): Frame {
  const sinceFirst = Math.ceil((now - firstAt) / DAY_MS);
  const pastDays = range === 'all' ? Math.max(ALL_MIN_DAYS, sinceFirst) : RANGE_DAYS[range];
  const futureDays =
    aheadTo === null ? AHEAD_DAYS : Math.max(1, Math.round((aheadTo - now) / DAY_MS));
  return { from: now - pastDays * DAY_MS, to: now + futureDays * DAY_MS, pastDays, futureDays };
}

/** The ranges are worth offering only when history is longer than the shortest of them. */
export function hasRanges(now: number, firstAt: number): boolean {
  return now - firstAt > RANGE_DAYS.month * DAY_MS;
}

export interface Stop {
  readonly at: number;
  readonly strength: number;
  /** The logged review this stop marks; null for today. */
  readonly review: SurahReview | null;
}

/** Where the cursor stops: each assessed review in view, oldest first, then today. */
export function chartStops(
  reviews: readonly SurahReview[],
  from: number,
  now: number,
  nowStrength: number | null,
): Stop[] {
  const stops: Stop[] = reviews
    .filter(
      (review): review is SurahReview & { after: number } =>
        review.after !== null && review.at >= from,
    )
    .sort((a, b) => a.at - b.at)
    .map((review) => ({ at: review.at, strength: review.after, review }));
  if (nowStrength !== null) stops.push({ at: now, strength: nowStrength, review: null });
  return stops;
}

/** The index of the value nearest a target (the later one on a tie); -1 for none. */
export function nearestIndex(values: readonly number[], target: number): number {
  'worklet';
  let best = -1;
  for (let i = 0; i < values.length; i += 1) {
    if (best < 0 || Math.abs(values[i]! - target) <= Math.abs(values[best]! - target)) best = i;
  }
  return best;
}

/** Time to x: with the script, so the past is at the right in Arabic. */
export function timeScale(
  frame: Frame,
  width: number,
  pad: number,
  rtl: boolean,
): (at: number) => number {
  const inner = width - 2 * pad;
  const span = frame.to - frame.from;
  return (at) => {
    const along = pad + ((at - frame.from) / span) * inner;
    return rtl ? width - along : along;
  };
}

/** The bands shaded faintly behind the curve, from the same floors the index uses. */
export const ZONES = [
  { band: 'review', from: BAND_FLOORS.review, to: BAND_FLOORS.stable },
  { band: 'stable', from: BAND_FLOORS.stable, to: BAND_FLOORS.strong },
  { band: 'strong', from: BAND_FLOORS.strong, to: 100 },
] as const;
