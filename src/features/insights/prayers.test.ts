import { CalculationMethod, Coordinates, PrayerTimes } from 'adhan';
import { describe, expect, it } from 'vitest';

import { prayerCounts, prayerPartOf, type Place } from './prayers';

const RIYADH: Place = { latitude: 24.7, longitude: 46.7 };
const day = new PrayerTimes(
  new Coordinates(RIYADH.latitude, RIYADH.longitude),
  new Date('2026-11-19T09:00:00Z'),
  CalculationMethod.UmmAlQura(),
);
/** A minute after a prayer's time. */
const after = (prayer: Date) => prayer.getTime() + 60_000;

describe('prayer parts', () => {
  it('puts each moment in the part of its day between two prayers', () => {
    expect(prayerPartOf(after(day.fajr), RIYADH)).toBe('fajr');
    expect(prayerPartOf(after(day.sunrise), RIYADH)).toBe('duha');
    expect(prayerPartOf(after(day.dhuhr), RIYADH)).toBe('dhuhr');
    expect(prayerPartOf(after(day.asr), RIYADH)).toBe('asr');
    expect(prayerPartOf(after(day.maghrib), RIYADH)).toBe('maghrib');
    expect(prayerPartOf(after(day.isha), RIYADH)).toBe('isha');
  });

  it('keeps the night before Fajr with Isha', () => {
    expect(prayerPartOf(day.fajr.getTime() - 60_000, RIYADH)).toBe('isha');
  });

  it('counts some moments by part', () => {
    const counts = prayerCounts([after(day.fajr), after(day.fajr), after(day.asr)], RIYADH);
    expect(counts.fajr).toBe(2);
    expect(counts.asr).toBe(1);
    expect(counts.duha).toBe(0);
  });
});
