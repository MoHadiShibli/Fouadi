// What the Insights screen shows, worked out from the reviews the learner has
// logged: how steadily they review, how much, how long it takes them, when in
// the day, and where they stumble. Plain counts of what was logged; nothing is
// scored or compared with anyone. Pure, so the screen only draws it.
//
// Days are whole local days before today (0 = today). Weeks are rolling blocks
// of seven days ending today, so the newest is always "the last seven days".

import type { ActiveReview } from '@/engine/replay';
import { measure } from '@/features/reviews/portion';
import { streakOf } from '@/features/streak/streak';
import { localDaysBetween } from '@/i18n/format';
import { spanPages } from '@/quran/divisions';
import { mergeSpans, type Span } from '@/quran/ranges';
import type { PortionUnit } from '@/storage/preferences';

/** Rolling weeks drawn in the volume chart. */
export const WEEKS = 8;
/** How far back time, hours and stumbles look. */
export const RECENT_DAYS = 30;
/** The most stumbling places listed. */
export const TROUBLE_LIMIT = 5;

export interface WeekBar {
  /** 0 = the last seven days. */
  readonly weeksAgo: number;
  /** Reviewed in those seven days, in the wird's unit. */
  readonly amount: number;
}

export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';
export const DAY_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening', 'night'];

export interface TroubleSpot {
  readonly surahId: number;
  readonly mistakes: number;
  /** Reviews that touched the surah. */
  readonly reviews: number;
  /** Mistakes for every hundred words recited: what the places are ranked by. */
  readonly per100: number;
}

export interface TimeSpent {
  /** Reviews in the window whose length was given. */
  readonly sessions: number;
  readonly totalMinutes: number;
  readonly averageMinutes: number;
  /** Pages reviewed per hour over those sessions, once through each passage. */
  readonly pagesPerHour: number | null;
}

export interface Insights {
  readonly currentStreak: number;
  readonly longestStreak: number;
  /** Days with a review among the last RECENT_DAYS. */
  readonly reviewedDays: number;
  /** The last WEEKS rolling weeks, oldest first. */
  readonly weeks: readonly WeekBar[];
  /** What a week of the wird asks. */
  readonly weeklyTarget: number;
  /** Null until a review is logged with its length. */
  readonly time: TimeSpent | null;
  /** Reviews in each part of the day, over the last RECENT_DAYS. */
  readonly hours: Readonly<Record<DayPart, number>>;
  readonly hoursTotal: number;
  /** When each of those reviews was logged, to place it between the prayers (insights/prayers). */
  readonly times: readonly number[];
  readonly trouble: readonly TroubleSpot[];
}

/** Pages in some passages, a page recited twice counting once. */
function pagesOf(passages: readonly Span[]): number {
  return mergeSpans(passages).reduce((sum, span) => sum + spanPages(span), 0);
}

/** A clock a little ahead of the sitting still counts as today. */
const daysAgoOf = (review: ActiveReview, now: number) =>
  Math.max(0, localDaysBetween(review.recitedAt, now));

function partOfDay(hour: number): DayPart {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function buildInsights(
  reviews: readonly ActiveReview[],
  now: number,
  /** The wird's unit (reviews/wird.ts `wirdUnit`): what days and weeks are measured in. */
  unit: PortionUnit,
  /** What a week of the wird asks, in that unit. */
  week: number,
  /** How far back time, hours and stumbles look, in days (Activity's period); RECENT_DAYS. */
  recentDays: number = RECENT_DAYS,
): Insights {
  // Days and weeks count recitation from memory, as the wird and the streak do (reading «نظرًا» is
  // not memorization).
  const byDay = new Map<number, ActiveReview[]>();
  for (const review of reviews) {
    if (review.mode === 'reading') continue;
    const daysAgo = daysAgoOf(review, now);
    const list = byDay.get(daysAgo);
    if (list) list.push(review);
    else byDay.set(daysAgo, [review]);
  }
  // The pace and the stumbles are about recitation from memory too.
  const recited = (review: ActiveReview) => review.mode !== 'reading';
  const amountByDay = new Map<number, number>();
  for (const [daysAgo, list] of byDay) {
    amountByDay.set(
      daysAgo,
      measure(
        list.flatMap((review) => review.passages),
        unit,
      ),
    );
  }
  const amountOn = (daysAgo: number) => amountByDay.get(daysAgo) ?? 0;

  const { current, longest } = streakOf(new Set(byDay.keys()));

  const weeks = Array.from({ length: WEEKS }, (_, index): WeekBar => {
    const weeksAgo = WEEKS - 1 - index;
    let amount = 0;
    for (let day = weeksAgo * 7; day < weeksAgo * 7 + 7; day += 1) amount += amountOn(day);
    return { weeksAgo, amount };
  });

  const recent = reviews.filter((review) => daysAgoOf(review, now) < recentDays);

  const timed = recent.filter((review) => recited(review) && review.durationMinutes !== null);
  const totalMinutes = timed.reduce((sum, review) => sum + (review.durationMinutes ?? 0), 0);
  const timedPages = timed.reduce((sum, review) => sum + pagesOf(review.passages), 0);
  const time: TimeSpent | null =
    timed.length === 0
      ? null
      : {
          sessions: timed.length,
          totalMinutes,
          averageMinutes: Math.round(totalMinutes / timed.length),
          pagesPerHour: totalMinutes > 0 ? timedPages / (totalMinutes / 60) : null,
        };

  const hours: Record<DayPart, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const review of recent) hours[partOfDay(new Date(review.recitedAt).getHours())] += 1;

  const stumbles = new Map<number, { mistakes: number; words: number; reviews: number }>();
  for (const review of recent.filter(recited)) {
    for (const part of review.parts) {
      const entry = stumbles.get(part.surahId) ?? { mistakes: 0, words: 0, reviews: 0 };
      entry.mistakes += part.mistakes;
      entry.words += part.attemptedWords;
      entry.reviews += 1;
      stumbles.set(part.surahId, entry);
    }
  }
  const trouble = [...stumbles]
    .filter(([, entry]) => entry.mistakes > 0)
    .map(([surahId, entry]): TroubleSpot => ({
      surahId,
      mistakes: entry.mistakes,
      reviews: entry.reviews,
      per100: entry.words > 0 ? (100 * entry.mistakes) / entry.words : 0,
    }))
    .sort((a, b) => b.per100 - a.per100 || b.mistakes - a.mistakes || a.surahId - b.surahId)
    .slice(0, TROUBLE_LIMIT);

  return {
    currentStreak: current,
    longestStreak: longest,
    reviewedDays: Array.from({ length: RECENT_DAYS }, (_, daysAgo) => daysAgo).filter((daysAgo) =>
      byDay.has(daysAgo),
    ).length,
    weeks,
    weeklyTarget: week,
    time,
    hours,
    hoursTotal: recent.length,
    times: recent.map((review) => review.recitedAt),
    trouble,
  };
}
