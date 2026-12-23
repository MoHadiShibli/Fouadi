// What an edit of an earlier sitting changes: only what the learner actually
// changed, so an edit that changes nothing writes nothing. Pure.

import type { ReviewChanges } from '@/engine/events';
import type { ActiveReview } from '@/engine/replay';
import { localTimestamp } from '@/engine/time';

import { sessionContent, type RecitationSpan } from './passages';

/** The mistakes of each surah a review counted, as the sheet holds them. */
export function mistakesOf(review: Pick<ActiveReview, 'parts'>): Record<number, number> {
  return Object.fromEntries(review.parts.map((part) => [part.surahId, part.mistakes]));
}

/** The passages of a review with their recitation counts, as the sheet holds them. */
export function passagesOf(
  review: Pick<ActiveReview, 'passages' | 'recitations'>,
): RecitationSpan[] {
  return review.passages.map((span, index) => ({
    ...span,
    recitations: review.recitations[index] ?? 1,
  }));
}

export interface EditedSitting {
  readonly passages: readonly RecitationSpan[];
  readonly mistakes: Readonly<Record<number, number>>;
  /** The time the learner picked, or null if they left it alone. */
  readonly time: number | null;
  /** Whether the picked time is only to the hour (a day and hour) rather than "now". */
  readonly toTheHour: boolean;
  readonly durationMinutes: number | null;
}

/** The changes to make to `original`, or null when the sitting is as it was. */
export function editChanges(
  original: Pick<ActiveReview, 'passages' | 'recitations' | 'parts' | 'durationMinutes' | 'mode'>,
  edited: EditedSitting,
): ReviewChanges | null {
  const reading = original.mode === 'reading';
  const before = sessionContent(passagesOf(original), reading ? {} : mistakesOf(original));
  const after = sessionContent(edited.passages, reading ? {} : edited.mistakes);
  const changes: Record<string, unknown> = {};
  // Passages and mistakes change together, so either one brings both; a reading has none.
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    changes.passages = after.passages;
    if (!reading) changes.mistakes = after.mistakes;
  }
  if (edited.time !== null) {
    changes.recitedAt = localTimestamp(new Date(edited.time));
    changes.timePrecision = edited.toTheHour ? 'hour' : null;
  }
  if (edited.durationMinutes !== original.durationMinutes) {
    changes.durationMinutes = edited.durationMinutes;
  }
  return Object.keys(changes).length > 0 ? (changes as ReviewChanges) : null;
}
