// Activity's numbers for a period: the days it covers, and what was recited, split into new
// memorization and review (reading «نظرًا» has its own panel). Each panel keeps its own period
// (PeriodChip); the wird by week and year is wirdCalendar.ts. Pure.

import type { AppEvent } from '@/engine/events';
import { coverageActions, type ActiveReview } from '@/engine/replay';
import { localDaysBetween } from '@/i18n/format';
import { spanPages } from '@/quran/divisions';
import { AYAH_COUNT } from '@/quran/reference';

import { inPeriod, type Period } from './totals';

const DAYS: Readonly<Record<Exclude<Period, 'all'>, number>> = { week: 7, month: 30, year: 365 };

/** The days a period covers, today included: everything goes back to the first log. */
export function periodDays(period: Period, reviews: readonly ActiveReview[], now: number): number {
  if (period !== 'all') return DAYS[period];
  const first = reviews.reduce((min, review) => Math.min(min, review.recitedAt), now);
  return Math.max(1, localDaysBetween(first, now) + 1);
}

/** An amount three ways: ayat (with repetitions), pages by their words, and minutes. */
export interface Measures {
  readonly ayat: number;
  readonly pages: number;
  readonly minutes: number;
}

/** What was recited from memory in a period, with repetitions, by what it was. */
export interface Split {
  /** Not yet held when logged: new memorization. */
  readonly fresh: Measures;
  /** Already held: review. */
  readonly review: Measures;
}

export function splitOf(
  events: readonly AppEvent[],
  reviews: readonly ActiveReview[],
  period: Period,
  now: number,
): Split {
  const actions = coverageActions(events, reviews);
  const held = new Uint8Array(AYAH_COUNT);
  let next = 0;
  const fresh = { ayat: 0, pages: 0, minutes: 0 };
  const review = { ayat: 0, pages: 0, minutes: 0 };
  // In recording order, so what was held is known as each was logged.
  for (const sitting of [...reviews].sort((a, b) => a.recordedAt - b.recordedAt)) {
    for (; next < actions.length && actions[next]!.time < sitting.recordedAt; next += 1) {
      const action = actions[next]!;
      held.fill(action.add ? 1 : 0, action.span.from, action.span.to + 1);
    }
    if (sitting.mode === 'reading' || !inPeriod(sitting.recitedAt, period, now)) continue;
    let freshPages = 0;
    let reviewPages = 0;
    sitting.passages.forEach((passage, index) => {
      const times = sitting.recitations[index] ?? 1;
      for (let ordinal = passage.from; ordinal <= passage.to; ordinal += 1) {
        const pages = spanPages({ from: ordinal, to: ordinal }) * times;
        if (held[ordinal] === 1) {
          review.ayat += times;
          reviewPages += pages;
        } else {
          fresh.ayat += times;
          freshPages += pages;
        }
      }
    });
    fresh.pages += freshPages;
    review.pages += reviewPages;
    // A sitting's minutes go to each part by its share of the pages.
    const minutes = sitting.durationMinutes ?? 0;
    const pages = freshPages + reviewPages;
    if (minutes > 0 && pages > 0) {
      fresh.minutes += (minutes * freshPages) / pages;
      review.minutes += (minutes * reviewPages) / pages;
    }
  }
  return { fresh, review };
}
