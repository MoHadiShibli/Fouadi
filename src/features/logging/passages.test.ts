import { describe, expect, it } from 'vitest';

import { juzSpan, pageOfOrdinal, pageSpan } from '@/quran/divisions';
import { rangeOf, spanOf, surahParts, surahSpan } from '@/quran/ranges';
import { AYAH_COUNT, ordinalOf } from '@/quran/reference';

import {
  ayahRanges,
  decodePassages,
  encodePassages,
  isWholeSurah,
  logKind,
  nextPassage,
  reviewContent,
  snapEnd,
  wholeUnits,
  withAyah,
  withUnit,
} from './passages';

const span = (start: string, end: string) => spanOf({ start: start as never, end: end as never });

describe('editing a passage', () => {
  it('extends the end into a later surah, landing on its last ayah', () => {
    const passage = withUnit(span('2:224', '2:286'), 'to', 'surah', 3);
    expect(rangeOf(passage)).toEqual({ start: '2:224', end: '3:200' });
    expect(rangeOf(withAyah(passage, 'to', ordinalOf(3, 102)))).toEqual({
      start: '2:224',
      end: '3:102',
    });
  });

  it('carries the end along when the start moves past it', () => {
    expect(rangeOf(withUnit(span('2:224', '3:102'), 'from', 'surah', 67))).toEqual({
      start: '67:1',
      end: '67:30',
    });
    expect(rangeOf(withAyah(span('2:10', '2:20'), 'from', ordinalOf(2, 30)))).toEqual({
      start: '2:30',
      end: '2:30',
    });
  });

  it('takes an end moved before the start as the new start, keeping the old end', () => {
    // «من الناس إلى الناس», the end turned to an-Naba: «من النبأ ١ إلى الناس ٦».
    expect(rangeOf(withUnit(surahSpan(114), 'to', 'surah', 78))).toEqual({
      start: '78:1',
      end: '114:6',
    });
    expect(rangeOf(withAyah(span('2:224', '2:286'), 'to', ordinalOf(2, 100)))).toEqual({
      start: '2:100',
      end: '2:286',
    });
  });

  it('snaps only the end being edited to its surah, page or juz', () => {
    // Al-Baqarah 224 is the last ayah of page 35 (220–224) and lies in juz 2 (2:142–252);
    // Al Imran 102 is on page 63 (101–108) and in juz 4 (3:93–4:23).
    const passage = span('2:224', '3:102');
    const snapped = (end: 'from' | 'to', unit: 'surah' | 'page' | 'juz') =>
      rangeOf(snapEnd(passage, end, unit));
    expect(snapped('from', 'surah')).toEqual({ start: '2:1', end: '3:102' });
    expect(snapped('from', 'page')).toEqual({ start: '2:220', end: '3:102' });
    expect(snapped('from', 'juz')).toEqual({ start: '2:142', end: '3:102' });
    expect(snapped('to', 'surah')).toEqual({ start: '2:224', end: '3:200' });
    expect(snapped('to', 'page')).toEqual({ start: '2:224', end: '3:108' });
    expect(snapped('to', 'juz')).toEqual({ start: '2:224', end: '4:23' });
  });

  it('makes a whole juz from two snaps', () => {
    const started = snapEnd(span('2:260', '2:270'), 'from', 'juz');
    expect(rangeOf(snapEnd(started, 'to', 'juz'))).toEqual(rangeOf(juzSpan(3)));
  });

  it('moves an end by juz, as by surah and page', () => {
    // Juz 3 runs from Al-Baqarah 253 to Al Imran 92.
    expect(rangeOf(withUnit(span('2:253', '2:260'), 'to', 'juz', 3))).toEqual({
      start: '2:253',
      end: '3:92',
    });
    expect(rangeOf(withUnit(span('2:1', '2:5'), 'from', 'juz', 3))).toEqual(rangeOf(juzSpan(3)));
    // An end moved before the start becomes the start, on its juz's first ayah.
    expect(rangeOf(withUnit(span('2:260', '2:270'), 'to', 'juz', 1))).toEqual({
      start: '1:1',
      end: '2:270',
    });
  });

  it('moves an end by page: start to its first ayah, end to its last', () => {
    const page40 = rangeOf(pageSpan(40));
    expect(rangeOf(withUnit(span('2:246', '2:269'), 'to', 'page', 40))).toEqual({
      start: '2:246',
      end: page40.end,
    });
    expect(rangeOf(withUnit(span('2:1', '2:5'), 'from', 'page', 40))).toEqual(page40);
    // An end moved before the start becomes the start, on its page's first ayah.
    const start = span('2:250', '2:269');
    expect(withUnit(start, 'to', 'page', 1)).toEqual({ from: pageSpan(1).from, to: start.to });
    expect(pageOfOrdinal(start.from)).toBeGreaterThan(1);
  });

  it('widens a passage to the whole surahs, pages or juz it touches', () => {
    expect(rangeOf(wholeUnits(span('2:224', '3:102'), 'surah'))).toEqual({
      start: '2:1',
      end: '3:200',
    });
    expect(rangeOf(wholeUnits(span('78:12', '78:40'), 'surah'))).toEqual(rangeOf(surahSpan(78)));
    expect(rangeOf(wholeUnits(span('2:224', '3:102'), 'page'))).toEqual({
      start: '2:220',
      end: '3:108',
    });
    expect(rangeOf(wholeUnits(span('2:260', '2:270'), 'juz'))).toEqual(rangeOf(juzSpan(3)));
  });
});

