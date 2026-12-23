import { describe, expect, it } from 'vitest';

import { shownSpans, tafkhimSpans, tajweedColor } from './tajweed';
import { glyphTajweedColor } from './tajweedPalette';

describe('one tajweed scheme', () => {
  it('colours each rule as the 1441 print colours it', () => {
    expect(tajweedColor('madda_normal', 'light')).toBe(glyphTajweedColor(5, 'light'));
    expect(tajweedColor('ghunnah', 'dark')).toBe(glyphTajweedColor(6, 'dark'));
    expect(tajweedColor('ikhafa', 'light')).toBe(tajweedColor('ghunnah', 'light'));
    expect(tajweedColor('idgham_wo_ghunnah', 'light')).toBe(tajweedColor('slnt', 'light'));
  });

  it('colours the nasal letter of ikhfa, not the letter after it, in one span or two', () => {
    // يُنفِقُونَ (Hafs): one span over the noon and the faa.
    const hafs = '\u064A\u064F\u0646\u0641\u0650\u0642\u064F\u0648\u0646\u064E';
    expect(shownSpans([[2, 4, 'ikhafa']], hafs, 'hafs')).toEqual([[2, 3, 'ikhafa']]);
    // الْاِنْسَانَ (IndoPak): the noon, then the seen, as two spans; and a full alif madd.
    const indopak = '\u0627\u0644\u0652\u0627\u0650\u0646\u0652\u0633\u064E\u0627\u0646\u064E';
    expect(
      shownSpans(
        [
          [0, 1, 'ham_wasl'],
          [5, 6, 'ikhafa'],
          [7, 8, 'ikhafa'],
          [9, 10, 'madda_normal'],
        ],
        indopak,
        'indopak',
      ),
    ).toEqual([
      [0, 1, 'ham_wasl'],
      [5, 7, 'ikhafa'],
    ]);
  });

  it('finds the tanween as each font writes it', () => {
    // مُّسَمّٗى (Hafs): the open fathatan U+0657 on the meem is the nasal source.
    const hafs = '\u0645\u0651\u064F\u0633\u064E\u0645\u0651\u0657\u0649';
    expect(shownSpans([[6, 9, 'ikhafa']], hafs, 'hafs')).toEqual([[5, 8, 'ikhafa']]);
    // نَادِیَهٗ (IndoPak): U+0657 is the standing damma of a natural madd, coloured alone.
    const indopak = '\u0646\u064E\u0627\u062F\u0650\u06CC\u064E\u0647\u0657';
    expect(shownSpans([[7, 9, 'madda_normal']], indopak, 'indopak')).toEqual([
      [8, 9, 'madda_normal'],
    ]);
  });

  it('colours a letter with its own marks, as the 1441 print does', () => {
    // The noon of «إنّ», its shadda and its fatha (the annotation stops before the fatha).
    const inna = '\u0625\u0650\u0646\u0651\u064E';
    expect(shownSpans([[2, 4, 'ghunnah']], inna, 'hafs')).toEqual([[2, 5, 'ghunnah']]);
    // The yaa of the madd in «الرحيم», not the kasra of the haa the annotation begins with.
    const rahim = '\u0671\u0644\u0631\u0651\u064E\u062D\u0650\u064A\u0645\u0650';
    expect(shownSpans([[6, 8, 'madda_permissible']], rahim, 'hafs')).toEqual([
      [7, 8, 'madda_permissible'],
    ]);
    // The same in the IndoPak spelling: the yaa with its sukun.
    const rahimIndopak = '\u0627\u0644\u0631\u0651\u064E\u062D\u0650\u06CC\u0652\u0645\u0650';
    expect(shownSpans([[6, 8, 'madda_permissible']], rahimIndopak, 'indopak')).toEqual([
      [7, 9, 'madda_permissible'],
    ]);
    // «بما»: the alif and its madd sign, not the meem's fatha.
    const bima = '\u0628\u0650\u0645\u064E\u0627\u0653';
    expect(shownSpans([[3, 6, 'madda_obligatory']], bima, 'hafs')).toEqual([
      [4, 6, 'madda_obligatory'],
    ]);
    // «الصراط»: the dagger alif alone; the ra, read full, keeps its fatha and leaves the alif.
    const sirat = '\u0671\u0644\u0635\u0651\u0650\u0631\u064E\u0670\u0637\u064E';
    expect(shownSpans([[6, 8, 'madda_normal']], sirat, 'hafs')).toEqual([[7, 8, 'madda_normal']]);
    expect(tafkhimSpans(sirat, [], 'hafs', { before: '', stop: false })).toEqual([
      [2, 5, 'tafkhim'],
      [5, 7, 'tafkhim'],
      [8, 10, 'tafkhim'],
    ]);
  });

  it('greys a merged noon and lights the letter it merges into', () => {
    // هُدٗى مِّن: the tanween merges, silent; the meem it merges into is nasal.
    const huda = '\u0647\u064F\u062F\u0657\u0649';
    expect(shownSpans([[2, 5, 'idgham_ghunnah']], huda, 'hafs')).toEqual([[2, 4, 'slnt']]);
    const min = '\u0645\u0651\u0650\u0646';
    expect(shownSpans([[0, 1, 'idgham_ghunnah']], min, 'hafs')).toEqual([[0, 3, 'idgham_ghunnah']]);
    // مِّن رَّبِّهِمۡ: the noon merges, silent; the ra' keeps the ink.
    expect(shownSpans([[2, 4, 'idgham_wo_ghunnah']], min, 'hafs')).toEqual([
      [3, 4, 'idgham_wo_ghunnah'],
    ]);
    const rabbihim = '\u0631\u0651\u064E\u0628\u0651\u0650\u0647\u0650\u0645\u06E1';
    expect(shownSpans([[0, 1, 'idgham_wo_ghunnah']], rabbihim, 'hafs')).toEqual([]);
  });

  it('lights the second meem of labial idgham', () => {
    const word = '\u0645\u0651\u064E\u0631\u064E\u0636\u065E';
    expect(shownSpans([[0, 1, 'idgham_shafawi']], word, 'hafs')).toEqual([
      [0, 3, 'idgham_shafawi'],
    ]);
    expect(shownSpans([[3, 5, 'idgham_shafawi']], word, 'hafs')).toEqual([]);
  });

  it('reads the heavy letters with tafkhim, unless qalqalah takes them', () => {
    // خَلَقَ: the khaa and the qaf, in passing; stopped on, the qaf is qalqalah.
    const khalaqa = '\u062E\u064E\u0644\u064E\u0642\u064E';
    expect(tafkhimSpans(khalaqa, [], 'hafs', { before: '', stop: false })).toEqual([
      [0, 2, 'tafkhim'],
      [4, 6, 'tafkhim'],
    ]);
    expect(tafkhimSpans(khalaqa, [[4, 6, 'qalaqah']], 'hafs', { before: '', stop: true })).toEqual([
      [0, 2, 'tafkhim'],
    ]);
    // ٱلۡحَقِّۚ: a stop mark stops on it, so its qaf takes the qalqalah the annotations lack.
    const alhaqq = '\u0671\u0644\u06E1\u062D\u064E\u0642\u0651\u0650\u06DA';
    expect(tafkhimSpans(alhaqq, [], 'hafs', { before: '', stop: false })).toEqual([
      [5, 8, 'qalaqah'],
    ]);
  });

  it('reads a ra with a fatha or damma full, and one with a kasra light', () => {
    const rabbika = '\u0631\u064E\u0628\u0651\u0650\u0643\u064E';
    expect(tafkhimSpans(rabbika, [], 'hafs', { before: '', stop: false })).toEqual([
      [0, 2, 'tafkhim'],
    ]);
    const rijal = '\u0631\u0650\u062C\u064E\u0627\u0644\u064C';
    expect(tafkhimSpans(rijal, [], 'hafs', { before: '', stop: false })).toEqual([]);
  });

  it('reads the lam of the Name full after a fatha or damma, light after a kasra', () => {
    const allah = '\u0671\u0644\u0644\u0651\u064E\u0647\u064F';
    const inna = '\u0625\u0650\u0646\u0651\u064E';
    const bismi = '\u0628\u0650\u0633\u06E1\u0645\u0650';
    expect(tafkhimSpans(allah, [], 'hafs', { before: inna, stop: false })).toEqual([
      [2, 5, 'tafkhim'],
    ]);
    expect(tafkhimSpans(allah, [], 'hafs', { before: bismi, stop: false })).toEqual([]);
    const lillahi = '\u0644\u0650\u0644\u0651\u064E\u0647\u0650';
    expect(tafkhimSpans(lillahi, [], 'hafs', { before: '', stop: false })).toEqual([]);
  });
});
