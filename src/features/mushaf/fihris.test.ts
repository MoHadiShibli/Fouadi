import { describe, expect, it } from 'vitest';

import { openingWords, quarterSections } from './fihris';

describe('openingWords', () => {
  it('takes the first words of an ayah, without the quarter sign or the ayah number', () => {
    expect(openingWords('۞ إِنَّمَا ٱلسَّبِيلُ عَلَى ٱلَّذِينَ يَسْتَـْٔذِنُونَكَ ٩٣', 4)).toBe(
      'إِنَّمَا ٱلسَّبِيلُ عَلَى ٱلَّذِينَ',
    );
    expect(openingWords('الٓمٓ ١', 4)).toBe('الٓمٓ');
  });
});

describe('quarterSections', () => {
  it('groups the quarters by juz, each knowing its hizb and its place in it', () => {
    const quarters = Array.from({ length: 240 }, (_, index) => ({
      number: index + 1,
      ordinal: index,
      hafs: 'x',
    }));
    const sections = quarterSections(quarters);
    expect(sections).toHaveLength(30);
    expect(sections[0]!.juz).toBe(1);
    expect(
      sections[0]!.quarters.map((quarter) => [quarter.number, quarter.hizb, quarter.part]),
    ).toEqual([
      [1, 1, 0],
      [2, 1, 1],
      [3, 1, 2],
      [4, 1, 3],
      [5, 2, 0],
      [6, 2, 1],
      [7, 2, 2],
      [8, 2, 3],
    ]);
    expect(sections[29]!.quarters[7]!.number).toBe(240);
  });
});
