// Progress's numbers. Pure.
//
// - For a period (the last week, month, year, or all): ayat recited from memory and
//   read from the mushaf, each with repetitions and once each; pages likewise; the
//   good-deeds estimate (each letter ×10, for every time it was recited or read, the
//   Mushaf's own sittings included; Sunan al-Tirmidhi 2910); the time recited.
// - Reading logged «نظرًا», and reading in the app: the sittings the Mushaf noticed, kept on the
//   device. A sitting the reader also logged as a reading is counted there instead, once. Neither
//   touches memorization.
// - Completions: the ayat recited or read, the Mushaf's sittings included, in time order,
//   until every ayah has been covered; then one completion is counted and the tally starts
//   again.
// - A day map of the last 53 weeks.

import type { ActiveReview } from '@/engine/replay';
import { stillOffered, type Finished } from '@/features/mushaf/readingTracker';
import { localDaysBetween } from '@/i18n/format';
import { spanPages } from '@/quran/divisions';
import { lettersBetween } from '@/quran/letters';
import { mergeSpans, spansOfMask, surahSpan, type Span } from '@/quran/ranges';
import { AYAH_COUNT, SURAH_COUNT } from '@/quran/reference';

export type Period = 'week' | 'month' | 'year' | 'all';
export const PERIODS: readonly Period[] = ['week', 'month', 'year', 'all'];
const PERIOD_DAYS: Readonly<Record<Exclude<Period, 'all'>, number>> = {
  week: 7,
  month: 30,
  year: 365,
};

/** Days in the day map: 53 weeks. */
export const MAP_DAYS = 53 * 7;
/** Each letter is a good deed, and a good deed ten (Sunan al-Tirmidhi 2910). */
export const PER_LETTER = 10;

export interface Amounts {
  /** With repetitions: a passage recited three times counts three times. */
  readonly ayat: number;
  /** Each ayah once. */
  readonly uniqueAyat: number;
  readonly pages: number;
}

/** Reading sittings in a period: how many, their minutes, ayat (with repetitions), pages and days. */
export interface Reading {
  readonly sittings: number;
  readonly minutes: number;
  readonly ayat: number;
  readonly pages: number;
  readonly days: number;
}

export interface Totals {
  readonly recited: Amounts;
  readonly read: Amounts;
  /** An estimate: recitation, logged reading and the Mushaf's own sittings. */
  readonly deeds: number;
  /** Minutes recited from memory, from sittings logged with a length. */
  readonly minutes: number;
  /** Reading logged «نظرًا». */
  readonly logged: Reading;
  /** Reading the Mushaf noticed and the reader did not log. */
  readonly app: Reading;
}

/** Whether a time falls within the period ending now. */
export function inPeriod(time: number, period: Period, now: number): boolean {
  if (period === 'all') return true;
  const daysAgo = localDaysBetween(time, now);
  return daysAgo < PERIOD_DAYS[period] && daysAgo >= -1;
}

const pagesOf = (spans: readonly Span[]) =>
  mergeSpans(spans).reduce((sum, span) => sum + spanPages(span), 0);

function amountsOf(reviews: readonly ActiveReview[]): Amounts {
  let ayat = 0;
  let pages = 0;
  const all: Span[] = [];
  for (const review of reviews) {
    review.passages.forEach((passage, index) => {
      const times = review.recitations[index] ?? 1;
      ayat += (passage.to - passage.from + 1) * times;
      pages += spanPages(passage) * times;
      all.push(passage);
    });
  }
  const unique = mergeSpans(all).reduce((sum, span) => sum + span.to - span.from + 1, 0);
  return { ayat, uniqueAyat: unique, pages };
}

