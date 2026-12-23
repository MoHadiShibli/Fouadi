import { describe, expect, it } from 'vitest';

import {
  ayahBaseOf,
  ayahFileUrl,
  estimatedBytes,
  everyAyahUrl,
  hafsRecitations,
  kbpsOf,
  sourceKey,
  sourceOfKey,
  tracksOf,
} from './catalogue';

describe('the other sources', () => {
  it('keys each source apart', () => {
    expect(sourceKey({ kind: 'itqan', id: 131 })).toBe('itqan:131');
    expect(sourceKey({ kind: 'everyayah', folder: 'Ali_Jaber_64kbps' })).toBe(
      'everyayah:Ali_Jaber_64kbps',
    );
  });

  it('names EveryAyah’s ayah files', () => {
    expect(everyAyahUrl('Ali_Jaber_64kbps', 2, 255)).toBe(
      'https://everyayah.com/data/Ali_Jaber_64kbps/002255.mp3',
    );
    expect(everyAyahUrl('Husary_128kbps', 1, 1)).toBe(
      'https://everyayah.com/data/Husary_128kbps/001001.mp3',
    );
  });
});

describe('sizes before downloading', () => {
  it('reads EveryAyah’s bitrate from its folder’s name', () => {
    expect(kbpsOf({ kind: 'everyayah', folder: 'Abdul_Basit_Murattal_192kbps' })).toBe(192);
    expect(kbpsOf({ kind: 'everyayah', folder: 'MaherAlMuaiqly128kbps' })).toBe(128);
    expect(kbpsOf({ kind: 'itqan', id: 11 })).toBe(128);
  });

  it('guesses a surah’s size from its words at the bitrate', () => {
    // 100 words at 1.4 s a word is 140 s: 128 kbps (16,000 bytes a second) for 140 s.
    expect(estimatedBytes(128, 100)).toBe(2_240_000);
  });

  it('parses a source back from its key', () => {
    expect(sourceOfKey('everyayah:Husary_128kbps')).toEqual({
      kind: 'everyayah',
      folder: 'Husary_128kbps',
    });
    expect(sourceOfKey('itqan:131')).toEqual({ kind: 'itqan', id: 131 });
    expect(sourceOfKey('mp3quran:217')).toBeNull();
  });
});

describe('ayahBaseOf and ayahFileUrl', () => {
  const sample =
    'https://storage.cms.itqan.dev/media/uploads/assets/11/recitations/28/001/ayah_001.mp3';

  it('finds where a recitation keeps its ayat, from one of them', () => {
    expect(ayahBaseOf(sample)).toBe(
      'https://storage.cms.itqan.dev/media/uploads/assets/11/recitations/28',
    );
    expect(ayahBaseOf('https://example.com/other.mp3')).toBeNull();
    expect(ayahBaseOf('http://storage.cms.itqan.dev/a/001/ayah_001.mp3')).toBeNull();
  });

  it('names any ayah of it the same way', () => {
    const base = ayahBaseOf(sample)!;
    expect(ayahFileUrl(base, 18, 10)).toBe(`${base}/018/ayah_010.mp3`);
    expect(ayahFileUrl(base, 2, 255)).toBe(`${base}/002/ayah_255.mp3`);
  });
});

describe('hafsRecitations', () => {
  it('keeps the recitations in Hafs from Asim, by reciter, with what the app shows', () => {
    const listing = {
      results: [
        {
          id: 131,
          reciter: { id: 7, name: 'محمد صديق المنشاوي' },
          riwayah: { id: 10, name: 'حفص عن عاصم' },
          publisher: { id: 4, name: 'إذاعة القرآن' },
          surahs_count: 114,
        },
        {
          id: 17,
          reciter: { id: 9, name: 'صابر عبد الحكم' },
          riwayah: { id: 12, name: 'ورش عن نافع' },
          publisher: { id: 5, name: 'ناشر' },
          surahs_count: 114,
        },
        { id: 99 },
      ],
    };
    expect(hafsRecitations(listing)).toEqual([
      {
        id: 131,
        reciter: 'محمد صديق المنشاوي',
        riwayah: 'حفص عن عاصم',
        publisher: 'إذاعة القرآن',
        surahs: 114,
      },
    ]);
    expect(hafsRecitations(null)).toEqual([]);
  });
});

describe('tracksOf', () => {
  it('keeps each surah’s size and each ayah’s length', () => {
    const tracks = tracksOf({
      results: [
        {
          surah_number: 1,
          size_bytes: 1505969,
          duration_ms: 46896,
          ayahs_timings: [
            { ayah_key: '1:1', start_ms: 5530, end_ms: 10080 },
            { ayah_key: '1:2', start_ms: 10080, end_ms: 15117 },
          ],
        },
        { surah_number: 'x' },
      ],
    });
    expect(tracks).toEqual([{ surah: 1, bytes: 1505969, ayat: [4550, 5037] }]);
  });
});
