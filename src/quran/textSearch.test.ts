import { describe, expect, it } from 'vitest';

import { buildTextIndex, matchesWord, searchText, type TextRow } from './textSearch';

// ayah.simple (everyday spelling) beside word.simple (the Mushaf's spelling, by position).
const rows: TextRow[] = [
  {
    ordinal: 7,
    simple: 'ذلك الكتاب لا ريب فيه هدى للمتقين',
    words: ['ذالك', 'الكتاب', 'لا', 'ريب', 'فيه', 'هدى', 'للمتقين'],
  },
  {
    ordinal: 9,
    simple: 'الذين يؤمنون بالغيب ويقيمون الصلاة ومما رزقناهم ينفقون',
    words: ['الذين', 'يومنون', 'بالغيب', 'ويقيمون', 'الصلوة', 'ومما', 'رزقناهم', 'ينفقون'],
  },
  {
    ordinal: 20,
    simple: 'كتاب أنزلناه إليك مبارك ليدبروا آياته وليتذكر أولو الألباب',
    words: ['كتاب', 'انزلناه', 'اليك', 'مبارك', 'ليدبروا', 'اياته', 'وليتذكر', 'اولوا', 'الالباب'],
  },
  {
    ordinal: 300,
    // Two words in the everyday spelling where the Mushaf writes one.
    simple: 'يا أيها الذين آمنوا أقيموا الصلاة والصلاة خير',
    words: ['ياايها', 'الذين', 'امنوا', 'اقيموا', 'الصلوة', 'والصلوة', 'خير'],
  },
  { ordinal: 6000, simple: 'قل هو الله أحد', words: ['۞ قل', 'هو', 'الله', 'احد'] },
];
const index = buildTextIndex(rows);
const found = (query: string) =>
  searchText(index, query).hits.map((hit) => [hit.ordinal, [...hit.positions]]);

describe('matching a word', () => {
  it('allows the clitics written onto a word', () => {
    expect(matchesWord('الكتاب', 'كتاب')).toBe(true);
    expect(matchesWord('بالكتاب', 'كتاب')).toBe(true);
    expect(matchesWord('وللكتاب', 'كتاب')).toBe(true);
    expect(matchesWord('للمتقين', 'متقين')).toBe(true);
    expect(matchesWord('كتاب', 'كتاب')).toBe(true);
    expect(matchesWord('مكتاب', 'كتاب')).toBe(false);
    expect(matchesWord('الكتابه', 'كتاب')).toBe(false);
    // ل before the article drops its alef: للصلاة is ل + الصلاة.
    expect(matchesWord('للصلاه', 'الصلاه')).toBe(true);
    expect(matchesWord('وللصلاه', 'الصلاه')).toBe(true);
    expect(matchesWord('بالصلاه', 'الصلاه')).toBe(true);
    expect(matchesWord('صلاه', 'الصلاه')).toBe(false);
  });
});

describe('searching the Qur’an text', () => {
  it('folds hamza, alef and ta marbuta forms in the query', () => {
    expect(found('يؤمنون')).toEqual([[9, [2]]]);
    expect(found('أنزلناه')).toEqual([[20, [2]]]);
    expect(found('الصلاة')).toEqual([
      [9, [5]],
      [300, [5, 6]],
    ]);
  });

  it('finds a word with its clitics, highlighting the Mushaf’s word', () => {
    expect(found('كتاب')).toEqual([
      [7, [2]],
      [20, [1]],
    ]);
  });

  it('finds a phrase in order before the words apart', () => {
    const result = searchText(index, 'الذين آمنوا');
    expect(result.stage).toBe('phrase');
    expect(result.hits.map((hit) => hit.ordinal)).toEqual([300]);
  });

  it('falls back to all the words in any order, the last one as a prefix', () => {
    const result = searchText(index, 'الصلاة يقيم');
    expect(result.stage).toBe('words');
    expect(result.hits.map((hit) => hit.ordinal)).toEqual([9]);
  });

  it('falls back to part of a word', () => {
    const result = searchText(index, 'تذكر');
    expect(result.stage).toBe('part');
    expect(result.hits.map((hit) => hit.ordinal)).toEqual([20]);
  });

  it('forgives one slip in a word', () => {
    const result = searchText(index, 'الكتيب');
    expect(result.stage).toBe('near');
    expect(result.hits.map((hit) => hit.ordinal)).toEqual([7]);
  });

  it('counts each occurrence, and the surahs they are in', () => {
    const result = searchText(index, 'الصلاة');
    expect(result.occurrences).toBe(3);
    expect(result.surahs).toBe(2);
  });

  it('maps by spelling where the two texts split differently', () => {
    expect(found('أيها')).toEqual([[300, [1]]]);
  });

  it('finds no words for a number, which the text never holds', () => {
    // «ص», «ق» and «ن» stand alone: one slip from any single digit.
    const letters = buildTextIndex([
      { ordinal: 3970, simple: 'ص والقرآن ذي الذكر', words: ['ص', 'والقران', 'ذي', 'الذكر'] },
    ]);
    for (const query of ['2', '٢', '۲', 'ص 5']) {
      expect(searchText(letters, query).stage).toBe('none');
    }
    expect(searchText(letters, 'ص').stage).toBe('phrase');
  });

  it('finds nothing for an empty or unknown query', () => {
    expect(searchText(index, '  ').hits).toEqual([]);
    expect(searchText(index, 'زخرفة').hits).toEqual([]);
  });

  it('ignores the marks the Mushaf sets between words', () => {
    expect(found('قل')).toEqual([[6000, [1]]]);
  });
});
