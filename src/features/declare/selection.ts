// Choosing what you already memorize. The selection is a
// mask over every ayah; tapping a surah or ticking a juz changes the ayat it
// holds, and what the learner confirms becomes the difference from what the
// history already says is memorized: added and removed ranges. Pure.

import { juzSpan } from '@/quran/divisions';
import { spansOfMask, surahSpan, type Span } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';

export type Mask = Uint8Array;

/** A copy of the current memorization, to start choosing from. */
export function startFrom(memorized: ArrayLike<number>): Mask {
  return Uint8Array.from(memorized);
}

export type Hold = 'none' | 'part' | 'all';

/** How much of a span the selection holds. */
export function holdOf(mask: ArrayLike<number>, span: Span): Hold {
  let held = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) held += mask[ordinal] ? 1 : 0;
  return held === 0 ? 'none' : held === span.to - span.from + 1 ? 'all' : 'part';
}

function fill(mask: Mask, span: Span, value: 0 | 1): Mask {
  const next = Uint8Array.from(mask);
  next.fill(value, span.from, span.to + 1);
  return next;
}

/** A tap: a span held in full is let go; anything less becomes held in full. */
export function toggleSpan(mask: Mask, span: Span): Mask {
  return fill(mask, span, holdOf(mask, span) === 'all' ? 0 : 1);
}

/** Lets go of every ayah of one surah. */
export function clearSurah(mask: Mask, surahId: number): Mask {
  return fill(mask, surahSpan(surahId), 0);
}

/** Sets exactly the ayat of one surah from `from` to `to` (ordinals), clearing the rest of it. */
export function setSurahRange(mask: Mask, surahId: number, range: Span): Mask {
  const surah = surahSpan(surahId);
  const next = fill(mask, surah, 0);
  next.fill(1, Math.max(range.from, surah.from), Math.min(range.to, surah.to) + 1);
  return next;
}

/** The first and last held ayat of a surah, or null when it holds none. */
export function heldHull(mask: ArrayLike<number>, surahId: number): Span | null {
  const surah = surahSpan(surahId);
  let from = -1;
  let to = -1;
  for (let ordinal = surah.from; ordinal <= surah.to; ordinal += 1) {
    if (!mask[ordinal]) continue;
    if (from < 0) from = ordinal;
    to = ordinal;
  }
  return from < 0 ? null : { from, to };
}

/** How many juz are held in full. */
export function juzHeld(mask: ArrayLike<number>): number {
  let count = 0;
  for (let juz = 1; juz <= 30; juz += 1) if (holdOf(mask, juzSpan(juz)) === 'all') count += 1;
  return count;
}

export interface CoverageChanges {
  readonly added: readonly Span[];
  readonly removed: readonly Span[];
}

/** What to declare, and what to withdraw, to turn `current` into `selected`. */
export function coverageChanges(
  current: ArrayLike<number>,
  selected: ArrayLike<number>,
): CoverageChanges {
  const added = new Uint8Array(AYAH_COUNT);
  const removed = new Uint8Array(AYAH_COUNT);
  for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
    if (selected[ordinal] && !current[ordinal]) added[ordinal] = 1;
    else if (!selected[ordinal] && current[ordinal]) removed[ordinal] = 1;
  }
  return { added: spansOfMask(added), removed: spansOfMask(removed) };
}
