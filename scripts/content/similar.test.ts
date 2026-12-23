import { describe, expect, it } from 'vitest';

import { locateMarks, segmentsOf, skeleton } from './similar';

describe('الحفظ الميسر’s coloured quotes', () => {
  it('flatten into [colour, text] pairs, dropping empty runs', () => {
    expect(
      segmentsOf([{ black: 'تَبَارَكَ الَّذِي' }, { red: 'بِيَدِهِ الْمُلْكُ' }, { black: '' }]),
    ).toEqual([
      ['black', 'تَبَارَكَ الَّذِي'],
      ['red', 'بِيَدِهِ الْمُلْكُ'],
    ]);
    expect(segmentsOf(undefined)).toEqual([]);
  });

  it('compare by a skeleton that ignores marks, spaces and alefs', () => {
    // The same word in three spellings: Uthmani, simple, and the site’s.
    expect(skeleton('ٱلسَّمَـٰوَٰتِ')).toBe(skeleton('السماوات'));
    expect(skeleton('الرحمان')).toBe(skeleton('الرَّحْمَٰنِ'));
    expect(skeleton('بَعْدَ مَا')).toBe(skeleton('بعدما'));
  });
});

describe('placing the highlighted words in the ayah', () => {
  // 67:1 as quran.com's simple words.
  const mulk = ['تبارك', 'الذي', 'بيده', 'الملك', 'وهو', 'على', 'كل', 'شيء', 'قدير'];

  it('finds a highlighted phrase as word positions', () => {
    expect(
      locateMarks(mulk, [
        ['black', 'تَبَارَكَ الَّذِي'],
        ['red', 'بِيَدِهِ الْمُلْكُ'],
        ['black', 'وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ'],
      ]),
    ).toEqual([[3, 4]]);
  });

  it('keeps separate phrases separate, in any highlight colour', () => {
    expect(
      locateMarks(mulk, [
        ['red', 'تَبَارَكَ'],
        ['dimgray', 'الَّذِي'],
        ['mediumblue', 'بِيَدِهِ'],
        ['unknown', 'الْمُلْكُ'],
        ['salmon', 'وَهُوَ عَلَىٰ'],
      ]),
    ).toEqual([
      [1, 1],
      [3, 3],
      [5, 6],
    ]);
  });

  it('follows a quote that skips words or starts mid-ayah', () => {
    expect(
      locateMarks(mulk, [
        ['black', '... الْمُلْكُ'],
        ['red', 'وَهُوَ'],
        ['black', '...'],
        ['red', 'قَدِيرٌ'],
      ]),
    ).toEqual([
      [5, 5],
      [9, 9],
    ]);
  });

  it('ignores an unhighlighted tail quoted from the next ayah', () => {
    expect(
      locateMarks(
        ['الم'],
        [
          ['red', 'الم'],
          ['black', '* ذَٰلِكَ الْكِتَابُ لَا رَيْبَ'],
        ],
      ),
    ).toEqual([[1, 1]]);
  });

  it('matches a word the layout joins and the quote writes apart', () => {
    expect(
      locateMarks(
        ['من', 'بعدما', 'جاءهم'],
        [
          ['red', 'بَعْدَ مَا'],
          ['black', 'جَاءَهُمُ'],
        ],
      ),
    ).toEqual([[2, 2]]);
  });

  it('keeps what it found when the quote runs on into the next ayah', () => {
    // As at 2:106: the phrase is highlighted here and again in the ayah after.
    expect(
      locateMarks(
        ['الم', 'تعلم', 'ان', 'الله', 'على', 'كل', 'شيء', 'قدير'],
        [
          ['red', 'أَلَمْ تَعْلَمْ أَنَّ اللَّهَ'],
          ['black', 'عَلَى كُلِّ شَيْءٍ قَدِيرٌ *'],
          ['red', 'أَلَمْ تَعْلَمْ أَنَّ'],
          ['black', 'اللَّهَ لَهُ مُلْكُ'],
        ],
      ),
    ).toEqual([[1, 4]]);
  });

  it('gives up when no highlighted phrase is in the ayah, and has nothing to say without highlights', () => {
    expect(locateMarks(mulk, [['red', 'سُبْحَانَ الَّذِي']])).toBeNull();
    expect(locateMarks(mulk, [['black', 'تَبَارَكَ الَّذِي']])).toEqual([]);
    expect(locateMarks(mulk, [])).toEqual([]);
  });
});
