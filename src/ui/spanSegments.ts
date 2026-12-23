// Where a stretch's done ayat lie along its bar, by words (ui/SpanBar). Pure.

import type { Span } from '@/quran/ranges';
import { wordsOf } from '@/quran/reference';

export interface Segment {
  /** Where it starts and how long it is, as shares of the bar. */
  readonly start: number;
  readonly width: number;
}

/** The lit runs of `spans`, by words, in the order the spans are given. */
export function litSegments(spans: readonly Span[], lit: ArrayLike<number>): Segment[] {
  return keyedSegments(spans, (o) => (lit[o] === 1 ? 'lit' : null)).map(({ start, width }) => ({
    start,
    width,
  }));
}

/**
 * The runs of `spans` that share a key (e.g. a colour), by words; null leaves an ayah dark.
 * Neighbouring ayat with the same key make one run.
 */
export function keyedSegments<K extends string>(
  spans: readonly Span[],
  keyOf: (ordinal: number) => K | null,
): (Segment & { readonly key: K })[] {
  let total = 0;
  for (const span of spans) for (let o = span.from; o <= span.to; o += 1) total += wordsOf(o);
  if (total === 0) return [];
  const segments: (Segment & { readonly key: K })[] = [];
  let at = 0;
  let runStart = 0;
  let runKey: K | null = null;
  const close = () => {
    if (runKey !== null)
      segments.push({ start: runStart / total, width: (at - runStart) / total, key: runKey });
    runKey = null;
  };
  for (const span of spans) {
    for (let o = span.from; o <= span.to; o += 1) {
      const key = keyOf(o);
      if (key !== runKey) {
        close();
        runKey = key;
        runStart = at;
      }
      at += wordsOf(o);
    }
  }
  close();
  return segments;
}
