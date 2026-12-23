// What the "choose what you memorize" screen shows, worked out from the choice. Nothing is scored
// here: the heart shows only what has been claimed, hatched, against empty ground. Pure.

import type { Summary } from '@/engine/summary';
import { zoneOfSurah } from '@/features/heart/geometry';
import { coverageOf, visualOf, type SurahRow } from '@/features/heart/heartData';
import { JUZ_COUNT, juzSpan } from '@/quran/divisions';
import { surahSpan, type Span } from '@/quran/ranges';
import { SURAH_COUNT, getSurah, wordsOf } from '@/quran/reference';

import { holdOf, type Hold } from './selection';

/** One row per surah, as the choice would leave the heart: held hatched, the rest empty. */
export function claimRows(mask: ArrayLike<number>): SurahRow[] {
  return Array.from({ length: SURAH_COUNT }, (_, index) => {
    const surahId = index + 1;
    const span = surahSpan(surahId);
    let words = 0;
    let memorizedWords = 0;
    let memorizedAyahs = 0;
    for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
      const ayahWords = wordsOf(ordinal);
      words += ayahWords;
      if (mask[ordinal]) {
        memorizedAyahs += 1;
        memorizedWords += ayahWords;
      }
    }
    const ayahs = span.to - span.from + 1;
    const summary: Summary = {
      ayahs,
      words,
      memorizedAyahs,
      memorizedWords,
      assessedWords: 0,
      strength: null,
      band: null,
      lastRecitedAt: null,
      nextDueAt: null,
    };
    return {
      surahId,
      ayahs,
      summary,
      visual: visualOf(summary),
      coverage: coverageOf(summary),
      zone: zoneOfSurah(surahId),
    };
  });
}

export interface SurahChoice {
  readonly surahId: number;
  readonly ayahs: number;
  readonly hold: Hold;
}

/** Every surah, with how much of it the choice holds: the list that stands in for the heart. */
export function surahChoices(mask: ArrayLike<number>): SurahChoice[] {
  return Array.from({ length: SURAH_COUNT }, (_, index) => {
    const surahId = index + 1;
    return {
      surahId,
      ayahs: getSurah(surahId).ayahCount,
      hold: holdOf(mask, surahSpan(surahId)),
    };
  });
}

export interface JuzChoice {
  readonly juz: number;
  readonly span: Span;
  readonly hold: Hold;
}

/** Every juz, with how much of it the choice holds. */
export function juzChoices(mask: ArrayLike<number>): JuzChoice[] {
  return Array.from({ length: JUZ_COUNT }, (_, index) => {
    const juz = index + 1;
    const span = juzSpan(juz);
    return { juz, span, hold: holdOf(mask, span) };
  });
}
