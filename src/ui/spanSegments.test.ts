import { describe, expect, it } from 'vitest';

import { AYAH_COUNT, ordinalOf, wordsOf } from '@/quran/reference';

import { keyedSegments, litSegments } from './spanSegments';

describe('a bar lit in place', () => {
  const mulk = { from: ordinalOf(67, 1), to: ordinalOf(67, 30) };
  const words = (from: number, to: number) => {
    let sum = 0;
    for (let o = from; o <= to; o += 1) sum += wordsOf(o);
    return sum;
  };

  it('lights what was done where it lies, by words, not from the start', () => {
    const lit = new Uint8Array(AYAH_COUNT);
    lit.fill(1, ordinalOf(67, 11), ordinalOf(67, 20) + 1);
    const [segment, ...rest] = litSegments([mulk], lit);
    const total = words(mulk.from, mulk.to);
    expect(rest).toEqual([]);
    expect(segment!.start).toBeCloseTo(words(mulk.from, ordinalOf(67, 10)) / total, 9);
    expect(segment!.width).toBeCloseTo(words(ordinalOf(67, 11), ordinalOf(67, 20)) / total, 9);
  });

  it('keeps separate parts apart, and lights nothing when nothing is done', () => {
    const lit = new Uint8Array(AYAH_COUNT);
    lit[ordinalOf(67, 1)] = 1;
    lit[ordinalOf(67, 30)] = 1;
    expect(litSegments([mulk], lit)).toHaveLength(2);
    expect(litSegments([mulk], new Uint8Array(AYAH_COUNT))).toEqual([]);
  });

  it('splits a lit stretch where its key changes, and joins neighbours that share one', () => {
    const keyOf = (o: number) =>
      o < ordinalOf(67, 5) ? null : o <= ordinalOf(67, 15) ? 'strong' : 'weak';
    const segments = keyedSegments([mulk], keyOf);
    expect(segments.map((segment) => segment.key)).toEqual(['strong', 'weak']);
    const total = words(mulk.from, mulk.to);
    expect(segments[0]!.start).toBeCloseTo(words(mulk.from, ordinalOf(67, 4)) / total, 9);
    expect(segments[1]!.start + segments[1]!.width).toBeCloseTo(1, 9);
  });
});
