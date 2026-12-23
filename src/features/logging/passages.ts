// Editing the passages of a log: pure rules, so they can be tested without the
// interface. A passage is a span of ayah ordinals (inclusive) and may cross
// surahs; one log may hold several.

import type { ReviewContent, SessionReviewContent } from '@/engine/events';
import { juzOfOrdinal, juzSpan, pageOfOrdinal, pageSpan } from '@/quran/divisions';
import { rangeOf, surahParts, surahSpan, type Span, type SurahPart } from '@/quran/ranges';
import { SURAH_COUNT, ayahOfOrdinal, getSurah, isOrdinal, surahOfOrdinal } from '@/quran/reference';

export type End = 'from' | 'to';

/*
 * The start leads and the end follows. Moving the start past the end carries
 * the end along. Moving the end before the start is never blocked: what it
 * lands on becomes the start, and the old end stays.
 */

/**
 * Moves one end to an ayah. A start past the end shrinks the passage to that
 * ayah; an end before the start becomes the start.
 */
export function withAyah(passage: Span, end: End, ordinal: number): Span {
  if (end === 'from') return { from: ordinal, to: Math.max(ordinal, passage.to) };
  if (ordinal < passage.from) return { from: ordinal, to: passage.to };
  return { from: passage.from, to: ordinal };
}

/** The ayah an end points at, as surah and ayah number. */
export function pointOf(passage: Span, end: End): { surahId: number; ayah: number } {
  const ordinal = end === 'from' ? passage.from : passage.to;
  return { surahId: surahOfOrdinal(ordinal), ayah: ayahOfOrdinal(ordinal) };
}

export type Unit = 'surah' | 'page' | 'juz';

/**
 * The ayat of surah, page or juz number `n`. Pages follow the reference's
 * 604-page Madinah numbering until other mushaf layouts exist.
 */
export function unitSpan(unit: Unit, n: number): Span {
  if (unit === 'surah') return surahSpan(n);
  if (unit === 'page') return pageSpan(n);
  return juzSpan(n);
}

/** The number of the surah, page or juz containing an ayah. */
export function unitNumberAt(ordinal: number, unit: Unit): number {
  if (unit === 'surah') return surahOfOrdinal(ordinal);
  if (unit === 'page') return pageOfOrdinal(ordinal);
  return juzOfOrdinal(ordinal);
}

/** The whole surah, page or juz containing an ayah. */
export function unitAt(ordinal: number, unit: Unit): Span {
  return unitSpan(unit, unitNumberAt(ordinal, unit));
}

/** The surah, page or juz that one end lies in, with its ayat. */
export function unitOfEnd(passage: Span, end: End, unit: Unit): { number: number; span: Span } {
  const number = unitNumberAt(end === 'from' ? passage.from : passage.to, unit);
  return { number, span: unitSpan(unit, number) };
}

/**
 * Moves one end to a surah, page or juz: the start lands on its first ayah,
 * the end on its last. A start past the end takes that whole unit; an end
 * before the start becomes the start, on that unit's first ayah.
 */
export function withUnit(passage: Span, end: End, unit: Unit, n: number): Span {
  const target = unitSpan(unit, n);
  if (end === 'from') {
    return { from: target.from, to: target.from > passage.to ? target.to : passage.to };
  }
  if (target.to >= passage.from) return { from: passage.from, to: target.to };
  return { from: target.from, to: passage.to };
}

/** The whole surahs, pages or juz a passage touches: both ends widened. */
export function wholeUnits(passage: Span, unit: Unit): Span {
  return { from: unitAt(passage.from, unit).from, to: unitAt(passage.to, unit).to };
}

/**
 * Snaps only the end being edited:
 * the start goes back to the first ayah of its surah, page or juz, the end
 * forward to the last ayah of its own. The other end never moves, and the
 * ends cannot cross, since the start only moves back and the end only forward.
 */
