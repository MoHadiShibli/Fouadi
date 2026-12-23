// Wherever the interface names the Prophet, ﷺ follows. The encouragement's narrations, titles and
// English are quoted as hadeethenc.com gives them and are never changed; their own test,
// encouragement.test.ts, holds each to its fetched record character for character. Where a
// narration is shown, its honorific formulas are shown as their symbols (to shorten the texts):
// ./honorifics.

import { describe, expect, it } from 'vitest';

import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

import { ENCOURAGEMENT } from './encouragement';
import * as hadith from './hadith';
import { HONORIFIC_SYMBOLS, spelledOut, SYSTEM_SYMBOLS, withHonorifics } from './honorifics';

const MARKS = /[ً-ٰٟـ]/g;
const MENTION = /رسول الله|النبي(?![ء-ي])|\bthe Prophet\b|\bMessenger of (?:Allah|God)\b/gi;
const HONORIFIC =
  /^[\s'’s]{0,3}\(?(?:ﷺ|صلى الله عليه وسلم|peace be upon him|may Allah['’]s peace and blessings be upon him)/i;

/** The mentions of the Prophet in a text that no honorific follows. */
function unhonored(text: string): string[] {
  const plain = text.replace(MARKS, '');
  return [...plain.matchAll(MENTION)]
    .filter((match) => !HONORIFIC.test(plain.slice(match.index + match[0].length)))
    .map((match) => match[0]);
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (value !== null && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

describe('honorifics', () => {
  it('notices a mention of the Prophet that ﷺ does not follow', () => {
    expect(unhonored('قال رسول الله: «...»')).toEqual(['رسول الله']);
    expect(unhonored('قَالَ رَسُولُ اللَّهِ: «...»')).toHaveLength(1);
    expect(unhonored('كان النبي يقرأ')).toHaveLength(1);
    expect(unhonored('The Prophet said:')).toHaveLength(1);
    expect(unhonored('the Messenger of Allah taught')).toHaveLength(1);
  });

  it('accepts the mention once it is honoured, and leaves other words alone', () => {
    expect(unhonored('قال رسول الله ﷺ: «...»')).toEqual([]);
    expect(unhonored('عن النبي صلى الله عليه وسلم قال')).toEqual([]);
    expect(unhonored('The Prophet ﷺ said:')).toEqual([]);
    expect(unhonored('the Prophet’s ﷺ words')).toEqual([]);
    expect(unhonored('The Prophet (ﷺ) was')).toEqual([]);
    expect(unhonored('The Prophet (may Allah’s peace and blessings be upon him) said')).toEqual([]);
    expect(unhonored('خاتم النبيين')).toEqual([]);
  });

  it('finds none in the interface or the hadith it quotes there', () => {
    for (const text of strings([ar, en, hadith])) expect(unhonored(text), text).toEqual([]);
  });

  it('names the Prophet ﷺ before his words in both languages', () => {
    expect(ar.hadith.prophetSaid).toBe('قال رسول الله ﷺ:');
    expect(en.hadith.prophetSaid).toBe('The Prophet ﷺ said:');
  });
});

describe('honorific symbols in narrations', () => {
  const S = {
    salawat: String.fromCharCode(0xfdfa),
    anhu: String.fromCharCode(0xfd41),
    anha: String.fromCharCode(0xfd42),
    anhum: String.fromCharCode(0xfd43),
    anhuma: String.fromCharCode(0xfd44),
    rahimahu: String.fromCharCode(0xfd40),
    tabaraka: String.fromCharCode(0xfd4e),
    azza: String.fromCharCode(0xfdff),
  };

  it('shows each formula as its symbol, vowelled or not', () => {
    expect(
      withHonorifics('عن أبي هريرة رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم: «…»'),
    ).toBe(`عن أبي هريرة ${S.anhu} قال: قال رسول الله ${S.salawat}: «…»`);
    expect(withHonorifics('قَالَ رَسُولُ اللهِ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ: «…»')).toBe(
      `قَالَ رَسُولُ اللهِ ${S.salawat}: «…»`,
    );
    expect(withHonorifics('فيما يرويه عن ربه عَزَّ وَجَلَّ قال')).toBe(
      `فيما يرويه عن ربه ${S.azza} قال`,
    );
    expect(withHonorifics('عن أبي عبد الرحمن السلمي رحمه الله قال')).toBe(
      `عن أبي عبد الرحمن السلمي ${S.rahimahu} قال`,
    );
    expect(withHonorifics('إن الله تبارك وتعالى يقول')).toBe(`إن الله ${S.tabaraka} يقول`);
    expect(withHonorifics('النبي صلى الله عليه و سلم قال')).toBe(`النبي ${S.salawat} قال`);
  });

  it('tells عنه, عنها, عنهما and عنهم apart, and leaves no stray vowel mark', () => {
    expect(withHonorifics('عن عثمان رضي الله عنه عن')).toBe(`عن عثمان ${S.anhu} عن`);
    expect(withHonorifics('عَنْ عَائِشَةَ رضي الله عنها قَالَتْ')).toBe(
      `عَنْ عَائِشَةَ ${S.anha} قَالَتْ`,
    );
    expect(withHonorifics('عَنِ ابْنِ عُمَرَ رَضِيَ اللَّهُ عَنْهُمَا أَنَّ')).toBe(
      `عَنِ ابْنِ عُمَرَ ${S.anhuma} أَنَّ`,
    );
    expect(withHonorifics('أن الصحابة رضي الله عنهم كانوا')).toBe(`أن الصحابة ${S.anhum} كانوا`);
    expect(withHonorifics('عن عمر رَضِيَ اللَّهُ عَنْهُ قال')).toBe(`عن عمر ${S.anhu} قال`);
  });

  it('drops the dashes or brackets that set a formula apart, and only a pair', () => {
    expect(withHonorifics('عن البراء بن عازب –رضي الله عنهما- قال')).toBe(
      `عن البراء بن عازب ${S.anhuma} قال`,
    );
    expect(withHonorifics('حديث أنس -رضي الله عنه- رواه البخاري')).toBe(
      `حديث أنس ${S.anhu} رواه البخاري`,
    );
    expect(withHonorifics('النبي (صلى الله عليه وسلم) قال')).toBe(`النبي ${S.salawat} قال`);
    expect(withHonorifics('قال - صلى الله عليه وسلم')).toBe(`قال - ${S.salawat}`);
    // A dash touching the word before it still leaves the two apart.
    expect(withHonorifics('حنظلة الكاتب- رضي الله عنه- أحد كتاب')).toBe(
      `حنظلة الكاتب ${S.anhu} أحد كتاب`,
    );
  });

  it('keeps the words quoted in «» as they are', () => {
    const words = '«لَا يَزَالُ لِسَانُكَ رَطْبًا مِنْ ذِكْرِ اللَّهِ عَزَّ وَجَلَّ».';
    expect(withHonorifics(`عن عبد الله بن بسر رضي الله عنه قال: ${words}`)).toBe(
      `عن عبد الله بن بسر ${S.anhu} قال: ${words}`,
    );
  });

  it('leaves alone what has no symbol, and statements that only look like formulas', () => {
    for (const text of [
      'يقول الله تعالى: أنا مع عبدي',
      'ذِكْرُ اللهِ تَعَالَى',
      'رضي الله عنهم ورضوا عنه',
      'لقد رضي الله عنهم',
      'وقد رضي الله عنه',
      'سبحانه وتعالى عما يشركون',
      'فذكر ﴿رَضِيَ ٱللَّهُ عَنۡهُمۡ﴾ ثم قال',
      'فقرأ {سبحانه وتعالى} ثم قال',
      'عن عمر ورضي الله عنه',
      'برضي الله عنه',
    ]) {
      expect(withHonorifics(text), text).toBe(text);
    }
  });

  // What the encouragement card shortens (ui/HadithQuote leaves its «» words whole).
  const narrations = ENCOURAGEMENT.flatMap((entry) =>
    entry.kind === 'ayah' ? [] : [entry.text, entry.title, entry.attribution],
  );
  const VOWELS = new RegExp('[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]', 'g');
  const comparable = (text: string) =>
    text
      .replace(VOWELS, '')
      .replace(/[()\-–—]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  it('says the same words in every narration the app quotes, only shorter', () => {
    for (const text of narrations) {
      expect(comparable(spelledOut(withHonorifics(text))), text).toBe(comparable(text));
    }
  });

  it('leaves no formula spelled out in them, outside the words they quote', () => {
    for (const text of narrations) {
      const outside = withHonorifics(text).replace(/«[^»]*»/g, '');
      expect(outside.replace(VOWELS, ''), text).not.toMatch(
        /صل[ىي] الله عليه و ?سلم|رض[يى] الله عنه|عز وجل|رحمه الله/,
      );
    }
  });

  it('shows only ﷺ and ﷻ where the system face draws the text', () => {
    expect(
      withHonorifics('عن عثمان رضي الله عنه عن النبي صلى الله عليه وسلم قال', SYSTEM_SYMBOLS),
    ).toBe(`عن عثمان رضي الله عنه عن النبي ${S.salawat} قال`);
  });

  it('shows only symbols the bundled face draws', () => {
    const drawn = (code: number) =>
      (code >= 0xfd40 && code <= 0xfd4f) || [0xfdfa, 0xfdfb, 0xfdfe, 0xfdff].includes(code);
    for (const shown of HONORIFIC_SYMBOLS) expect(drawn(shown.codePointAt(0)!)).toBe(true);
  });
});
