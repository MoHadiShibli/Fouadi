import { describe, expect, it } from 'vitest';

import { DEFAULT_PREFERENCES, sanitizePreferences } from './preferences';

describe('preferences', () => {
  it('moves a stored choice of the Hafs typeface, not a print, to the print in the app', () => {
    expect(sanitizePreferences({ mushaf: 'madinah-hafs' }).mushaf).toBe('madinah-1441');
  });

  it('writes the text in its own script, at first the chosen print’s', () => {
    expect(sanitizePreferences({}).textScript).toBe('hafs');
    expect(sanitizePreferences({ mushaf: 'indopak-16' }).textScript).toBe('indopak');
    expect(sanitizePreferences({ mushaf: 'indopak-15', textScript: 'hafs' }).textScript).toBe(
      'hafs',
    );
    expect(sanitizePreferences({ textScript: 'naskh' }).textScript).toBe('hafs');
  });

  it('keeps the text’s sizes on their steps', () => {
    expect(sanitizePreferences({}).textSize).toBe(24);
    expect(sanitizePreferences({ textSize: 33 }).textSize).toBe(32);
    expect(sanitizePreferences({ textSize: 'large' }).textSize).toBe(24);
    expect(sanitizePreferences({}).meaningScale).toBe(1);
    expect(sanitizePreferences({ meaningScale: 1.2 }).meaningScale).toBe(1.15);
    expect(sanitizePreferences({ tafsirScale: 1.45 }).tafsirScale).toBe(1.5);
    expect(sanitizePreferences({ translitScale: 'big' }).translitScale).toBe(1);
    expect(sanitizePreferences({ mushaf: 'indopak-16' }).mushaf).toBe('indopak-16');
  });

  it('writes tafsirs under each ayah only once turned on, al-Muyassar until others are chosen', () => {
    expect(sanitizePreferences({}).tafsir).toBe(false);
    expect(sanitizePreferences({ tafsir: 'yes' }).tafsir).toBe(false);
    expect(sanitizePreferences({ tafsir: true }).tafsir).toBe(true);
    expect(sanitizePreferences({}).tafsirs).toEqual(['muyassar']);
    expect(sanitizePreferences({ tafsirs: ['it:tafsir-alsaadi', 4, ''] }).tafsirs).toEqual([
      'it:tafsir-alsaadi',
    ]);
    expect(sanitizePreferences({ tafsirs: [] }).tafsirs).toEqual([]);
    // The single choice of before reads as a list of one.
    expect(sanitizePreferences({ tafsirBook: 'mukhtasar' }).tafsirs).toEqual(['mukhtasar']);
  });

  it('falls back to defaults for missing or malformed input', () => {
    for (const input of [null, undefined, 'text', 42, [], {}]) {
      expect(sanitizePreferences(input)).toEqual(DEFAULT_PREFERENCES);
    }
  });

  it('keeps valid choices and clamps numbers into range', () => {
    const result = sanitizePreferences({
      theme: 'stone',
      numerals: 'latn',
      calendar: 'gregorian',
      portion: { unit: 'juz', amount: 50 },
      reviewCycleDays: 45,
      onboarded: true,
      haptics: false,
      reminderTime: 330,
      pledgedAt: 1_760_000_000_000,
      surahSort: 'due',
      mushaf: 'indopak-16',
      tajweed: true,
      mushafView: 'text',
      translations: ['sahih-en'],
      transliteration: true,
      encouragementPerDay: 9,
      streakGuard: true,
      lite: true,
    });
    expect(result).toEqual({
      wird: DEFAULT_PREFERENCES.wird,
      theme: 'stone',
      numerals: 'latn',
      calendar: 'gregorian',
      portion: { unit: 'juz', amount: 10 },
      reviewCycleDays: 45,
      onboarded: true,
      haptics: false,
      reminderTime: 330,
      pledgedAt: 1_760_000_000_000,
      surahSort: 'due',
      mushaf: 'indopak-16',
      tajweed: true,
      mushafView: 'text',
      textScript: 'indopak',
      textSize: 24,
      translation: null,
      translations: ['sahih-en'],
      meaningScale: 1,
      tafsir: false,
      tafsirs: ['muyassar'],
      tafsirScale: 1,
      transliteration: true,
      translitScale: 1,
      wordEnglish: null,
      followRecitation: true,
      hideAyahNumbers: false,
      encouragementPerDay: 5,
      streakGuard: true,
      lite: true,
      heartStyle: 'plain',
    });
    expect(sanitizePreferences({ reviewCycleDays: 1 }).reviewCycleDays).toBe(7);
  });

  it('keeps encouragement and the streak guard off until turned on', () => {
    expect(sanitizePreferences({}).encouragementPerDay).toBe(0);
    expect(sanitizePreferences({}).streakGuard).toBe(false);
    expect(sanitizePreferences({ encouragementPerDay: 2.4 }).encouragementPerDay).toBe(2);
    expect(sanitizePreferences({ encouragementPerDay: -3 }).encouragementPerDay).toBe(0);
    expect(sanitizePreferences({ encouragementPerDay: '2' }).encouragementPerDay).toBe(0);
    expect(sanitizePreferences({ streakGuard: 'yes' }).streakGuard).toBe(false);
  });

  it('keeps the daily portion in its unit, and reads an older pages-only setting', () => {
    expect(sanitizePreferences({}).portion).toEqual({ unit: 'page', amount: 2 });
    expect(sanitizePreferences({ dailyPages: 5 }).portion).toEqual({ unit: 'page', amount: 5 });
    expect(sanitizePreferences({ portion: { unit: 'ayah', amount: 40 } }).portion).toEqual({
      unit: 'ayah',
      amount: 40,
    });
    expect(sanitizePreferences({ portion: { unit: 'ayah', amount: 0 } }).portion.amount).toBe(1);
    expect(sanitizePreferences({ portion: { unit: 'week', amount: 3 } }).portion).toEqual({
      unit: 'page',
      amount: 2,
    });
  });

  it('lists the surahs in mushaf order until the learner chooses another', () => {
    expect(sanitizePreferences({}).surahSort).toBe('mushaf');
    expect(sanitizePreferences({ surahSort: 'alphabetical' }).surahSort).toBe('mushaf');
    expect(sanitizePreferences({ surahSort: 'weakest' }).surahSort).toBe('weakest');
  });

  it('opens the 1441 Madinah print, page by page and without tajweed, until the learner chooses', () => {
    expect(sanitizePreferences({}).mushaf).toBe('madinah-1441');
    expect(sanitizePreferences({ mushaf: 'warsh' }).mushaf).toBe('madinah-1441');
    expect(sanitizePreferences({ mushaf: 'madinah-1405' }).mushaf).toBe('madinah-1405');
    expect(sanitizePreferences({ mushaf: 'madinah-1421' }).mushaf).toBe('madinah-1421');
    expect(sanitizePreferences({}).tajweed).toBe(false);
    expect(sanitizePreferences({ tajweed: 'yes' }).tajweed).toBe(false);
    expect(sanitizePreferences({ tajweed: true }).tajweed).toBe(true);
    expect(sanitizePreferences({}).mushafView).toBe('page');
    expect(sanitizePreferences({ mushafView: 'scroll' }).mushafView).toBe('page');
    expect(sanitizePreferences({ mushafView: 'text' }).mushafView).toBe('text');
    // The translation view became the text with what is written under each ayah.
    expect(sanitizePreferences({ mushafView: 'translation' }).mushafView).toBe('text');
  });

  it('leaves the translations and transliteration to the language until the learner chooses', () => {
    expect(sanitizePreferences({}).translation).toBeNull();
    expect(sanitizePreferences({ translation: false }).translation).toBe(false);
    expect(sanitizePreferences({ translation: 1 }).translation).toBeNull();
    expect(sanitizePreferences({}).translations).toBeNull();
    expect(sanitizePreferences({}).transliteration).toBeNull();
    expect(
      sanitizePreferences({ translations: ['sahih-en', 3, 'qe:urdu_junagarhi'] }).translations,
    ).toEqual(['sahih-en', 'qe:urdu_junagarhi']);
    expect(sanitizePreferences({ translations: 'sahih-en' }).translations).toBeNull();
    expect(sanitizePreferences({ translations: [] }).translations).toEqual([]);
    expect(sanitizePreferences({ transliteration: false }).transliteration).toBe(false);
    expect(sanitizePreferences({ transliteration: 'yes' }).transliteration).toBeNull();
  });

  it('lets the page follow the recitation unless the reader turns it off', () => {
    expect(sanitizePreferences({}).followRecitation).toBe(true);
    expect(sanitizePreferences({ followRecitation: false }).followRecitation).toBe(false);
    expect(sanitizePreferences({ followRecitation: 'no' }).followRecitation).toBe(true);
    expect(sanitizePreferences({}).hideAyahNumbers).toBe(false);
    expect(sanitizePreferences({ hideAyahNumbers: true }).hideAyahNumbers).toBe(true);
    expect(sanitizePreferences({ hideAyahNumbers: 'yes' }).hideAyahNumbers).toBe(false);
  });

  it('leaves the word card’s English to the language until the reader chooses', () => {
    expect(sanitizePreferences({}).wordEnglish).toBeNull();
    expect(sanitizePreferences({ wordEnglish: true }).wordEnglish).toBe(true);
    expect(sanitizePreferences({ wordEnglish: false }).wordEnglish).toBe(false);
    expect(sanitizePreferences({ wordEnglish: 'on' }).wordEnglish).toBeNull();
  });

  it('has no pledge until one was made', () => {
    expect(sanitizePreferences({}).pledgedAt).toBeNull();
    for (const bad of [0, -5, 'today', NaN, Infinity]) {
      expect(sanitizePreferences({ pledgedAt: bad }).pledgedAt).toBeNull();
    }
  });

  it('keeps haptics on unless they were turned off, and the reminder off unless it is a time', () => {
    expect(sanitizePreferences({}).haptics).toBe(true);
    expect(sanitizePreferences({ haptics: 'no' }).haptics).toBe(true);
    expect(sanitizePreferences({ haptics: false }).haptics).toBe(false);
    expect(sanitizePreferences({}).reminderTime).toBeNull();
    for (const bad of [-1, 1440, 12.5, '600', NaN, undefined]) {
      expect(sanitizePreferences({ reminderTime: bad }).reminderTime).toBeNull();
    }
    expect(sanitizePreferences({ reminderTime: 0 }).reminderTime).toBe(0);
    expect(sanitizePreferences({ reminderTime: 1439 }).reminderTime).toBe(1439);
  });

  it('reads the look from choices saved before there were only Wood and Stone', () => {
    // an early dark theme's name with a light or dark mode
    expect(sanitizePreferences({ theme: 'inlay', mode: 'dark' }).theme).toBe('wood');
    expect(sanitizePreferences({ theme: 'quiet', mode: 'light' }).theme).toBe('stone');
    expect(sanitizePreferences({ theme: 'illuminated', mode: 'system' }).theme).toBe('system');
    // before themes existed, the mode was saved as the theme
    expect(sanitizePreferences({ theme: 'dark' }).theme).toBe('wood');
    expect(sanitizePreferences({ theme: 'light' }).theme).toBe('stone');
    expect(sanitizePreferences({ theme: 'system' }).theme).toBe('system');
    // once saved under its own name, the look wins, and the old mode is not kept
    const result = sanitizePreferences({ theme: 'stone', mode: 'dark' });
    expect(result.theme).toBe('stone');
    expect('mode' in result).toBe(false);
  });

  it('dresses the heart in nothing until the learner chooses a style', () => {
    expect(DEFAULT_PREFERENCES.heartStyle).toBe('plain');
    expect(sanitizePreferences({ heartStyle: 'jasmine' }).heartStyle).toBe('jasmine');
    expect(sanitizePreferences({ heartStyle: 'roses' }).heartStyle).toBe('plain');
  });

  it('keeps Lite mode off unless it was turned on', () => {
    expect(DEFAULT_PREFERENCES.lite).toBe(false);
    expect(sanitizePreferences({ lite: true }).lite).toBe(true);
    expect(sanitizePreferences({ lite: 'yes' }).lite).toBe(false);
    expect(sanitizePreferences({ lite: 1 }).lite).toBe(false);
  });

  it('ignores unknown values instead of trusting them', () => {
    const result = sanitizePreferences({
      theme: 'neon',
      mode: 'dim',
      dailyPages: '5',
      reviewCycleDays: null,
    });
    expect(result.theme).toBe('system');
    expect(result.portion).toEqual(DEFAULT_PREFERENCES.portion);
    expect(result.reviewCycleDays).toBe(DEFAULT_PREFERENCES.reviewCycleDays);
  });
});

