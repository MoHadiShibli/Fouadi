// Read-only summaries for display: per span, per surah, and the prediction stored
// with each new assessment. Strength is a word-weighted mean over assessed,
// memorized ayat; unassessed material is "unknown", never zero.

import type { Span } from '@/quran/ranges';
import { getSurah, SURAH_COUNT, wordsOf } from '@/quran/reference';

import { strengthAt } from './model';
import type { ScheduleParams } from './params';
import type { Replay } from './replay';
import { reviewDueAt } from './scheduler';

/** Strong (green) is the top band: a pearl is earned by the understanding test, not by strength. */
export type Band = 'strong' | 'stable' | 'review' | 'weak';

/** Lowest strength in each band. Interface thresholds, not scientific constants. */
export const BAND_FLOORS = { strong: 90, stable: 75, review: 55 } as const;

export function bandOf(strength: number): Band {
  if (strength >= BAND_FLOORS.strong) return 'strong';
  if (strength >= BAND_FLOORS.stable) return 'stable';
  if (strength >= BAND_FLOORS.review) return 'review';
  return 'weak';
}

export interface Summary {
  readonly ayahs: number;
  readonly words: number;
  readonly memorizedAyahs: number;
  readonly memorizedWords: number;
  /** Memorized words that have at least one assessment. */
  readonly assessedWords: number;
  /** Word-weighted mean strength over assessed memorized ayat; null when none. */
  readonly strength: number | null;
  /** Null when nothing memorized is assessed. */
  readonly band: Band | null;
  /** Most recent recitation of any memorized ayah, or null. */
  readonly lastRecitedAt: number | null;
  /** Earliest due time among assessed memorized ayat, or null. */
  readonly nextDueAt: number | null;
}

export function summarize(
  replay: Replay,
  span: Span,
  now: number,
  schedule: ScheduleParams,
): Summary {
  let words = 0;
  let memorizedAyahs = 0;
  let memorizedWords = 0;
  let assessedWords = 0;
  let weightedStrength = 0;
  let lastRecitedAt = 0;
  let nextDueAt = Infinity;

  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    const ayahWords = wordsOf(ordinal);
    words += ayahWords;
    if (!replay.memorized[ordinal]) continue;
    memorizedAyahs += 1;
    memorizedWords += ayahWords;
    lastRecitedAt = Math.max(lastRecitedAt, replay.lastRecitedAt[ordinal]!);
    const state = replay.states[ordinal];
    if (!state) continue;
    assessedWords += ayahWords;
    weightedStrength += strengthAt(state, now) * ayahWords;
    nextDueAt = Math.min(nextDueAt, reviewDueAt(state, schedule));
  }

  const ayahs = span.to - span.from + 1;
  const strength = assessedWords > 0 ? weightedStrength / assessedWords : null;
  const band = strength === null ? null : bandOf(strength);

  return {
    ayahs,
    words,
    memorizedAyahs,
    memorizedWords,
    assessedWords,
    strength,
    band,
    lastRecitedAt: lastRecitedAt > 0 ? lastRecitedAt : null,
    nextDueAt: Number.isFinite(nextDueAt) ? nextDueAt : null,
  };
}

export interface SurahSummary extends Summary {
  readonly surahId: number;
}

export function summarizeSurahs(
  replay: Replay,
  now: number,
  schedule: ScheduleParams,
): SurahSummary[] {
  return Array.from({ length: SURAH_COUNT }, (_, index) => {
    const surah = getSurah(index + 1);
    const span = { from: surah.firstOrdinal, to: surah.lastOrdinal };
    return { surahId: surah.id, ...summarize(replay, span, now, schedule) };
  });
}

/**
 * Strength the model expects for a span right now, over every assessed ayah in
 * it (memorized or not). Saved with a new assessment so predictions can later
 * be compared with what the learner actually recited.
 */
export function predict(replay: Replay, span: Span, now: number): number | null {
  let words = 0;
  let weighted = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    const state = replay.states[ordinal];
    if (!state) continue;
    const ayahWords = wordsOf(ordinal);
    words += ayahWords;
    weighted += strengthAt(state, now) * ayahWords;
  }
  return words > 0 ? weighted / words : null;
}
