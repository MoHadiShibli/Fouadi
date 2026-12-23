import { describe, expect, it } from 'vitest';

import { alignWords, splitFootnotes, splitLongFootnotes } from './text';

describe('a source text with its footnotes', () => {
  it('moves each ¬…¥ footnote out and leaves a numbered mark', () => {
    const source =
      'قال تعالى: {وَالضُّحَى} [الضحى: 1].\r\n316 - عن جندب قال: اشتكى رسول الله. واللفظ للبخاري ¬أخرجه البخاري برقم: 4950.¥.\r\n317 - عن آخر ¬ أخرجه مسلم برقم: 1797 ¥';
    expect(splitFootnotes(source)).toEqual({
      body: 'قال تعالى: {وَالضُّحَى} [الضحى: 1].\n316 - عن جندب قال: اشتكى رسول الله. واللفظ للبخاري ⟦1⟧.\n317 - عن آخر ⟦2⟧',
      notes: ['أخرجه البخاري برقم: 4950.', 'أخرجه مسلم برقم: 1797'],
    });
  });

  it('leaves a text without footnotes alone, trimmed', () => {
    expect(splitFootnotes('  نص\r\n\r\n\r\nآخر \n')).toEqual({ body: 'نص\n\nآخر', notes: [] });
  });

  it('refuses a footnote that never closes or one inside another', () => {
    expect(() => splitFootnotes('نص ¬حاشية')).toThrow();
    expect(() => splitFootnotes('نص ¬حاشية ¬أخرى¥ ¥')).toThrow();
    expect(() => splitFootnotes('نص ¥')).toThrow();
  });
});

describe('a long source text that may be cut off or slightly malformed', () => {
  it('reads a well-formed text as splitFootnotes does', () => {
    expect(splitLongFootnotes('نص ¬حاشية¥')).toEqual({
      body: 'نص ⟦1⟧',
      notes: ['حاشية'],
      cut: false,
    });
  });

  it('takes a footnote mark inside a footnote as part of it', () => {
    expect(splitLongFootnotes('نص ¬أ ¬ب¥ آخر')).toEqual({
      body: 'نص ⟦1⟧ آخر',
      notes: ['أ ¬ب'],
      cut: false,
    });
  });

  it('ends a text cut off inside a footnote where that footnote began, and says so', () => {
    expect(splitLongFootnotes('نص ¬حاشية¥ ثم ¬مقطوع')).toEqual({
      body: 'نص ⟦1⟧ ثم',
      notes: ['حاشية'],
      cut: true,
    });
  });

  it('still refuses a footnote that closes without opening', () => {
    expect(() => splitLongFootnotes('نص ¥')).toThrow();
  });
});

describe('lining one word list up with another', () => {
  it('pairs words one to one when the counts agree', () => {
    expect(alignWords(['تَبَـٰرَكَ', 'ٱلَّذِى'], ['تَبَٰرَكَ', 'ٱلَّذِي'])).toEqual([[0], [1]]);
  });

  it('gives a joined unit both words, and split units the one word they share', () => {
    // 2:181: quran.com draws «بَعْدَ مَا» as one unit.
    expect(
      alignWords(
        ['بَدَّلَهُۥ', 'بَعْدَ مَا', 'سَمِعَهُۥ'],
        ['بَدَّلَهُ', 'بَعْدَ', 'مَا', 'سَمِعَهُ'],
      ),
    ).toEqual([[0], [1, 2], [3]]);
    // 15:7: the other source writes «لَّوْمَا» as one word.
    expect(alignWords(['لَّوْ', 'مَا', 'تَأْتِينَا'], ['لَّوْمَا', 'تَأْتِينَا'])).toEqual([
      [0],
      [0],
      [1],
    ]);
  });

  it('refuses lists that do not spell the same letters', () => {
    expect(() => alignWords(['قل', 'هو'], ['قل', 'هو', 'الله'])).toThrow();
  });
});
