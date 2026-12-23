import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import divisionsData from './data/divisions.json';
import manifest from './data/manifest.json';
import pagesData from './data/pages.json';
import quartersData from './data/quarters.json';
import referenceData from './data/reference.json';
import {
  HIZB_COUNT,
  JUZ_COUNT,
  PAGE_COUNT,
  RUB_COUNT,
  hizbOfOrdinal,
  hizbSpan,
  juzOfOrdinal,
  juzSpan,
  pageOfOrdinal,
  pageSpan,
  pageWords,
  rubOfOrdinal,
  rubSpan,
} from './divisions';
import { surahName } from './names';
import {
  mergeSpans,
  rangeOf,
  spanOf,
  spansOfMask,
  splitBySurah,
  spanWords,
  surahParts,
  surahSpan,
} from './ranges';
import {
  AYAH_COUNT,
  TOTAL_WORDS,
  getSurah,
  keyOf,
  ordinalOf,
  parseKey,
  surahs,
  wordsBetween,
} from './reference';
import { normalizeQuery, searchSurahs } from './search';

describe('reference', () => {
  it('is what the importer wrote, file by file', () => {
    const files = {
      'reference.json': referenceData,
      'pages.json': pagesData,
      'divisions.json': divisionsData,
      'quarters.json': quartersData,
    };
    const checksums = Object.entries(files).map(([name, file]) => [
      name,
      createHash('sha256').update(JSON.stringify(file)).digest('hex'),
    ]);
    expect(Object.fromEntries(checksums)).toEqual(manifest.checksums);
  });

  it('matches the validated totals', () => {
    expect(surahs).toHaveLength(114);
    expect(surahs.reduce((sum, s) => sum + s.ayahCount, 0)).toBe(AYAH_COUNT);
    expect(surahs.reduce((sum, s) => sum + s.words, 0)).toBe(TOTAL_WORDS);
    expect(wordsBetween(0, AYAH_COUNT - 1)).toBe(TOTAL_WORDS);
  });

  it('maps keys and ordinals both ways', () => {
    expect(parseKey('1:1')).toBe(0);
    expect(parseKey('114:6')).toBe(AYAH_COUNT - 1);
    expect(keyOf(parseKey('2:255'))).toBe('2:255');
    expect(getSurah(2).ayahCount).toBe(286);
    expect(ordinalOf(2, 1)).toBe(7);
    for (const ordinal of [0, 7, 1000, 4321, AYAH_COUNT - 1]) {
      expect(parseKey(keyOf(ordinal))).toBe(ordinal);
    }
  });

  it('rejects malformed or out-of-reference keys', () => {
    for (const key of ['0:1', '1:0', '01:1', '1:8', '115:1', '2:287', '2-255', '', '1:1 ']) {
      expect(() => parseKey(key), key).toThrow(RangeError);
    }
  });
});

describe('ranges', () => {
  it('round-trips and counts words', () => {
    const span = spanOf({ start: '2:1', end: '2:5' });
    expect(rangeOf(span)).toEqual({ start: '2:1', end: '2:5' });
    expect(spanWords(surahSpan(1))).toBe(getSurah(1).words);
  });

  it('rejects reversed ranges', () => {
    expect(() => spanOf({ start: '2:5', end: '2:1' })).toThrow(RangeError);
  });

  it('splits spans at surah boundaries', () => {
    const parts = splitBySurah(spanOf({ start: '112:3', end: '114:2' }));
    expect(parts.map(rangeOf)).toEqual([
      { start: '112:3', end: '112:4' },
      { start: '113:1', end: '113:5' },
      { start: '114:1', end: '114:2' },
    ]);
  });

  it('merges overlapping and touching spans', () => {
    const spans = [
      spanOf({ start: '2:10', end: '2:20' }),
      spanOf({ start: '2:1', end: '2:5' }),
      spanOf({ start: '2:6', end: '2:8' }),
      spanOf({ start: '2:15', end: '2:30' }),
    ];
    expect(mergeSpans(spans).map(rangeOf)).toEqual([
      { start: '2:1', end: '2:8' },
      { start: '2:10', end: '2:30' },
    ]);
  });

  it('groups passages into the parts of each surah they cover', () => {
    const parts = surahParts([
      spanOf({ start: '2:224', end: '3:102' }),
      spanOf({ start: '2:1', end: '2:20' }),
      spanOf({ start: '67:1', end: '67:30' }),
      spanOf({ start: '3:90', end: '3:110' }),
    ]);
    expect(parts.map(({ surahId, spans }) => ({ surahId, ranges: spans.map(rangeOf) }))).toEqual([
      {
        surahId: 2,
        ranges: [
          { start: '2:1', end: '2:20' },
          { start: '2:224', end: '2:286' },
        ],
      },
      { surahId: 3, ranges: [{ start: '3:1', end: '3:110' }] },
      { surahId: 67, ranges: [{ start: '67:1', end: '67:30' }] },
    ]);
  });

  it('groups a mask into per-surah runs', () => {
    const mask = new Uint8Array(AYAH_COUNT);
    mask.fill(1, parseKey('1:5'), parseKey('2:3') + 1);
    mask[parseKey('2:10')] = 1;
    expect(spansOfMask(mask).map(rangeOf)).toEqual([
      { start: '1:5', end: '1:7' },
      { start: '2:1', end: '2:3' },
      { start: '2:10', end: '2:10' },
    ]);
  });
});

