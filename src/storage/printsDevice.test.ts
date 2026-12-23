import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
vi.mock('expo-sqlite/kv-store', () => ({ default: {} }));

const { isDownloadedPrint, looksLikeFont, pageFontUrl } = await import('./printsDevice');

describe('pageFontUrl', () => {
  it('asks quran.com for the TrueType page font', () => {
    expect(pageFontUrl('qcf-v1', 1)).toBe(
      'https://static.qurancdn.com/fonts/quran/hafs/v1/ttf/p1.ttf',
    );
    expect(pageFontUrl('qcf-v2', 604)).toBe(
      'https://static.qurancdn.com/fonts/quran/hafs/v2/ttf/p604.ttf',
    );
  });
});

describe('looksLikeFont', () => {
  const head = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));

  it('takes TrueType and OpenType', () => {
    expect(looksLikeFont(Uint8Array.of(0, 1, 0, 0, 0, 12))).toBe(true);
    expect(looksLikeFont(head('true'))).toBe(true);
    expect(looksLikeFont(head('OTTO'))).toBe(true);
  });

  it('refuses what Skia here cannot read, and what is not a font', () => {
    expect(looksLikeFont(head('wOF2'))).toBe(false);
    expect(looksLikeFont(head('wOFF'))).toBe(false);
    expect(looksLikeFont(head('<!DOCTYPE'))).toBe(false);
    expect(looksLikeFont(Uint8Array.of(0, 1))).toBe(false);
  });
});

describe('isDownloadedPrint', () => {
  it('knows the prints that are downloaded, and only those', () => {
    expect(isDownloadedPrint('qcf-v1')).toBe(true);
    expect(isDownloadedPrint('qcf-v2')).toBe(true);
    expect(isDownloadedPrint('qcf-v4')).toBe(false);
    expect(isDownloadedPrint('hafs')).toBe(false);
  });
});
