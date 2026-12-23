import { describe, expect, it } from 'vitest';

import { mapRules, mapVerseRules, parseRules, parseVerseRules } from './tajweed';
import { glyphColors } from '../../src/quran/mushaf/glyphColors';
import { isTajweedRule, type TajweedSpan } from '../../src/quran/mushaf/tajweed';

describe('reading quran.com’s tajweed markup', () => {
  it('takes the text out and keeps where each rule starts and ends', () => {
    expect(
      parseRules('<rule class=ham_wasl>ٱ</rule>لۡكِتَ<rule class=madda_normal>ـٰ</rule>بُ'),
    ).toEqual({
      text: 'ٱلۡكِتَـٰبُ',
      spans: [
        [0, 1, 'ham_wasl'],
        [7, 9, 'madda_normal'],
      ],
    });
    expect(parseRules('بِسۡمِ')).toEqual({ text: 'بِسۡمِ', spans: [] });
  });

  it('reads a rule nested in another, and drops the drawing hints that are not rules', () => {
    expect(
      parseRules('ذ<rule class=madda_normal><rule class=custom-alef-maksora>ٰ</rule></rule>لِكَ'),
    ).toEqual({ text: 'ذٰلِكَ', spans: [[1, 2, 'madda_normal']] });
  });

  it('refuses markup it does not understand', () => {
    expect(() => parseRules('<rule class=ghunnah>نّ')).toThrow();
    expect(() => parseRules('<span class=end>٢</span>')).toThrow();
  });
});

