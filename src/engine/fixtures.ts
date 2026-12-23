// Event builders for engine and storage tests.

import { spanOf, surahParts, type AyahRange } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import {
  INPUT_VERSION,
  READING_INPUT_VERSION,
  SESSION_INPUT_VERSION,
  type CoverageChanged,
  type FutureEvent,
  type ReviewChanges,
  type ReviewContent,
  type ReviewDeleted,
  type ReviewEdited,
  type LegacyReviewLogged,
  type ReviewMode,
  type ReadingReviewLogged,
  type SessionReviewLogged,
} from './events';
import { DAY_MS, formatTimestamp } from './time';

/** 1 Jan 2026, 08:00 UTC. */
export const T0 = Date.parse('2026-01-01T08:00:00.000Z');

export const at = (days: number) => formatTimestamp(T0 + days * DAY_MS, 180);

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${String((counter += 1)).padStart(5, '0')}`;

/**
 * Passages with their per-surah mistakes. A single number is allowed when the
 * passages touch one surah; otherwise give a count per surah (missing ones are 0).
 */
export function content(
  passages: AyahRange | readonly AyahRange[],
  mistakes: number | Readonly<Record<number, number>> = 0,
): ReviewContent {
  const list = Array.isArray(passages) ? passages : [passages as AyahRange];
  const surahs = surahParts(list.map(spanOf)).map((part) => part.surahId);
  if (typeof mistakes === 'number' && mistakes > 0 && surahs.length > 1) {
    throw new Error('Give mistakes per surah when passages touch several surahs');
  }
  return {
    passages: list,
    mistakes: surahs.map((surah) => ({
      surah,
      count: typeof mistakes === 'number' ? mistakes : (mistakes[surah] ?? 0),
    })),
  };
}

export function review(options: {
  day: number;
  /** One passage, or several. */
  range: AyahRange | readonly AyahRange[];
  mistakes?: number | Readonly<Record<number, number>>;
  mode?: ReviewMode;
  id?: string;
  recordedDay?: number;
}): LegacyReviewLogged {
  return {
    type: 'review.logged',
    id: options.id ?? nextId('review'),
    v: 1,
    recordedAt: at(options.recordedDay ?? options.day),
    recitedAt: at(options.day),
    ...content(options.range, options.mistakes),
    mode: options.mode ?? 'assessment',
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: INPUT_VERSION,
    prediction: null,
  };
}

/** A session recited from memory (the current input), each passage once unless given. */
export function recital(options: {
  day: number;
  range: AyahRange | readonly AyahRange[];
  mistakes?: number | Readonly<Record<number, number>>;
  times?: number;
  id?: string;
  recitedAt?: string;
}): SessionReviewLogged {
  const list = Array.isArray(options.range) ? options.range : [options.range as AyahRange];
  const { mistakes } = content(list, options.mistakes);
  return {
    type: 'review.logged',
    id: options.id ?? nextId('recital'),
    v: 1,
    recordedAt: options.recitedAt ?? at(options.day),
    recitedAt: options.recitedAt ?? at(options.day),
    passages: list.map((range) => ({ ...range, recitations: options.times ?? 1 })),
    mistakes,
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: SESSION_INPUT_VERSION,
    prediction: {
      modelVersion: 'fixture',
      bySurah: mistakes.map(({ surah }) => ({ surah, strength: null })),
    },
  };
}

/** A review by reading from the mushaf: passages read, no mistakes, no prediction. */
export function reading(options: {
  day: number;
  range: AyahRange | readonly AyahRange[];
  reads?: number;
  id?: string;
  recordedDay?: number;
}): ReadingReviewLogged {
  const list = Array.isArray(options.range) ? options.range : [options.range as AyahRange];
  return {
    type: 'review.logged',
    id: options.id ?? nextId('reading'),
    v: 1,
    recordedAt: at(options.recordedDay ?? options.day),
    recitedAt: at(options.day),
    passages: list.map((range) => ({ ...range, recitations: options.reads ?? 1 })),
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: READING_INPUT_VERSION,
    prediction: null,
  };
}

export function edit(targetId: string, day: number, changes: ReviewChanges): ReviewEdited {
  return {
    type: 'review.edited',
    id: nextId('edit'),
    v: 1,
    recordedAt: at(day),
    targetId,
    changes,
  };
}

export function remove(targetId: string, day: number): ReviewDeleted {
  return { type: 'review.deleted', id: nextId('delete'), v: 1, recordedAt: at(day), targetId };
}

/** An event as a newer build would write it: a kind this one does not replay. */
export function later(day: number, fields: Record<string, unknown> = {}): FutureEvent {
  return { type: 'later.kind', id: nextId('later'), v: 1, recordedAt: at(day), ...fields };
}

export function coverage(
  kind: 'added' | 'removed',
  day: number,
  ...ranges: AyahRange[]
): CoverageChanged {
  return {
    type: kind === 'added' ? 'coverage.added' : 'coverage.removed',
    id: nextId('coverage'),
    v: 1,
    recordedAt: at(day),
    ranges,
    referenceBundleId: REFERENCE_BUNDLE_ID,
  };
}
