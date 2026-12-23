import { describe, expect, it } from 'vitest';

import { parseNavigation } from './navigate';
import { ordinalOf } from './reference';

const PAGES = 604;

describe('parseNavigation', () => {
  it('reads an ayah reference in either kind of digits', () => {
    const ayatAlKursi = { kind: 'ayah', ordinal: ordinalOf(2, 255) };
    expect(parseNavigation('2:255', PAGES)).toEqual([ayatAlKursi]);
    expect(parseNavigation('٢:٢٥٥', PAGES)).toEqual([ayatAlKursi]);
    expect(parseNavigation(' 2/255 ', PAGES)).toEqual([ayatAlKursi]);
  });

  it('refuses an ayah the surah does not have', () => {
    expect(parseNavigation('1:8', PAGES)).toEqual([]);
    expect(parseNavigation('115:1', PAGES)).toEqual([]);
  });

  it('reads a page, a juz and a hizb, in Arabic or English', () => {
    expect(parseNavigation('صفحة 50', PAGES)).toEqual([{ kind: 'page', page: 50 }]);
    expect(parseNavigation('pg 62', PAGES)).toEqual([{ kind: 'page', page: 62 }]);
    expect(parseNavigation('page 700', PAGES)).toEqual([]);
    expect(parseNavigation('جزء ٣٠', PAGES)).toEqual([{ kind: 'juz', juz: 30 }]);
    expect(parseNavigation('الجزء 3', PAGES)).toEqual([{ kind: 'juz', juz: 3 }]);
    expect(parseNavigation('juz 3', PAGES)).toEqual([{ kind: 'juz', juz: 3 }]);
    expect(parseNavigation('حزب ٥', PAGES)).toEqual([{ kind: 'hizb', hizb: 5 }]);
  });

  it('offers both readings of «ص ٥٠»: a page, and surah Sad', () => {
    expect(parseNavigation('ص ٥٠', PAGES)).toEqual([
      { kind: 'page', page: 50 },
      { kind: 'ayah', ordinal: ordinalOf(38, 50) },
    ]);
  });

  it('offers each reading of a bare number', () => {
    expect(parseNavigation('20', PAGES)).toEqual([
      { kind: 'surah', surah: 20 },
      { kind: 'juz', juz: 20 },
      { kind: 'page', page: 20 },
    ]);
    expect(parseNavigation('300', PAGES)).toEqual([{ kind: 'page', page: 300 }]);
    expect(parseNavigation('300', 548)).toEqual([{ kind: 'page', page: 300 }]);
    expect(parseNavigation('600', 548)).toEqual([]);
  });

  it('finds surahs by name, and an ayah after the name', () => {
    expect(parseNavigation('الكهف', PAGES)).toEqual([{ kind: 'surah', surah: 18 }]);
    expect(parseNavigation('Kahf', PAGES)).toEqual([{ kind: 'surah', surah: 18 }]);
    expect(parseNavigation('البقرة ٢٥٥', PAGES)).toEqual([
      { kind: 'ayah', ordinal: ordinalOf(2, 255) },
    ]);
    expect(parseNavigation('البقرة 300', PAGES)).toEqual([]);
  });

  it('matches nothing for an empty query', () => {
    expect(parseNavigation('   ', PAGES)).toEqual([]);
  });
});
