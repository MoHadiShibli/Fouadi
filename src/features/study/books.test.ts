import { describe, expect, it } from 'vitest';

import {
  booksUnderAyah,
  isDownload,
  isTafsir,
  readingOf,
  shownTranslations,
  showsTranslation,
  showsTransliteration,
  type UnderAyah,
} from './books';

const available = new Set([
  'sahih-en',
  'mukhtasar-en',
  'qe:urdu_junagarhi',
  'muyassar',
  'mukhtasar',
  'it:tafsir-alsaadi',
]);

/** What is written under each ayah when the learner has chosen nothing. */
const unset: UnderAyah = {
  translation: null,
  translations: null,
  tafsir: false,
  tafsirs: ['muyassar'],
  transliteration: null,
};

describe('booksUnderAyah', () => {
  it('writes the chosen translations, then the chosen tafsirs', () => {
    expect(booksUnderAyah(unset, 'ar', available)).toEqual([]);
    expect(booksUnderAyah(unset, 'en', available)).toEqual(['sahih-en']);
    expect(
      booksUnderAyah(
        { ...unset, translation: true, translations: ['qe:urdu_junagarhi'], tafsir: true },
        'ar',
        available,
      ),
    ).toEqual(['qe:urdu_junagarhi', 'muyassar']);
    expect(
      booksUnderAyah(
        { ...unset, translation: false, tafsir: true, tafsirs: ['it:tafsir-alsaadi', 'mukhtasar'] },
        'en',
        available,
      ),
    ).toEqual(['it:tafsir-alsaadi', 'mukhtasar']);
  });

  it('leaves out a tafsir no longer on the device', () => {
    expect(
      booksUnderAyah({ ...unset, tafsir: true, tafsirs: ['it:tafsir-altabari'] }, 'ar', available),
    ).toEqual([]);
  });
});

describe('isTafsir', () => {
  it('tells the tafsirs from the translations', () => {
    expect(isTafsir('muyassar')).toBe(true);
    expect(isTafsir('it:tafsir-ibn-katheer')).toBe(true);
    expect(isTafsir('mukhtasar-en')).toBe(false);
    expect(isTafsir('qe:english_saheeh')).toBe(false);
  });
});

describe('readingOf', () => {
  it('keeps the pages, whatever is chosen for the text', () => {
    expect(readingOf({ ...unset, tafsir: true, mushafView: 'page' }, 'ar', available)).toBe('page');
  });

  it('lets the text flow as one until something is written under each ayah', () => {
    expect(readingOf({ ...unset, mushafView: 'text' }, 'ar', available)).toBe('flow');
    expect(readingOf({ ...unset, mushafView: 'text', tafsir: true }, 'ar', available)).toBe('ayat');
    expect(
      readingOf({ ...unset, mushafView: 'text', transliteration: true }, 'ar', available),
    ).toBe('ayat');
    // In English a translation and the transliteration show until turned off.
    expect(readingOf({ ...unset, mushafView: 'text' }, 'en', available)).toBe('ayat');
    expect(
      readingOf(
        { ...unset, mushafView: 'text', translation: false, transliteration: false },
        'en',
        available,
      ),
    ).toBe('flow');
  });

  it('lets the text flow when the translation is on but none is on the device', () => {
    expect(
      readingOf(
        { ...unset, mushafView: 'text', translation: true, translations: ['qe:gone'] },
        'ar',
        available,
      ),
    ).toBe('flow');
  });
});

describe('showsTranslation', () => {
  it('follows the language until chosen', () => {
    expect(showsTranslation(null, 'en')).toBe(true);
    expect(showsTranslation(null, 'ar')).toBe(false);
    expect(showsTranslation(true, 'ar')).toBe(true);
    expect(showsTranslation(false, 'en')).toBe(false);
  });
});

describe('shownTranslations', () => {
  it('shows Saheeh International in English and none in Arabic until the learner chooses', () => {
    expect(shownTranslations(null, 'en', available)).toEqual(['sahih-en']);
    expect(shownTranslations(null, 'ar', available)).toEqual([]);
  });

  it('keeps the learner’s choice and order, without books no longer on the device', () => {
    expect(
      shownTranslations(['qe:urdu_junagarhi', 'qe:gone', 'sahih-en'], 'ar', available),
    ).toEqual(['qe:urdu_junagarhi', 'sahih-en']);
    expect(shownTranslations([], 'en', available)).toEqual([]);
  });
});

describe('showsTransliteration', () => {
  it('follows the language until chosen', () => {
    expect(showsTransliteration(null, 'en')).toBe(true);
    expect(showsTransliteration(null, 'ar')).toBe(false);
    expect(showsTransliteration(true, 'ar')).toBe(true);
    expect(showsTransliteration(false, 'en')).toBe(false);
  });
});

describe('isDownload', () => {
  it('tells a downloaded translation from a bundled book', () => {
    expect(isDownload('qe:english_saheeh')).toBe(true);
    expect(isDownload('sahih-en')).toBe(false);
  });
});
