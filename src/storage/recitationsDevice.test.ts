import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
vi.mock('expo-sqlite/kv-store', () => ({ default: {} }));

const { DownloadError, looksLikeMp3, surahAyat, worthRetrying } =
  await import('./recitationsDevice');

describe('looksLikeMp3', () => {
  it('takes a file that begins with an ID3 tag or an MPEG audio frame', () => {
    expect(looksLikeMp3(new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00]))).toBe(true);
    expect(looksLikeMp3(new Uint8Array([0xff, 0xfb, 0x90, 0x64]))).toBe(true);
  });

  it('refuses a web page or an empty answer saved in its place', () => {
    const page = new TextEncoder().encode('<!DOCTYPE html><html>');
    expect(looksLikeMp3(page)).toBe(false);
    expect(looksLikeMp3(new Uint8Array([]))).toBe(false);
  });
});

describe('worthRetrying', () => {
  it('tries again after a lost connection or a server’s passing trouble', () => {
    expect(worthRetrying(new DownloadError('offline', 'x'))).toBe(true);
    expect(worthRetrying(new DownloadError('server', 'x', 503))).toBe(true);
    expect(worthRetrying(new DownloadError('server', 'x', 429))).toBe(true);
  });

  it('does not keep asking for what is missing, refused or broken', () => {
    expect(worthRetrying(new DownloadError('server', 'x', 404))).toBe(false);
    expect(worthRetrying(new DownloadError('notAudio', 'x'))).toBe(false);
    expect(worthRetrying(new DownloadError('disk', 'x'))).toBe(false);
    expect(worthRetrying(new DownloadError('cancelled', 'x'))).toBe(false);
  });
});

describe('surahAyat', () => {
  it('holds every ayah of the surah, with al-Fatihah’s first for its basmala', () => {
    const ikhlas = surahAyat(112).map(({ surah, ayah }) => `${surah}:${ayah}`);
    expect(ikhlas).toEqual(['1:1', '112:1', '112:2', '112:3', '112:4']);
    expect(surahAyat(1)).toHaveLength(7);
  });
});
