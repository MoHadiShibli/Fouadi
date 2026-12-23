import {
  AYAH_COUNT,
  getSurah,
  keyOf,
  parseKey,
  surahOfOrdinal,
  wordsBetween,
  type AyahKey,
} from './reference';

/** A stored range: canonical keys in mushaf order, both inclusive. May cross surahs. */
export interface AyahRange {
  readonly start: AyahKey;
  readonly end: AyahKey;
}

/** The same range as inclusive ordinals, for computation. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

export function spanOf(range: AyahRange): Span {
  const from = parseKey(range.start);
  const to = parseKey(range.end);
  if (to < from) throw new RangeError(`Range ends before it starts: ${range.start}–${range.end}`);
  return { from, to };
}

export function rangeOf(span: Span): AyahRange {
  if (span.to < span.from) throw new RangeError('Span must start before or at its end');
  return { start: keyOf(span.from), end: keyOf(span.to) };
}

export function spanLength(span: Span): number {
  return span.to - span.from + 1;
}

export function spanWords(span: Span): number {
  return wordsBetween(span.from, span.to);
}

export function surahSpan(surahId: number): Span {
  const surah = getSurah(surahId);
  return { from: surah.firstOrdinal, to: surah.lastOrdinal };
}

/** Splits a span at surah boundaries, preserving order. */
export function splitBySurah(span: Span): Span[] {
  const parts: Span[] = [];
  let from = span.from;
  while (from <= span.to) {
    const end = Math.min(span.to, getSurah(surahOfOrdinal(from)).lastOrdinal);
    parts.push({ from, to: end });
    from = end + 1;
  }
  return parts;
}

/** Sorts spans and merges those that overlap or touch, so each ayah appears once. */
export function mergeSpans(spans: readonly Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.from - b.from || a.to - b.to);
  const merged: Span[] = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (last && span.from <= last.to + 1) {
      merged[merged.length - 1] = { from: last.from, to: Math.max(last.to, span.to) };
    } else {
      merged.push({ from: span.from, to: span.to });
    }
  }
  return merged;
}

/** The ayat of one surah covered by a set of spans. */
export interface SurahPart {
  readonly surahId: number;
  /** Merged and in mushaf order; more than one when the coverage has gaps. */
  readonly spans: readonly Span[];
}

/**
 * The ayat covered by `spans`, grouped by surah in mushaf order. Overlapping
 * spans count once; a span crossing surahs contributes to each surah it touches.
 */
export function surahParts(spans: readonly Span[]): SurahPart[] {
  const parts: { surahId: number; spans: Span[] }[] = [];
  for (const span of mergeSpans(spans).flatMap(splitBySurah)) {
    const surahId = surahOfOrdinal(span.from);
    const last = parts[parts.length - 1];
    if (last?.surahId === surahId) last.spans.push(span);
    else parts.push({ surahId, spans: [span] });
  }
  return parts;
}

/**
 * Contiguous runs of selected ordinals (mask[i] !== 0), in mushaf order.
 * Runs never cross a surah boundary, so each run maps to one surah.
 */
export function spansOfMask(mask: ArrayLike<number>): Span[] {
  if (mask.length !== AYAH_COUNT) throw new RangeError('Mask must cover every ayah');
  const spans: Span[] = [];
  let start = -1;
  for (let i = 0; i <= AYAH_COUNT; i += 1) {
    const selected = i < AYAH_COUNT && mask[i] !== 0;
    const continues = selected && start >= 0 && surahOfOrdinal(i) === surahOfOrdinal(start);
    if (start >= 0 && !continues) {
      spans.push({ from: start, to: i - 1 });
      start = -1;
    }
    if (selected && start < 0) start = i;
  }
  return spans;
}
