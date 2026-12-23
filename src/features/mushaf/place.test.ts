import { describe, expect, it } from 'vitest';

import type { PlacedUnit } from '@/quran/mushaf/units';
import { ordinalOf } from '@/quran/reference';
import type { PageLine } from '@/storage/content/contentStore';

import {
  pageHeading,
  pageWordsOf,
  placeOfPage,
  recentAfter,
  turnAccepted,
  wordBeside,
  wordKey,
} from './place';

const unit = (ordinal: number, position: number, end = false): PlacedUnit => ({
  ordinal,
  position,
  text: 'x',
  end,
});
const text = (line: number, units: PlacedUnit[]): PageLine => ({
  line,
  kind: 'text',
  surah: null,
  units,
});
const opening = (line: number, kind: 'surah' | 'basmala', surah: number): PageLine => ({
  line,
  kind,
  surah,
  units: [],
});

describe('pageWordsOf', () => {
  it('holds the words a page shows, not the ayah ends', () => {
    const lines = [
      opening(1, 'surah', 2),
      text(2, [unit(11, 7), unit(11, 8, true), unit(12, 1)]),
      text(3, [unit(12, 2)]),
    ];
    expect([...pageWordsOf(lines)]).toEqual(['11:7', '12:1', '12:2']);
    expect(pageWordsOf(lines).has(wordKey({ ordinal: 12, position: 2 }))).toBe(true);
  });
});

describe('wordBeside', () => {
  const ayat: Record<number, number> = { 0: 4, 1: 3, 6235: 2 };
  const wordsOf = async (ordinal: number) =>
    Array.from({ length: ayat[ordinal] ?? 0 }, (_, k) => ({ position: k + 1 }));

  it('steps along the ayah, then into the next or the one before', async () => {
    expect(await wordBeside({ ordinal: 0, position: 2 }, 1, wordsOf)).toEqual({
      ordinal: 0,
      position: 3,
    });
    expect(await wordBeside({ ordinal: 0, position: 4 }, 1, wordsOf)).toEqual({
      ordinal: 1,
      position: 1,
    });
    expect(await wordBeside({ ordinal: 1, position: 1 }, -1, wordsOf)).toEqual({
      ordinal: 0,
      position: 4,
    });
  });

  it('stops at the Qur’an’s first and last words', async () => {
    expect(await wordBeside({ ordinal: 0, position: 1 }, -1, wordsOf)).toBeNull();
    expect(await wordBeside({ ordinal: 6235, position: 2 }, 1, wordsOf)).toBeNull();
  });
});

describe('placeOfPage', () => {
  it('is the first ayah that begins on the page', () => {
    const lines = [text(1, [unit(11, 7), unit(11, 8, true), unit(12, 1)]), text(2, [unit(12, 2)])];
    expect(placeOfPage(lines)).toBe(12);
  });

  it('is the ayah the page opens inside when none begins on it', () => {
    expect(placeOfPage([text(1, [unit(254, 30), unit(254, 31)])])).toBe(254);
  });

  it('has none on a page without words', () => {
    expect(placeOfPage([opening(1, 'surah', 2)])).toBeNull();
  });
});

describe('pageHeading', () => {
  it('names the surah and the juz the page opens in', () => {
    expect(pageHeading([text(1, [unit(ordinalOf(2, 5), 7)])])).toEqual({
      surah: 2,
      juz: 1,
      hizb: 1,
    });
  });

  it('names the surah whose header opens the page', () => {
    const mulk = ordinalOf(67, 1);
    const lines = [opening(1, 'surah', 67), opening(2, 'basmala', 67), text(3, [unit(mulk, 1)])];
    expect(pageHeading(lines)).toEqual({ surah: 67, juz: 29, hizb: 57 });
  });

  it('names the surah of a header when the page has no words', () => {
    expect(pageHeading([opening(14, 'surah', 9)])).toEqual({ surah: 9, juz: 10, hizb: 19 });
  });

  it('has none for an empty page', () => {
    expect(pageHeading([])).toBeNull();
  });
});

describe('recentAfter', () => {
  it('puts the place left first, once, and keeps the list short', () => {
    expect(recentAfter([], 10, 20, 3)).toEqual([10]);
    expect(recentAfter([30, 10], 10, 20, 3)).toEqual([10, 30]);
    expect(recentAfter([1, 2, 3], 4, 5, 3)).toEqual([4, 1, 2]);
  });

  it('never lists the place being opened, and changes nothing when staying', () => {
    expect(recentAfter([20, 30], 10, 20, 3)).toEqual([10, 30]);
    expect(recentAfter([30], 20, 20, 3)).toEqual([30]);
  });
});

describe('a page the pager reports', () => {
  it('is taken when the reader turned to it', () => {
    expect(turnAccepted({ shown: 2, next: 3, scrolling: true })).toBe(true);
  });

  it('is taken when it is the page already shown, or the first one', () => {
    expect(turnAccepted({ shown: 40, next: 40, scrolling: false })).toBe(true);
    expect(turnAccepted({ shown: null, next: 40, scrolling: false })).toBe(true);
  });

  it('is refused when it came without a turn (a page the pager was created on)', () => {
    expect(turnAccepted({ shown: 2, next: 40, scrolling: false })).toBe(false);
  });
});