describe('divisions', () => {
  it('partitions the reference into pages', () => {
    let next = 0;
    let words = 0;
    for (let page = 1; page <= PAGE_COUNT; page += 1) {
      const span = pageSpan(page);
      expect(span.from).toBe(next);
      next = span.to + 1;
      words += pageWords(page);
    }
    expect(next).toBe(AYAH_COUNT);
    expect(words).toBe(TOTAL_WORDS);
    expect(rangeOf(pageSpan(1))).toEqual({ start: '1:1', end: '1:7' });
    expect(pageOfOrdinal(parseKey('114:6'))).toBe(PAGE_COUNT);
  });

  it('knows the hizb of an ayah', () => {
    expect(hizbOfOrdinal(0)).toBe(1);
    expect(hizbOfOrdinal(parseKey('2:141'))).toBe(2);
    expect(hizbOfOrdinal(parseKey('2:142'))).toBe(3);
    expect(hizbOfOrdinal(AYAH_COUNT - 1)).toBe(HIZB_COUNT);
  });

  it('has exact juz and hizb boundaries', () => {
    expect(rangeOf(juzSpan(2)).start).toBe('2:142');
    expect(rangeOf(juzSpan(30))).toEqual({ start: '78:1', end: '114:6' });
    expect(rangeOf(hizbSpan(3))).toEqual({ start: '2:142', end: '2:202' });
    expect(juzOfOrdinal(parseKey('67:1'))).toBe(29);
    let covered = 0;
    for (let juz = 1; juz <= JUZ_COUNT; juz += 1)
      covered += juzSpan(juz).to - juzSpan(juz).from + 1;
    expect(covered).toBe(AYAH_COUNT);
    expect(hizbSpan(HIZB_COUNT).to).toBe(AYAH_COUNT - 1);
  });

  it('has the quarters of the hizb, four to a hizb, covering the reference', () => {
    expect(rangeOf(rubSpan(1))).toEqual({ start: '1:1', end: '2:25' });
    expect(rangeOf(rubSpan(2)).start).toBe('2:26');
    for (let hizb = 1; hizb <= HIZB_COUNT; hizb += 1)
      expect(rubSpan((hizb - 1) * 4 + 1).from).toBe(hizbSpan(hizb).from);
    let next = 0;
    for (let rub = 1; rub <= RUB_COUNT; rub += 1) {
      expect(rubSpan(rub).from).toBe(next);
      next = rubSpan(rub).to + 1;
    }
    expect(next).toBe(AYAH_COUNT);
    expect(rubOfOrdinal(parseKey('2:26'))).toBe(2);
    expect(rubOfOrdinal(AYAH_COUNT - 1)).toBe(RUB_COUNT);
  });
});

describe('names and search', () => {
  it('has display names in both languages', () => {
    expect(surahName(112, 'ar')).toBe('الإخلاص');
    expect(surahName(112, 'en')).toBe('Al-Ikhlas');
  });

  it('normalizes Arabic and Latin queries', () => {
    expect(normalizeQuery('الفَاتِحَة')).toBe(normalizeQuery('فاتحه'));
    expect(normalizeQuery('Al-Fatihah')).toBe('fatihah');
    expect(normalizeQuery('١١٢')).toBe('112');
  });

  it('finds surahs by number, Arabic or transliterated name', () => {
    expect(searchSurahs('١١٢')).toEqual([112]);
    expect(searchSurahs('112')).toEqual([112]);
    expect(searchSurahs('الاخلاص')).toEqual([112]);
    expect(searchSurahs('ikhlas')).toEqual([112]);
    expect(searchSurahs('baqara')[0]).toBe(2);
    expect(searchSurahs('البقرة')[0]).toBe(2);
    expect(searchSurahs('')).toEqual([]);
    expect(searchSurahs('999')).toEqual([]);
  });
});
