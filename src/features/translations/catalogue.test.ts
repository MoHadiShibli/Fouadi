import { describe, expect, it } from 'vitest';

import {
  byLanguage,
  isNewer,
  parseCatalogue,
  sanitizeInstalled,
  titleParts,
  updatesFor,
} from './catalogue';

const sample = {
  translations: [
    {
      key: 'english_saheeh',
      direction: 'ltr',
      language_iso_code: 'en',
      version: '1.1.2',
      last_update: 1750772247,
      title: 'English Translation - Noor International Center',
      description: 'Issued by Noor International Center.',
      database_uncompressed_url: 'https://quranenc.com/downloads/sqlite/english_saheeh.sqlite',
    },
    {
      key: 'urdu_junagarhi',
      direction: 'rtl',
      language_iso_code: 'ur',
      version: '1.0.4',
      last_update: 1700000000,
      title: 'Urdu Translation - Muhammad Junagarhi',
      description: '',
      database_uncompressed_url: 'https://quranenc.com/downloads/sqlite/urdu_junagarhi.sqlite',
    },
    { key: 'broken', version: '1' },
    {
      key: 'english_rwwad',
      direction: 'ltr',
      language_iso_code: 'en',
      version: '1.0.21',
      last_update: 1794213356,
      title: 'English Translation - Rowwad Translation Center',
      description: '',
      database_uncompressed_url: 'http://example.com/not-quranenc.sqlite',
    },
  ],
};

describe('parseCatalogue', () => {
  it('keeps complete entries served from QuranEnc over https', () => {
    const entries = parseCatalogue(sample);
    expect(entries.map((entry) => entry.key)).toEqual(['english_saheeh', 'urdu_junagarhi']);
    expect(entries[1]).toMatchObject({ language: 'ur', direction: 'rtl', version: '1.0.4' });
  });

  it('accepts nothing it cannot read', () => {
    expect(parseCatalogue(null)).toEqual([]);
    expect(parseCatalogue({ translations: 'x' })).toEqual([]);
  });
});

describe('byLanguage', () => {
  it('groups entries by language, the reader’s first', () => {
    const groups = byLanguage(parseCatalogue(sample), 'ur');
    expect(groups.map((group) => group.language)).toEqual(['ur', 'en']);
  });
});

describe('isNewer', () => {
  it('compares versions part by part', () => {
    expect(isNewer('1.0.21', '1.0.4')).toBe(true);
    expect(isNewer('1.1', '1.1.0')).toBe(false);
    expect(isNewer('1.0.4', '1.0.21')).toBe(false);
  });
});

describe('updatesFor', () => {
  it('lists downloaded translations QuranEnc has a newer version of', () => {
    const entries = parseCatalogue(sample);
    expect(
      updatesFor(entries, [
        { key: 'english_saheeh', version: '1.1.1' },
        { key: 'urdu_junagarhi', version: '1.0.4' },
        { key: 'gone', version: '1.0.0' },
      ]),
    ).toEqual(['english_saheeh']);
  });
});

describe('sanitizeInstalled', () => {
  it('keeps the readable records of downloaded translations', () => {
    expect(
      sanitizeInstalled([
        {
          key: 'urdu_junagarhi',
          title: 'Urdu',
          language: 'ur',
          direction: 'rtl',
          version: '1.0.4',
        },
        { key: 'broken' },
        'x',
      ]),
    ).toEqual([
      { key: 'urdu_junagarhi', title: 'Urdu', language: 'ur', direction: 'rtl', version: '1.0.4' },
    ]);
    expect(sanitizeInstalled(null)).toEqual([]);
  });
});

describe('titleParts', () => {
  it('splits QuranEnc’s title into its language and its translator', () => {
    expect(titleParts('الترجمة الفرنسية - رشيد معاش')).toEqual({
      language: 'الترجمة الفرنسية',
      translator: 'رشيد معاش',
    });
    expect(titleParts('Urdu Translation - Muhammad Junagarhi')).toEqual({
      language: 'Urdu Translation',
      translator: 'Muhammad Junagarhi',
    });
    expect(titleParts('Something')).toEqual({ language: 'Something', translator: 'Something' });
  });
});
