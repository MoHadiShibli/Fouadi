// How a goal is worded: its range as Arabic names it, and its amounts.

import { describe, expect, it, vi } from 'vitest';

import { juzSpan } from '@/quran/divisions';
import { surahSpan } from '@/quran/ranges';
import { AYAH_COUNT, ordinalOf } from '@/quran/reference';

import {
  amountLabel,
  amountObject,
  hoursOf,
  isWholeQuran,
  rangeLabel,
  rangePhrase,
} from './labels';

// The app's Arabic strings, with their {{names}} filled in; plural keys (which need the plural
// rules) come back as their key and options.
vi.mock('@/i18n', async () => {
  const { ar } = await import('@/i18n/ar');
  const lookup = (key: string) =>
    key
      .split('.')
      .reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], ar);
  return {
    default: {
      t: (key: string, options?: Record<string, unknown>) => {
        const template = lookup(key);
        if (typeof template !== 'string') return `${key}${options ? JSON.stringify(options) : ''}`;
        return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
          String(options?.[name] ?? ''),
        );
      },
    },
    appLanguage: () => 'ar',
    appNumberStyle: () => ({ language: 'en', numerals: 'latn' }),
    formatAppNumber: (value: number) => String(value),
  };
});

describe('a range in words', () => {
  it('names the whole Qur’an, and a run of whole juz by their numbers', () => {
    const whole = [{ from: 0, to: AYAH_COUNT - 1 }];
    expect(isWholeQuran(whole)).toBe(true);
    expect(rangePhrase(whole)).toEqual({
      text: 'القرآن',
      afterOf: 'القرآن',
      gender: 'm',
      whole: true,
    });
    expect(rangeLabel(whole)).toBe('القرآن كله');
    expect(rangePhrase([juzSpan(30)])).toMatchObject({ text: 'الجزء 30', gender: 'm' });
    expect(rangePhrase([juzSpan(29), juzSpan(30)])).toMatchObject({
      text: 'الأجزاء 29–30',
      gender: 'f',
    });
  });

  it('names a surah as «سورة الملك», with its ayat where it is not whole', () => {
    expect(rangePhrase([surahSpan(67)])).toEqual({
      text: 'سورة الملك',
      afterOf: 'سورة الملك',
      gender: 'f',
      whole: true,
    });
    // Part of a surah is not whole: it takes «كلَّها», not «كاملةً».
    expect(rangePhrase([{ from: ordinalOf(67, 1), to: ordinalOf(67, 10) }]).whole).toBe(false);
    expect(rangeLabel([{ from: ordinalOf(67, 1), to: ordinalOf(67, 10) }])).toBe(
      'سورة الملك (1–10)',
    );
    expect(rangeLabel([surahSpan(112), surahSpan(113), surahSpan(114)])).toBe(
      'سور الإخلاص والفلق والناس',
    );
  });

  it('gives a longer stretch its first and last surah, and scattered ones the first two', () => {
    const stretch = rangePhrase([{ from: surahSpan(100).from, to: surahSpan(110).to }]);
    expect(stretch).toEqual({
      text: 'من سورة العاديات إلى سورة النصر',
      afterOf: 'سورة العاديات إلى سورة النصر',
      gender: 'm',
      whole: true,
    });
    expect(rangePhrase([{ from: ordinalOf(100, 5), to: surahSpan(110).to }]).whole).toBe(false);
    expect(rangeLabel([surahSpan(18), surahSpan(36), surahSpan(67), surahSpan(78)])).toBe(
      'سور الكهف ويس وغيرها',
    );
  });
});

describe('an amount in words', () => {
  it('words minutes, quarters and surahs, and the wird units as the wird does', () => {
    expect(amountLabel(15, 'minute')).toBe('units.minutes{"count":15}');
    expect(amountLabel(2, 'rub')).toBe('units.rubs{"count":2,"value":"2"}');
    expect(amountLabel(1.25, 'surah')).toBe('units.surahs{"count":1.3,"value":"1.3"}');
    expect(amountLabel(20, 'page')).toBe('units.pages{"count":20,"value":"20"}');
  });

  it('words an hour or more of whole hours in hours', () => {
    expect(hoursOf(60)).toBe(1);
    expect(hoursOf(180)).toBe(3);
    expect(hoursOf(90)).toBeNull();
    expect(hoursOf(30)).toBeNull();
    expect(amountLabel(60, 'minute')).toBe('units.hours{"count":1}');
    expect(amountLabel(90, 'minute')).toBe('units.minutes{"count":90}');
    expect(amountObject(120, 'minute')).toBe('goals.amount.hour{"count":2,"value":"2"}');
    expect(amountObject(45, 'minute')).toBe('goals.amount.minute{"count":45,"value":"45"}');
  });
});