export function totalsOf(
  reviews: readonly ActiveReview[],
  sittings: readonly Finished[],
  period: Period,
  now: number,
): Totals {
  const within = reviews.filter((review) => inPeriod(review.recitedAt, period, now));
  const recited = within.filter((review) => review.mode !== 'reading');
  const read = within.filter((review) => review.mode === 'reading');
  const unlogged = sittings.filter(
    (sitting) => inPeriod(sitting.startedAt, period, now) && stillOffered(sitting, reviews),
  );
  let deeds = 0;
  for (const review of within) {
    review.passages.forEach((passage, index) => {
      deeds += lettersBetween(passage) * (review.recitations[index] ?? 1) * PER_LETTER;
    });
  }
  for (const sitting of unlogged) {
    for (const span of sitting.spans) deeds += lettersBetween(span) * PER_LETTER;
  }
  const minutesOf = (list: readonly ActiveReview[]) =>
    list.reduce((sum, review) => sum + (review.durationMinutes ?? 0), 0);
  const dayOf = (time: number) => localDaysBetween(time, now);

  const logged: Reading = {
    sittings: read.length,
    minutes: minutesOf(read),
    ayat: amountsOf(read).ayat,
    pages: amountsOf(read).pages,
    days: new Set(read.map((review) => dayOf(review.recitedAt))).size,
  };
  const app: Reading = {
    sittings: unlogged.length,
    minutes: unlogged.reduce((sum, sitting) => sum + sitting.minutes, 0),
    ayat: unlogged.reduce(
      (sum, sitting) => sum + sitting.spans.reduce((all, span) => all + span.to - span.from + 1, 0),
      0,
    ),
    pages: unlogged.reduce((sum, sitting) => sum + pagesOf(sitting.spans), 0),
    days: new Set(unlogged.map((sitting) => dayOf(sitting.startedAt))).size,
  };

  return {
    recited: amountsOf(recited),
    read: amountsOf(read),
    deeds,
    minutes: minutesOf(recited),
    logged,
    app,
  };
}

export interface Completions {
  readonly count: number;
  /** The share of the Qur'an covered towards the next, 0–1. */
  readonly progress: number;
  /** 1 for each ayah covered towards the next completion, by ordinal. */
  readonly seen: Uint8Array;
}

/**
 * Completions of the whole Qur'an, in time order: everything recited or read, and the sittings the
 * Mushaf noticed that were not logged.
 */
export function completionsOf(
  reviews: readonly ActiveReview[],
  sittings: readonly Finished[] = [],
): Completions {
  let count = 0;
  let seen = new Uint8Array(AYAH_COUNT);
  let covered = 0;
  const steps = [
    ...reviews.map((review) => ({ at: review.recitedAt, spans: review.passages })),
    ...sittings
      .filter((sitting) => stillOffered(sitting, reviews))
      .map((sitting) => ({ at: sitting.startedAt, spans: sitting.spans })),
  ].sort((a, b) => a.at - b.at);
  for (const step of steps) {
    for (const span of step.spans) {
      for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
        if (seen[ordinal] === 1) continue;
        seen[ordinal] = 1;
        covered += 1;
        if (covered === AYAH_COUNT) {
          count += 1;
          seen = new Uint8Array(AYAH_COUNT);
          covered = 0;
        }
      }
    }
  }
  return { count, progress: covered / AYAH_COUNT, seen };
}

/** What the khatma's current round has covered: whole surahs, and pages by their words. */
export function roundOf(seen: Uint8Array): { surahs: number; pages: number } {
  let surahs = 0;
  for (let id = 1; id <= SURAH_COUNT; id += 1) {
    const span = surahSpan(id);
    let whole = true;
    for (let ordinal = span.from; ordinal <= span.to && whole; ordinal += 1)
      whole = seen[ordinal] === 1;
    if (whole) surahs += 1;
  }
  // Down, so a page not yet finished is not counted as read.
  const pages = Math.floor(spansOfMask(seen).reduce((sum, span) => sum + spanPages(span), 0));
  return { surahs, pages };
}

export interface MapDay {
  readonly daysAgo: number;
  /** Ayat recited or read that day, with repetitions. */
  readonly ayat: number;
}

/** The last MAP_DAYS days, oldest first. */
export function dayMapOf(reviews: readonly ActiveReview[], now: number): MapDay[] {
  const byDay = new Map<number, number>();
  for (const review of reviews) {
    const daysAgo = Math.max(0, localDaysBetween(review.recitedAt, now));
    if (daysAgo >= MAP_DAYS) continue;
    const ayat = review.passages.reduce(
      (sum, passage, index) =>
        sum + (passage.to - passage.from + 1) * (review.recitations[index] ?? 1),
      0,
    );
    byDay.set(daysAgo, (byDay.get(daysAgo) ?? 0) + ayat);
  }
  return Array.from({ length: MAP_DAYS }, (_, index) => {
    const daysAgo = MAP_DAYS - 1 - index;
    return { daysAgo, ayat: byDay.get(daysAgo) ?? 0 };
  });
}
