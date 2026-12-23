import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-audio', () => ({ createAudioPlayer: () => null, setAudioModeAsync: async () => {} }));
vi.mock('expo-file-system', () => ({
  Directory: class {},
  DownloadTask: class {},
  File: class {},
  Paths: {},
}));
vi.mock('expo-router', () => ({ router: { push: () => undefined } }));
vi.mock('@/i18n', () => ({ default: { t: (key: string) => key }, appLanguage: () => 'ar' }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: () => null,
    setItemSync: () => undefined,
    removeItemSync: () => undefined,
  },
}));

const { failureOf, reciterOf } = await import('./recitation');
const { DownloadError } = await import('@/storage/recitationsDevice');

describe('failureOf', () => {
  it('names why a download failed, and counts a cancelled one as no failure', () => {
    expect(failureOf(new DownloadError('noAyahFiles', 'recitation 131'))).toBe('noAyahFiles');
    expect(failureOf(new DownloadError('offline', 'x'))).toBe('offline');
    expect(failureOf(new DownloadError('cancelled', 'x'))).toBeNull();
    expect(failureOf(new Error('anything else'))).toBe('server');
  });
});

describe('reciterOf', () => {
  it('reads a reciter kept before other sources came as one of Itqan’s', () => {
    expect(reciterOf({ id: 11, name: 'بدر التركي' })).toEqual({
      key: 'itqan:11',
      name: 'بدر التركي',
      source: { kind: 'itqan', id: 11 },
    });
  });

  it('moves an Itqan recitation without ayah files to the main reciter standing in for it', () => {
    expect(reciterOf({ id: 131, name: 'محمد صديق المنشاوي' })).toEqual({
      key: 'everyayah:Minshawy_Murattal_128kbps',
      name: 'محمد المنشاوي - مرتل',
      source: { kind: 'everyayah', folder: 'Minshawy_Murattal_128kbps' },
    });
    expect(
      reciterOf({ key: 'itqan:132', name: 'Alhusari', source: { kind: 'itqan', id: 132 } })?.name,
    ).toBe('Mahmoud al-Husary');
  });

  it('keeps a reciter kept with its source, and drops what it cannot read', () => {
    const kept = {
      key: 'everyayah:Ali_Jaber_64kbps',
      name: 'علي جابر',
      source: { kind: 'everyayah', folder: 'Ali_Jaber_64kbps' },
    };
    expect(reciterOf(kept)).toEqual(kept);
    expect(reciterOf(null)).toBeNull();
    expect(reciterOf({ name: 'x' })).toBeNull();
  });

  it('drops a reciter from a source no longer offered, to be chosen again', () => {
    const dropped = {
      key: 'mp3quran:217',
      name: 'بندر بليلة',
      source: { kind: 'mp3quran', read: 217, server: 'https://example.org/' },
    };
    expect(reciterOf(dropped)).toBeNull();
  });
});
