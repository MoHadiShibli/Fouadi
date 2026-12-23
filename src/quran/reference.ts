// The offline Qur'an reference: surahs and per-ayah reference word counts from
// pinned Tanzil metadata (see scripts/import-quran-reference.mjs).
//
// Every ayah has an *ordinal*: its 0-based position in mushaf order
// (0 = 1:1, 6235 = 114:6). Ordinals index the typed arrays used by the engine;
// canonical "surah:ayah" keys are what gets stored.

import data from './data/reference.json';

/** Canonical ayah identity: unpadded and 1-based, e.g. "2:255". */
export type AyahKey = `${number}:${number}`;

export const REFERENCE_BUNDLE_ID = 'tarteel-quran-assets-a5284b17-wordcounts-v1';
export const SURAH_COUNT = 114;
export const AYAH_COUNT = 6_236;
export const TOTAL_WORDS = 77_800;

export interface Surah {
  readonly id: number;
  readonly ayahCount: number;
  /** Ordinal of the surah's first ayah. */
  readonly firstOrdinal: number;
  /** Ordinal of the surah's last ayah. */
  readonly lastOrdinal: number;
  /** Reference words in the whole surah. */
  readonly words: number;
}

const wordCounts = new Uint16Array(AYAH_COUNT);
const surahOf = new Uint8Array(AYAH_COUNT);
const ayahOf = new Uint16Array(AYAH_COUNT);
/** wordPrefix[i] = words in ordinals 0..i-1, so any span sums in O(1). */
const wordPrefix = new Uint32Array(AYAH_COUNT + 1);
const surahList: Surah[] = [];

function build(): void {
  if (data.id !== REFERENCE_BUNDLE_ID || data.surahs.length !== SURAH_COUNT) {
    throw new Error('Unsupported Qur’an reference bundle');
  }
  let ordinal = 0;
  for (const [index, surah] of data.surahs.entries()) {
    if (surah.surahId !== index + 1) throw new Error('Qur’an reference is out of order');
    const firstOrdinal = ordinal;
    for (const [ayahIndex, words] of surah.wordCounts.entries()) {
      if (ordinal >= AYAH_COUNT || !Number.isInteger(words) || words < 1) {
        throw new Error('Qur’an reference failed validation');
      }
      wordCounts[ordinal] = words;
      surahOf[ordinal] = surah.surahId;
      ayahOf[ordinal] = ayahIndex + 1;
      wordPrefix[ordinal + 1] = wordPrefix[ordinal]! + words;
      ordinal += 1;
    }
    surahList.push({
      id: surah.surahId,
      ayahCount: surah.wordCounts.length,
      firstOrdinal,
      lastOrdinal: ordinal - 1,
      words: wordPrefix[ordinal]! - wordPrefix[firstOrdinal]!,
    });
  }
  if (ordinal !== AYAH_COUNT || wordPrefix[AYAH_COUNT] !== TOTAL_WORDS) {
    throw new Error('Qur’an reference totals do not match the validated bundle');
  }
}
build();

export const surahs: readonly Surah[] = surahList;

export function isOrdinal(value: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < AYAH_COUNT;
}

function assertOrdinal(ordinal: number): void {
  if (!isOrdinal(ordinal)) throw new RangeError(`Ayah ordinal out of range: ${ordinal}`);
}

export function getSurah(id: number): Surah {
  const surah = surahList[id - 1];
  if (!surah || !Number.isInteger(id)) throw new RangeError(`Unknown surah: ${id}`);
  return surah;
}

export function ordinalOf(surahId: number, ayah: number): number {
  const surah = getSurah(surahId);
  if (!Number.isInteger(ayah) || ayah < 1 || ayah > surah.ayahCount) {
    throw new RangeError(`Ayah ${ayah} is outside surah ${surahId}`);
  }
  return surah.firstOrdinal + ayah - 1;
}

export function surahOfOrdinal(ordinal: number): number {
  assertOrdinal(ordinal);
  return surahOf[ordinal]!;
}

export function ayahOfOrdinal(ordinal: number): number {
  assertOrdinal(ordinal);
  return ayahOf[ordinal]!;
}

export function keyOf(ordinal: number): AyahKey {
  return `${surahOfOrdinal(ordinal)}:${ayahOfOrdinal(ordinal)}`;
}

/** Parses a canonical key; rejects padding, zero and anything outside the reference. */
export function parseKey(key: string): number {
  const match = /^([1-9]\d{0,2}):([1-9]\d{0,2})$/.exec(key);
  if (!match) throw new RangeError(`Invalid ayah key: ${key}`);
  return ordinalOf(Number(match[1]), Number(match[2]));
}

export function wordsOf(ordinal: number): number {
  assertOrdinal(ordinal);
  return wordCounts[ordinal]!;
}

/** Reference words in ordinals from..to inclusive. */
export function wordsBetween(from: number, to: number): number {
  assertOrdinal(from);
  assertOrdinal(to);
  if (to < from) throw new RangeError('Span must start before or at its end');
  return wordPrefix[to + 1]! - wordPrefix[from]!;
}