describe('the wird plan', () => {
  it('starts with memorization and review together, every day alike', () => {
    const { wird } = DEFAULT_PREFERENCES;
    expect(wird.apart).toBe(false);
    expect(wird.days).toBe(false);
    expect(wird.week).toHaveLength(7);
    expect(wird.week.every((day) => day.review.amount > 0)).toBe(true);
  });

  it('keeps a valid plan as it is', () => {
    const wird = {
      apart: true,
      memorize: { unit: 'ayah', amount: 5 },
      review: { unit: 'page', amount: 2 },
      days: true,
      week: Array.from({ length: 7 }, (_, k) => ({
        memorize: k === 5 ? null : { unit: 'ayah', amount: 3 },
        review: { unit: 'page', amount: 1 + k },
      })),
    };
    expect(sanitizePreferences({ wird }).wird).toEqual(wird);
  });

  it("repairs a plan it cannot read: a day without review takes the plan's, seven days always", () => {
    const wird = sanitizePreferences({
      wird: { apart: 'yes', memorize: { unit: 'line', amount: 3 }, week: [{ memorize: null }] },
    }).wird;
    expect(wird.apart).toBe(false);
    expect(wird.memorize).toEqual(DEFAULT_PREFERENCES.wird.memorize);
    expect(wird.week).toHaveLength(7);
    expect(wird.week[0]).toEqual({ memorize: null, review: wird.review });
  });
});