describe("a log's passages", () => {
  it('labels the parts of each surah for the mistakes rows', () => {
    const parts = surahParts([span('2:224', '3:102'), span('2:1', '2:20'), surahSpan(67)]);
    expect(parts.map(isWholeSurah)).toEqual([false, false, true]);
    expect(ayahRanges(parts[0]!)).toEqual([
      [1, 20],
      [224, 286],
    ]);
  });

  it('suggests the next whole surah for a new passage', () => {
    expect(nextPassage([span('2:224', '3:102')])).toEqual(surahSpan(4));
    expect(nextPassage([surahSpan(114)])).toEqual(surahSpan(114));
  });

  it('builds content with a count for every touched surah', () => {
    expect(reviewContent([span('2:224', '3:102'), surahSpan(67)], { 2: 2, 67: 1 })).toEqual({
      passages: [
        { start: '2:224', end: '3:102' },
        { start: '67:1', end: '67:30' },
      ],
      mistakes: [
        { surah: 2, count: 2 },
        { surah: 3, count: 0 },
        { surah: 67, count: 1 },
      ],
    });
  });
});

describe('passages as a route parameter', () => {
  it('round-trips the passages a review is prefilled with', () => {
    const passages = [span('2:224', '3:102'), surahSpan(67)];
    expect(decodePassages(encodePassages(passages))).toEqual(passages);
  });

  it('reads nothing at all from anything malformed', () => {
    for (const text of [
      undefined,
      '',
      'abc',
      '5',
      '5-',
      '-5',
      '9-3',
      '0-6236',
      '1.5-3',
      '1-3,',
      '1-3,x-4',
      '1-3 4-5',
      Array.from({ length: 13 }, (_, index) => `${index}-${index}`).join(','),
    ]) {
      expect(decodePassages(text), String(text)).toBeNull();
    }
  });
});

describe('what a log holds', () => {
  const memorized = new Uint8Array(AYAH_COUNT);
  memorized.fill(1, 10, 20); // ordinals 10–19 held
  it('names reading, new memorization, review, or both', () => {
    expect(logKind([{ from: 10, to: 19 }], memorized, true)).toBe('reading');
    expect(logKind([{ from: 30, to: 40 }], memorized, false)).toBe('memorize');
    expect(logKind([{ from: 12, to: 15 }], memorized, false)).toBe('review');
    expect(logKind([{ from: 15, to: 25 }], memorized, false)).toBe('wird');
    expect(
      logKind(
        [
          { from: 10, to: 12 },
          { from: 40, to: 41 },
        ],
        memorized,
        false,
      ),
    ).toBe('wird');
  });
});
