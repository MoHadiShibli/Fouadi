import { describe, expect, it } from 'vitest';

import { juzSpan } from '@/quran/divisions';
import { spanOf, surahSpan } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';

import {
  coverageChanges,
  heldHull,
  holdOf,
  juzHeld,
  setSurahRange,
  startFrom,
  toggleSpan,
} from './selection';

const empty = () => new Uint8Array(AYAH_COUNT);
const span = (start: string, end: string) => spanOf({ start: start as never, end: end as never });

describe('choosing what you memorize', () => {
  it('holds a span in full after a tap, and lets it go with the next', () => {
    const mulk = surahSpan(67);
    const held = toggleSpan(empty(), mulk);
    expect(holdOf(held, mulk)).toBe('all');
    expect(holdOf(toggleSpan(held, mulk), mulk)).toBe('none');
  });

  it('completes a span held in part, rather than letting it go', () => {
    const baqarah = surahSpan(2);
    const part = setSurahRange(empty(), 2, span('2:1', '2:20'));
    expect(holdOf(part, baqarah)).toBe('part');
    expect(holdOf(toggleSpan(part, baqarah), baqarah)).toBe('all');
  });

  it('never changes the mask it was given', () => {
    const before = empty();
    toggleSpan(before, surahSpan(1));
    setSurahRange(before, 1, span('1:1', '1:3'));
    expect(before.some(Boolean)).toBe(false);
  });

  it('sets exactly a range of one surah, clearing the rest of it and leaving others alone', () => {
    const start = toggleSpan(toggleSpan(empty(), surahSpan(2)), surahSpan(3));
    const next = setSurahRange(start, 2, span('2:1', '2:20'));
    expect(heldHull(next, 2)).toEqual(span('2:1', '2:20'));
    expect(holdOf(next, surahSpan(3))).toBe('all');
    // A range reaching past the surah stops at its end.
    const wide = setSurahRange(empty(), 1, { from: 0, to: 40 });
    expect(heldHull(wide, 1)).toEqual(surahSpan(1));
    expect(holdOf(wide, surahSpan(2))).toBe('none');
  });

  it('finds the first and last ayah held in a surah', () => {
    expect(heldHull(empty(), 2)).toBeNull();
    const mask = empty();
    mask[span('2:10', '2:10').from] = 1;
    mask[span('2:30', '2:30').from] = 1;
    expect(heldHull(mask, 2)).toEqual(span('2:10', '2:30'));
  });

  it('counts the juz held in full, and juz 2 holds Al-Baqarah only in part', () => {
    expect(juzHeld(empty())).toBe(0);
    const mask = toggleSpan(toggleSpan(empty(), juzSpan(2)), juzSpan(30));
    expect(juzHeld(mask)).toBe(2);
    expect(holdOf(mask, surahSpan(2))).toBe('part');
  });

  it('copies the current memorization to start from', () => {
    const memorized = toggleSpan(empty(), surahSpan(1));
    const start = startFrom(memorized);
    expect(start).toEqual(memorized);
    expect(start).not.toBe(memorized);
  });
});

describe('what a choice changes', () => {
  it('is nothing when the choice matches the history', () => {
    const current = toggleSpan(empty(), surahSpan(67));
    expect(coverageChanges(current, startFrom(current))).toEqual({ added: [], removed: [] });
  });

  it('adds what is newly held and removes what is let go, per surah', () => {
    const current = toggleSpan(empty(), surahSpan(67));
    let selected = toggleSpan(startFrom(current), surahSpan(67)); // let Al-Mulk go
    selected = toggleSpan(selected, { from: span('1:1', '1:1').from, to: span('2:3', '2:3').from });
    const { added, removed } = coverageChanges(current, selected);
    expect(removed).toEqual([surahSpan(67)]);
    // The run across Al-Fatihah and Al-Baqarah is split at the surah boundary.
    expect(added).toEqual([surahSpan(1), span('2:1', '2:3')]);
  });

  it('adds only what the history does not already hold', () => {
    const current = setSurahRange(empty(), 2, span('2:1', '2:20'));
    const selected = toggleSpan(startFrom(current), surahSpan(2));
    expect(coverageChanges(current, selected)).toEqual({
      added: [span('2:21', '2:286')],
      removed: [],
    });
  });
});
