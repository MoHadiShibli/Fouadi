import { describe, expect, it } from 'vitest';

import { reading, recital, T0 } from '@/engine/fixtures';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS } from '@/engine/time';
import { spanPages } from '@/quran/divisions';
import { lettersBetween } from '@/quran/letters';
import { surahSpan } from '@/quran/ranges';
import { AYAH_COUNT, ordinalOf } from '@/quran/reference';

import { completionsOf, dayMapOf, MAP_DAYS, PER_LETTER, roundOf, totalsOf } from './totals';

const day = (n: number) => T0 + n * DAY_MS;
const IKHLAS = { start: '112:1', end: '112:4' } as const;
const MULK = { start: '67:1', end: '67:30' } as const;
const reviewsOf = (...events: Parameters<typeof replay>[0]) =>
  replay(events, DEFAULT_MODEL).reviews;

describe('totals for a period', () => {
  const reviews = reviewsOf(
    recital({ day: 0, range: IKHLAS, times: 3 }),
    reading({ day: 1, range: MULK }),
    recital({ day: -40, range: MULK }),
  );

  it('counts recited and read apart, with repetitions and once each', () => {
    const week = totalsOf(reviews, [], 'week', day(2));
    expect(week.recited.ayat).toBe(12);
    expect(week.recited.uniqueAyat).toBe(4);
    expect(week.read.ayat).toBe(30);
    const all = totalsOf(reviews, [], 'all', day(2));
    expect(all.recited.uniqueAyat).toBe(34);
  });

  it('estimates the deeds as ten for each letter, every time it was recited or read', () => {
    const ikhlas = { from: ordinalOf(112, 1), to: ordinalOf(112, 4) };
    const mulk = { from: ordinalOf(67, 1), to: ordinalOf(67, 30) };
    const week = totalsOf(reviews, [], 'week', day(2));
    expect(week.deeds).toBe((lettersBetween(ikhlas) * 3 + lettersBetween(mulk)) * PER_LETTER);
  });

  it('counts reading in the app apart, and a sitting also logged only as the log', () => {
    const mulk = { from: ordinalOf(67, 1), to: ordinalOf(67, 30) };
    const fatiha = { from: ordinalOf(1, 1), to: ordinalOf(1, 7) };
    const sittings = [
      // Logged afterwards (the reading on day 1): counted there, not here.
      { startedAt: day(1) - 3_600_000, endedAt: day(1) - 1_800_000, spans: [mulk], minutes: 30 },
      { startedAt: day(2) - 600_000, endedAt: day(2) - 300_000, spans: [fatiha], minutes: 5 },
    ];
    const totals = totalsOf(reviews, sittings, 'week', day(2));
    const app = totals.app;
    expect(app.sittings).toBe(1);
    expect(app.minutes).toBe(5);
    expect(app.days).toBe(1);
    // The Mushaf's own sitting earns its letters too, once.
    expect(totals.deeds).toBe(
      totalsOf(reviews, [], 'week', day(2)).deeds + lettersBetween(fatiha) * PER_LETTER,
    );
  });

  it('keeps logged reading apart, with its pages and days, and recited minutes apart', () => {
    const week = totalsOf(reviews, [], 'week', day(2));
    expect(week.logged.sittings).toBe(1);
    expect(week.logged.days).toBe(1);
    expect(week.logged.pages).toBeGreaterThan(0);
  });
});

describe('completions', () => {
  it('counts none until every ayah is covered, and shows the way to the next', () => {
    const progress = completionsOf(reviewsOf(reading({ day: 0, range: MULK })));
    expect(progress.count).toBe(0);
    expect(progress.progress).toBeCloseTo(30 / 6236, 6);
  });

  it('counts the Mushaf’s own sittings, once even when also logged', () => {
    const mulk = { from: ordinalOf(67, 1), to: ordinalOf(67, 30) };
    const fatiha = { from: ordinalOf(1, 1), to: ordinalOf(1, 7) };
    const logged = reviewsOf(reading({ day: 1, range: MULK }));
    const sittings = [
      { startedAt: day(1) - 3_600_000, endedAt: day(1) - 1_800_000, spans: [mulk], minutes: 30 },
      { startedAt: day(2), endedAt: day(2) + 300_000, spans: [fatiha], minutes: 5 },
    ];
    const result = completionsOf(logged, sittings);
    expect(result.progress).toBeCloseTo(37 / 6236, 6);
    expect(result.seen[fatiha.from]).toBe(1);
    expect(result.seen[ordinalOf(2, 1)]).toBe(0);
  });

  it('counts one when the whole Qur’an is covered, then starts again', () => {
    const whole = reading({ day: 0, range: { start: '1:1', end: '114:6' } });
    const result = completionsOf(reviewsOf(whole, recital({ day: 1, range: MULK })));
    expect(result.count).toBe(1);
    expect(result.progress).toBeCloseTo(30 / 6236, 6);
  });
});

describe('the day map', () => {
  it('holds 53 weeks of ayat a day, today last', () => {
    const map = dayMapOf(reviewsOf(recital({ day: 0, range: IKHLAS, times: 2 })), day(0));
    expect(map).toHaveLength(MAP_DAYS);
    expect(map[MAP_DAYS - 1]).toEqual({ daysAgo: 0, ayat: 8 });
  });
});

describe("the khatma round's counts", () => {
  it('counts whole surahs only, and pages read down to the whole page', () => {
    const seen = new Uint8Array(AYAH_COUNT);
    const fatiha = surahSpan(1);
    const mulk = surahSpan(67);
    seen.fill(1, fatiha.from, fatiha.to + 1);
    seen.fill(1, mulk.from, mulk.to + 1);
    // Half of al-Ikhlas: not a whole surah.
    seen[surahSpan(112).from] = 1;
    const round = roundOf(seen);
    expect(round.surahs).toBe(2);
    expect(round.pages).toBe(
      Math.floor(
        spanPages(fatiha) +
          spanPages(mulk) +
          spanPages({ from: surahSpan(112).from, to: surahSpan(112).from }),
      ),
    );
    expect(roundOf(new Uint8Array(AYAH_COUNT))).toEqual({ surahs: 0, pages: 0 });
  });
});