describe('carrying the rules over to another spelling of the word', () => {
  const colours = (markup: string, target: string) =>
    mapRules(parseRules(markup), target)?.map(([start, end, rule]) => [
      target.slice(start, end),
      rule,
    ]);
  it('keeps spans as they are when the spelling is the same', () => {
    const source = parseRules('هُ<rule class=idgham_wo_ghunnah>دٗى</rule>');
    expect(mapRules(source, 'هُدٗى')).toEqual([[2, 5, 'idgham_wo_ghunnah']]);
  });

  it('colours the same letters, whatever marks each spelling gives them', () => {
    // quran.com writes تنوين فتح (U+064B) where the mushaf writes U+0657.
    const source = parseRules('هُ<rule class=idgham_wo_ghunnah>دًى</rule>');
    expect(mapRules(source, 'هُدٗى')).toEqual([[2, 5, 'idgham_wo_ghunnah']]);
  });

  it('moves a mark written on a tatweel onto the letter that carries it in the mushaf', () => {
    // The madd sits on «ـٰ» in the markup and on the dagger alef after «تَ» in the mushaf.
    const source = parseRules('ٱلۡكِتَ<rule class=madda_normal>ـٰ</rule>بُ');
    expect(mapRules(source, 'ٱلۡكِتَٰبُ')).toEqual([[7, 8, 'madda_normal']]);
  });

  it('skips the joiners the markup adds before a pause mark', () => {
    const source = parseRules('رَيۡبَ‌ۛ');
    expect(mapRules(source, 'رَيۡبَۛ')).toEqual([]);
    const ruled = parseRules('<rule class=qalaqah>بَ</rule>‌ۛ');
    expect(mapRules(ruled, 'بَۛ')).toEqual([[0, 2, 'qalaqah']]);
  });

  it('takes a final yaa written with or without its dots as the same letter', () => {
    // quran.com writes «ٱلَّذِى» where the Hafs mushaf writes «ٱلَّذِي».
    const source = parseRules('<rule class=ham_wasl>ٱ</rule>لَّذِى');
    expect(mapRules(source, 'ٱلَّذِي')).toEqual([[0, 1, 'ham_wasl']]);
  });

  it('carries rules over to the IndoPak spelling, letter forms aside', () => {
    // ٱ is written ا, and ي is written ی (U+06CC).
    const wasl = parseRules('<rule class=ham_wasl>ٱ</rule>للَّهِ');
    expect(mapRules(wasl, 'اللّٰهِ')).toEqual([[0, 1, 'ham_wasl']]);
    const madd = parseRules('ٱلرَّح<rule class=madda_permissible>ِي</rule>مِ');
    expect(mapRules(madd, 'الرَّحِیْمِ')).toEqual([[6, 8, 'madda_permissible']]);
  });

  it('reads hamza seats and pause marks the IndoPak way', () => {
    // «إِنَّ» is written «اِنَّ»; a pause mark follows some words after a space.
    const ghunnah = parseRules('إِ<rule class=ghunnah>نَّ</rule>');
    expect(mapRules(ghunnah, 'اِنَّ')).toEqual([[2, 5, 'ghunnah']]);
    const idgham = parseRules('مَّرَ<rule class=idgham_wo_ghunnah>ضٌ</rule>');
    expect(mapRules(idgham, 'مَّرَضٌ ۙ')).toEqual([[5, 7, 'idgham_wo_ghunnah']]);
  });

  it('moves a madd on a dagger alef to the full alef another spelling writes', () => {
    // «صِرٰطَ» in the markup, «صِرَاطَ» in IndoPak.
    const source = parseRules('صِر<rule class=madda_normal>ٰ</rule>طَ');
    expect(mapRules(source, 'صِرَاطَ')).toEqual([[4, 5, 'madda_normal']]);
  });

  // Words as the markup spells them and as the two IndoPak prints do (2:17, 2:22, 2:26, 4:105,
  // 55:13).
  it('carries small waw, yaa and madd signs to the equivalent IndoPak marks', () => {
    expect(colours('حَوۡلَهُ<rule class=madda_normal>ۥ</rule>', 'حَوْلَهٗ')).toEqual([
      ['ٗ', 'madda_normal'],
    ]);
    expect(colours('بِه<rule class=madda_normal>ِۦ</rule>', 'بِهٖ')).toEqual([
      ['ٖ', 'madda_normal'],
    ]);
    expect(colours('بِه<rule class=madda_obligatory_monfasel>ِۦٓ</rule>', 'بِهٖۤ')).toEqual([
      ['ٖۤ', 'madda_obligatory_monfasel'],
    ]);
  });

  it('recognizes the custom maqsura seat and a full alef written as a dagger alef', () => {
    expect(colours('أَرَ<rule class=madda_normal>ٮٰ</rule>كَ', 'أَرَىٰكَ')).toEqual([
      ['ىٰ', 'madda_normal'],
    ]);
    expect(colours('تُكَذِّب<rule class=madda_permissible>َا</rule>نِ', 'تُكَذِّبٰنِ')).toEqual([
      ['ٰ', 'madda_permissible'],
    ]);
  });

  it('keeps the initial alef encoded as an IndoPak private-use glyph', () => {
    expect(colours('<rule class=ham_wasl>ٱ</rule>لۡوَصِيَّةُ', '\uf61fلْوَصِیَّةُ')).toEqual([
      ['\uf61f', 'ham_wasl'],
    ]);
  });

  it('aligns word ligatures without colouring their mixed outlines as one letter', () => {
    // Their coloured outlines come from indopak_tajweed_font.py; regular
    // letters before the ligature still need their own sourced rule spans.
    expect(
      colours(
        'وَ<rule class=ham_wasl>ٱ</rule>لۡأُ<rule class=ikhafa>نث</rule>َىٰ',
        'وَالْاُ\uf664',
      ),
    ).toEqual([['ا', 'ham_wasl']]);
    expect(
      colours(
        'وَ<rule class=ham_wasl>ٱ</rule>لَّ<rule class=madda_obligatory>ــٰٓ</rule>ــِٔى',
        'وَا\uf667',
      ),
    ).toEqual([['ا', 'ham_wasl']]);
    expect(colours('<rule class=ikhafa>ث</rule>ُلُثَىِ', '\uf666')).toEqual([]);
  });

  it('gives an explicitly coloured mark priority over the surrounding letter', () => {
    // 26:14: the iqlab on the body and ikhafa on its tanween must not overlap.
    expect(colours('ذَ<rule class=iqlab>نۢب</rule><rule class=ikhafa>ٌ</rule>', 'ذَنۢبٞ')).toEqual([
      ['نۢب', 'iqlab'],
      ['ٞ', 'ikhafa'],
    ]);
    expect(
      colours('<rule class=ikhafa>ق</rule>َ<rule class=madda_normal>ـٰ</rule>تَلَ', 'قَٰتَلَ'),
    ).toEqual([
      ['ق', 'ikhafa'],
      ['ٰ', 'madda_normal'],
    ]);
  });

  it('keeps a vowel outside the source rule in ink, even on the same letter', () => {
    // The full-verse source's ghunnah tag in 2:6 stops before the fatha.
    expect(colours('إِ<rule class=ghunnah>نّ</rule>َ', 'إِنَّ')).toEqual([['نّ', 'ghunnah']]);
  });

  it('keeps a coloured precomposed hamza seat together when another spelling decomposes it', () => {
    expect(colours('<rule class=iqlab>إ</rule>ِ', 'إِ')).toEqual([['إ', 'iqlab']]);
  });

  it('preserves a precomposed source alef-madd’s own components without colouring extra vowels', () => {
    const source = parseRules('<rule class=madda_obligatory>آ</rule>');
    expect(mapRules(source, 'آ')).toEqual([[0, 2, 'madda_obligatory']]);
    expect(mapRules(source, 'آَ')).toEqual([
      [0, 1, 'madda_obligatory'],
      [2, 3, 'madda_obligatory'],
    ]);
  });

  it('keeps a nested silent letter separate from the madd above it', () => {
    // 2:278, full-verse markup: the silent waw is nested inside the madd span.
    expect(
      colours(
        'رِّبَ<rule class=madda_obligatory_monfasel><rule class=slnt>و</rule>ٰٓاۡ</rule>',
        'رِّبَوٰٓاْ',
      ),
    ).toEqual([
      ['و', 'slnt'],
      ['ٰٓاْ', 'madda_obligatory_monfasel'],
    ]);
  });

  it('gives up on a word whose letters differ', () => {
    expect(mapRules(parseRules('<rule class=ghunnah>نّ</rule>ا'), 'مَا')).toBeNull();
  });
});

