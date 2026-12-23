import { describe, expect, it } from 'vitest';

import { spanOf } from './ranges';
import { AYAH_COUNT, parseKey } from './reference';
import { countLetters, LETTERS_TOTAL, lettersBetween, lettersOf } from './letters';

describe('letters, for the deeds estimate (Tirmidhi 2910)', () => {
  it('counts base letters, alef wasla included, and no marks', () => {
    // بسم الله الرحمن الرحيم: 3 + 4 + 6 + 6.
    expect(countLetters('بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ')).toBe(19);
    // «الٓمٓ»: alif, lam, mim; the maddah marks are not letters.
    expect(countLetters('الٓمٓ')).toBe(3);
    expect(countLetters('ـ ٰ ۖ ۗ ۚ')).toBe(0);
  });

  it('has a count for every ayah, matching the anchors', () => {
    expect(lettersOf(parseKey('1:1'))).toBe(19);
    expect(lettersOf(parseKey('2:1'))).toBe(3);
    for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
      expect(lettersOf(ordinal)).toBeGreaterThan(0);
    }
  });

  it('adds up a passage, and the whole Qur’an to the recorded total', () => {
    expect(lettersBetween(spanOf({ start: '1:1', end: '1:7' }))).toBe(
      [0, 1, 2, 3, 4, 5, 6].reduce((sum, ordinal) => sum + lettersOf(ordinal), 0),
    );
    expect(lettersBetween({ from: 0, to: AYAH_COUNT - 1 })).toBe(LETTERS_TOTAL);
    expect(LETTERS_TOTAL).toBeGreaterThan(300_000);
    expect(LETTERS_TOTAL).toBeLessThan(340_000);
  });
});
