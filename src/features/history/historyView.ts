// What the History screen shows: every logged sitting, newest first, in days, and the sittings the
// Mushaf noticed and the reader did not log, read-only. Pure, so the screen only draws it.

import type { ActiveReview } from '@/engine/replay';
import { stillOffered, type Finished } from '@/features/mushaf/readingTracker';
import { localDaysBetween } from '@/i18n/format';
import type { Span } from '@/quran/ranges';

export interface HistoryItem {
  readonly id: string;
  readonly at: number;
  /** True when only the day and hour were given, so no clock time is shown. */
  readonly toTheHour: boolean;
  readonly passages: readonly Span[];
  /** Times each passage was recited, in the same order. */
  readonly recitations: readonly number[];
  /** Mistakes across every surah the sitting touched. */
  readonly mistakes: number;
  readonly durationMinutes: number | null;
  /** Old first-attempt logs can be read but not corrected here. */
  readonly editable: boolean;
  /** Read from the mushaf rather than recited from memory. */
  readonly reading: boolean;
  /** Noticed by the Mushaf, never logged: read-only. */
  readonly detected: boolean;
}

export interface HistoryDay {
  /** Whole local days before today (0 = today). */
  readonly daysAgo: number;
  readonly items: readonly HistoryItem[];
}

export function historyDays(
  reviews: readonly ActiveReview[],
  now: number,
  sittings: readonly Finished[] = [],
): HistoryDay[] {
  const detected = sittings
    .filter((sitting) => stillOffered(sitting, reviews))
    .map((sitting): HistoryItem => ({
      id: `mushaf-${sitting.startedAt}`,
      at: sitting.startedAt,
      toTheHour: false,
      passages: sitting.spans,
      recitations: sitting.spans.map(() => 1),
      mistakes: 0,
      durationMinutes: sitting.minutes,
      editable: false,
      reading: true,
      detected: true,
    }));
  const items = [...reviews]
    .sort((a, b) => b.recitedAt - a.recitedAt || b.recordedAt - a.recordedAt)
    .map((review): HistoryItem => ({
      id: review.id,
      at: review.recitedAt,
      toTheHour: review.timePrecision === 'hour',
      passages: review.passages,
      recitations: review.recitations,
      mistakes: review.parts.reduce((sum, part) => sum + part.mistakes, 0),
      durationMinutes: review.durationMinutes,
      editable: review.mode === 'session' || review.mode === 'reading',
      reading: review.mode === 'reading',
      detected: false,
    }))
    .concat(detected)
    .sort((a, b) => b.at - a.at);

  const days: { daysAgo: number; items: HistoryItem[] }[] = [];
  for (const item of items) {
    // A clock a little ahead of the sitting still counts as today.
    const daysAgo = Math.max(0, localDaysBetween(item.at, now));
    const last = days[days.length - 1];
    if (last?.daysAgo === daysAgo) last.items.push(item);
    else days.push({ daysAgo, items: [item] });
  }
  return days;
}