describe('mapping a sourced full verse onto the layout’s own words', () => {
  it('removes only the sourced end-number wrapper and understands verse tags', () => {
    expect(
      parseVerseRules('بِه<tajweed class=madda_normal>ِۦ</tajweed> <span class=end>٢</span>'),
    ).toEqual({ text: 'بِهِۦ', spans: [[3, 5, 'madda_normal']] });
    expect(() => parseVerseRules('<span class=unknown>٢</span>')).toThrow();
  });

  it('maps the full-verse special alef to the print’s dagger alef', () => {
    const source = parseVerseRules('ذ<tajweed class=madda_normal>َٲ</tajweed>لِكَ');
    expect(mapVerseRules(source, ['ذَٰلِكَ'])).toEqual([[[1, 3, 'madda_normal']]]);
    expect(mapVerseRules(source, ['ذٰلِكَ'])).toEqual([[[1, 2, 'madda_normal']]]);
  });

  it('retains the letters around the known broken tag in the source’s 32:3', () => {
    expect(parseVerseRules('<tajweed class=ham_wasl>ٱ</tajweed>فْتَرَ>ٮٰ</tajweed>هُ')).toEqual({
      text: 'ٱفْتَرَٮٰهُ',
      spans: [[0, 1, 'ham_wasl']],
    });
  });

  it('combines source words without shifting annotations onto the following units', () => {
    // From 8:6, where the print writes the first two words as one unit and the markup as two.
    const source = parseVerseRules(
      'بَعْدَ مَا تَبَيَّنَ كَأَ<tajweed class=ghunnah>نّ</tajweed>َمَا يُسَاقُونَ',
    );
    const target = ['بَعۡدَ مَا', 'تَبَيَّنَ', 'كَأَنَّمَا', 'يُسَاقُونَ'];
    const mapped = mapVerseRules(source, target);
    expect(mapped.map((rules) => rules?.length)).toEqual([0, 0, 1, 0]);
    expect(mapped[2]?.map(([from, to, rule]) => [target[2]!.slice(from, to), rule])).toEqual([
      ['نّ', 'ghunnah'],
    ]);
  });
});

describe('canonical display of the sourced alef-madd annotations', () => {
  it.each([
    ['2:6', 'سَو<tajweed class=madda_obligatory>َا</tajweed>ٓءٌ', 'madda_obligatory'],
    [
      '1:7',
      '<tajweed class=ham_wasl>ٱ</tajweed><tajweed class=laam_shamsiyah>ل</tajweed>ضّ' +
        '<tajweed class=madda_necessary>َا</tajweed>ٓلّ' +
        '<tajweed class=madda_permissible>ِي</tajweed>نَ',
      'madda_necessary',
    ],
  ])(
    'keeps %s literal source bounds while rendering the composing madd with its alef',
    (_key, markup, expected) => {
      // Each fragment is one word, in the markup's own spelling.
      const source = parseVerseRules(markup!);
      const text = source.text;
      const spans: TajweedSpan[] = mapRules(source, text)!.map(([start, end, rule]) => {
        if (!isTajweedRule(rule)) throw new Error(`Unknown sourced rule ${rule}`);
        return [start, end, rule];
      });
      const mark = text.indexOf('ٓ');
      expect(spans.some(([start, end]) => mark >= start && mark < end)).toBe(false);
      const selected = glyphColors(text, spans, [{ glyph: 1, cluster: (mark - 1) * 2 }], {
        unitsPerEm: 2048,
        glyphs: {
          1: {
            text: 'آ',
            parts: [
              { source: [0], path: 'original-alef' },
              { source: [1], path: 'original-madd' },
            ],
          },
        },
      });
      expect(selected[0]!.parts).toEqual([expected, expected]);
      expect(selected[0]!.unresolved).toBe(false);
    },
  );
});
