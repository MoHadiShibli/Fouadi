import { describe, expect, it } from 'vitest';

import { normalizeArabic, normalizeWords } from './normalize';

describe('normalizing Arabic for matching', () => {
  it('drops harakat, the dagger alef, Qur’anic marks and tatweel', () => {
    expect(normalizeArabic('ٱلرَّحْمَـٰنِ')).toBe('الرحمن');
    expect(normalizeArabic('ذَٰلِكَ ٱلْكِتَـٰبُ لَا رَيْبَ ۛ فِيهِ ۛ')).toBe(
      'ذلك الكتب لا ريب فيه',
    );
  });

  it('unifies the forms of alef, yeh, teh marbuta and the seated hamzas', () => {
    expect(normalizeArabic('أإآٱ')).toBe('اااا');
    expect(normalizeArabic('هدى')).toBe('هدي');
    expect(normalizeArabic('رحمة')).toBe('رحمه');
    expect(normalizeArabic('مؤمن يئس')).toBe('مومن ييس');
    expect(normalizeArabic('شيء السماء')).toBe('شي السما');
  });

  it('reads the simplified Uthmani of الحفظ الميسر and Tanzil’s simple text alike', () => {
    const hefz = 'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ';
    const simple = 'تبارك الذي بيده الملك';
    expect(normalizeArabic(hefz)).toBe(normalizeArabic(simple));
  });

  it('splits into words and collapses spaces', () => {
    expect(normalizeWords('  فَتَبَارَكَ   ٱللَّهُ ')).toEqual(['فتبارك', 'الله']);
    expect(normalizeWords('')).toEqual([]);
  });
});
