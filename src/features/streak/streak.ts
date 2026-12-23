// Streaks: the days the learner recited from memory, counted back from today; reading «نظرًا» keeps
// no streak.
// Shared by the home strip and Insights so both say the same number. Pure.
//
// A streak stays alive through today while yesterday was reviewed, since today
// is not over; a missed whole day ends it. The longest run is kept wherever it was.

import { localDaysBetween } from '@/i18n/format';

/**
 * Days before today (0 = today) with a recitation from memory; a clock a little ahead counts as
 * today.
 */
export function activeDays(
  reviews: readonly { readonly recitedAt: number; readonly mode?: string }[],
  now: number,
): Set<number> {
  return new Set(
    reviews
      .filter((review) => review.mode !== 'reading')
      .map((review) => Math.max(0, localDaysBetween(review.recitedAt, now))),
  );
}

export function streakOf(days: ReadonlySet<number>): { current: number; longest: number } {
  let current = 0;
  const start = days.has(0) ? 0 : days.has(1) ? 1 : -1;
  if (start >= 0) while (days.has(start + current)) current += 1;

  let longest = 0;
  let run = 0;
  let previous = -2;
  for (const day of [...days].sort((a, b) => a - b)) {
    run = day === previous + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return { current, longest };
}

/** Whether each of the last `count` days had a review, oldest first and today last. */
export function lastDays(days: ReadonlySet<number>, count = 7): boolean[] {
  return Array.from({ length: count }, (_, index) => days.has(count - 1 - index));
}