export function snapEnd(passage: Span, end: End, unit: Unit): Span {
  if (end === 'from') return { from: unitAt(passage.from, unit).from, to: passage.to };
  return { from: passage.from, to: unitAt(passage.to, unit).to };
}

/** Passages as a route parameter, e.g. "4530-4549,1-6": inclusive ayah ordinals. */
export function encodePassages(passages: readonly Span[]): string {
  return passages.map((passage) => `${passage.from}-${passage.to}`).join(',');
}

/** The most passages a log sheet is opened with; the sheet itself allows more. */
const MAX_PREFILLED = 12;

/**
 * Reads `encodePassages` back, for opening the log sheet with passages ready
 * (a suggested review). Anything malformed is rejected whole, never half-read.
 */
export function decodePassages(text: string | undefined): Span[] | null {
  if (!text) return null;
  const parts = text.split(',');
  if (parts.length > MAX_PREFILLED) return null;
  const passages: Span[] = [];
  for (const part of parts) {
    const match = /^(\d+)-(\d+)$/.exec(part);
    if (!match) return null;
    const [from, to] = [Number(match[1]), Number(match[2])];
    if (!isOrdinal(from) || !isOrdinal(to) || to < from) return null;
    passages.push({ from, to });
  }
  return passages;
}

/** A new passage after the last one: the next whole surah (or the last surah again). */
export function nextPassage(passages: readonly Span[]): Span {
  const last = passages[passages.length - 1];
  const surahId = last ? Math.min(SURAH_COUNT, surahOfOrdinal(last.to) + 1) : 1;
  return surahSpan(surahId);
}

/** True when a surah part covers the whole surah. */
export function isWholeSurah(part: SurahPart): boolean {
  const surah = getSurah(part.surahId);
  const [only] = part.spans;
  return (
    part.spans.length === 1 && only!.from === surah.firstOrdinal && only!.to === surah.lastOrdinal
  );
}

/** Ayah numbers of each covered stretch of a surah part, as [first, last] pairs. */
export function ayahRanges(part: SurahPart): [number, number][] {
  return part.spans.map((span) => [ayahOfOrdinal(span.from), ayahOfOrdinal(span.to)]);
}

/** The log's content for the event: passages as entered, a count for every touched surah. */
export function reviewContent(
  passages: readonly Span[],
  mistakes: Readonly<Record<number, number>>,
): ReviewContent {
  return {
    passages: passages.map(rangeOf),
    mistakes: surahParts(passages).map(({ surahId }) => ({
      surah: surahId,
      count: mistakes[surahId] ?? 0,
    })),
  };
}

/** A passage's total complete recitations, including the first. */
export interface RecitationSpan extends Span {
  readonly recitations: number;
}

/** Session totals: keep each passage's own recitations and per-surah mistakes. */
export function sessionContent(
  passages: readonly RecitationSpan[],
  mistakes: Readonly<Record<number, number>>,
): SessionReviewContent {
  return {
    passages: passages.map((passage) => ({
      ...rangeOf(passage),
      recitations: passage.recitations,
    })),
    mistakes: surahParts(passages).map(({ surahId }) => ({
      surah: surahId,
      count: mistakes[surahId] ?? 0,
    })),
  };
}

/** What a log holds, which its save button names. */
export type LogKind = 'reading' | 'memorize' | 'review' | 'wird';

/**
 * Reading «نظرًا»; or, from memory, new memorization (no ayah held yet), review (every ayah
 * held), or both: the wird.
 */
export function logKind(
  passages: readonly Span[],
  memorized: Uint8Array,
  reading: boolean,
): LogKind {
  if (reading) return 'reading';
  let held = false;
  let fresh = false;
  for (const passage of passages) {
    const ayat = memorized.subarray(passage.from, passage.to + 1);
    if (ayat.includes(1)) held = true;
    if (ayat.includes(0)) fresh = true;
  }
  return fresh && held ? 'wird' : fresh ? 'memorize' : 'review';
}
