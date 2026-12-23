import { describe, expect, it } from 'vitest';

import { ordinalOf } from '@/quran/reference';

import { DEFAULT_REPEAT } from './repetition';
import { playingOf, readStatus, timingsOf } from './queue';

const at = (surah: number, ayah: number) => ordinalOf(surah, ayah);
const show = (items: ReturnType<typeof playingOf>) =>
  items.map((item) => `${item.basmala ? 'b' : ''}${item.surah}:${item.ayah}`);

describe('playingOf', () => {
  it('plays a stretch ayah by ayah', () => {
    expect(show(playingOf({ from: at(2, 255), to: at(2, 257) }))).toEqual([
      '2:255',
      '2:256',
      '2:257',
    ]);
  });

  it('recites the basmala, al-Fatihah’s first ayah, before a surah’s first ayah', () => {
    expect(show(playingOf({ from: at(22, 1), to: at(22, 2) }))).toEqual(['b1:1', '22:1', '22:2']);
    expect(show(playingOf({ from: at(113, 5), to: at(114, 1) }))).toEqual([
      '113:5',
      'b1:1',
      '114:1',
    ]);
  });

  it('adds none to al-Fatihah, whose basmala is its first ayah, or to at-Tawbah', () => {
    expect(show(playingOf({ from: at(1, 1), to: at(1, 2) }))).toEqual(['1:1', '1:2']);
    expect(show(playingOf({ from: at(8, 75), to: at(9, 1) }))).toEqual(['8:75', '9:1']);
  });

  it('gives each item its ordinal, the basmala none, so the page can follow', () => {
    const items = playingOf({ from: at(22, 1), to: at(22, 1) });
    expect(items.map((item) => item.ordinal)).toEqual([null, at(22, 1)]);
  });
});

describe('readStatus', () => {
  const status = (isLoaded: boolean, didJustFinish = false, error: string | null = null) => ({
    isLoaded,
    didJustFinish,
    error,
  });

  it('waits for the new file to load before anything can end it', () => {
    // The file before has ended; the new one is still loading.
    expect(readStatus(false, status(false))).toEqual({
      settled: false,
      ended: false,
      failed: false,
    });
    expect(readStatus(false, status(true, true))).toEqual({
      settled: false,
      ended: false,
      failed: false,
    });
    expect(readStatus(false, status(true))).toEqual({ settled: true, ended: false, failed: false });
  });

  it('ends the file it has heard loaded, once it finishes', () => {
    expect(readStatus(true, status(true))).toEqual({ settled: true, ended: false, failed: false });
    expect(readStatus(true, status(true, true))).toEqual({
      settled: true,
      ended: true,
      failed: false,
    });
  });

  it('fails a file the player cannot play', () => {
    expect(readStatus(false, status(false, false, 'Source error')).failed).toBe(true);
  });
});

describe('timingsOf', () => {
  // Al-Fatihah: 4 s an ayah; al-Hajj: 10 s an ayah.
  const tracks = [
    { surah: 1, bytes: 0, ayat: [4000, 4000, 4000, 4000, 4000, 4000, 4000] },
    { surah: 22, bytes: 0, ayat: Array.from({ length: 78 }, () => 10_000) },
  ];

  it('times an ayah by its recitation, and a surah’s first by its basmala too', () => {
    const timings = timingsOf(tracks);
    expect(timings.durationOf(at(22, 5))).toBe(10_000);
    expect(timings.before(at(22, 1))).toBe(4000);
    expect(timings.before(at(22, 2))).toBe(0);
    expect(timings.before(at(1, 1))).toBe(0);
  });

  it('guesses an ayah it has no timing for from its words, never zero', () => {
    const timings = timingsOf([]);
    expect(timings.durationOf(at(2, 255))).toBeGreaterThan(0);
    expect(DEFAULT_REPEAT.speed).toBe(1);
  });
});
