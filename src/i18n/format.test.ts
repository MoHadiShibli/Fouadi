import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  dateRange,
  dayOfMonth,
  formatDate,
  formatNumber,
  localDaysBetween,
  localizeDigits,
  monthsAfter,
  parseInteger,
  shortDate,
  type DateStyle,
} from './format';

const NativeDateTimeFormat = Intl.DateTimeFormat;
const TIME = Date.parse('2026-09-20T12:00:00.000Z');
const AR: DateStyle = { language: 'ar', numerals: 'arab', calendar: 'hijri' };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('numbers', () => {
  it('uses Eastern Arabic digits and separators in Arabic', () => {
    expect(formatNumber(12345.5, AR, 1)).toBe('١٢٬٣٤٥٫٥');
    expect(formatNumber(30, AR)).toBe('٣٠');
  });

  it('uses Western digits in English or with the latn preference', () => {
    expect(formatNumber(12345, { language: 'en', numerals: 'arab' })).toBe('12,345');
    expect(formatNumber(12345, { language: 'ar', numerals: 'latn' })).toBe('12,345');
  });

  it('converts digits in either direction', () => {
    expect(localizeDigits('page 12', AR)).toBe('page ١٢');
    expect(localizeDigits('صفحة ١٢ ۳', { language: 'ar', numerals: 'latn' })).toBe('صفحة 12 3');
  });

  it('parses typed digits in any style', () => {
    expect(parseInteger('٣٠')).toBe(30);
    expect(parseInteger('۱۲')).toBe(12);
    expect(parseInteger(' 7 ')).toBe(7);
    expect(parseInteger('')).toBeNull();
    expect(parseInteger('3a')).toBeNull();
    expect(parseInteger('-1')).toBeNull();
  });
});

describe('dates', () => {
  it('formats Umm al-Qura Hijri dates with Eastern digits', () => {
    const result = formatDate(TIME, AR)!;
    expect(result).toContain('١٤٤٨');
    expect(result).not.toMatch(/[0-9]/);
  });

  it('keeps Gregorian dates Gregorian', () => {
    const result = formatDate(TIME, { ...AR, calendar: 'gregorian' })!;
    expect(result).toContain('٢٠٢٦');
    expect(result).not.toContain('١٤٤٨');
  });

  it('honours English and Western digits', () => {
    expect(formatDate(TIME, { language: 'en', numerals: 'latn', calendar: 'hijri' })).toContain(
      '1448',
    );
    expect(formatDate(TIME, { language: 'ar', numerals: 'latn', calendar: 'hijri' })).not.toMatch(
      /[٠-٩]/,
    );
  });

  it('works when the runtime rejects a hyphenated calendar option (Android Hermes)', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (locales, options) {
      if (options?.calendar?.includes('-')) throw new RangeError('Invalid calendar option');
      return new NativeDateTimeFormat(locales, options);
    } as typeof Intl.DateTimeFormat);
    expect(formatDate(TIME, AR)).toContain('١٤٤٨');
  });

  it('returns null rather than presenting a substituted calendar as Hijri', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (_locales, options) {
      return new NativeDateTimeFormat('en-GB-u-ca-gregory', options);
    } as typeof Intl.DateTimeFormat);
    expect(formatDate(TIME, AR)).toBeNull();
  });

  it('returns null when formatting is unavailable or the date is invalid', () => {
    expect(formatDate(Number.NaN, AR)).toBeNull();
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new RangeError('unsupported');
    });
    expect(formatDate(TIME, AR)).toBeNull();
  });

  it('counts local calendar days', () => {
    const morning = new Date(2026, 0, 10, 8).getTime();
    expect(localDaysBetween(morning, new Date(2026, 0, 10, 23).getTime())).toBe(0);
    expect(localDaysBetween(morning, new Date(2026, 0, 11, 0, 30).getTime())).toBe(1);
    expect(localDaysBetween(morning, new Date(2026, 2, 1, 8).getTime())).toBe(50);
  });
});

describe('short dates and ranges', () => {
  const EN: DateStyle = { language: 'en', numerals: 'latn', calendar: 'gregorian' };
  const at = (iso: string) => Date.parse(`${iso}T12:00:00.000Z`);
  const now = at('2026-11-19');

  it('leaves out the year of a date in this year, and keeps another year’s', () => {
    expect(shortDate(at('2026-03-05'), EN, now)).toBe('5 March');
    expect(shortDate(at('2025-03-05'), EN, now)).toBe('5 March 2025');
  });

  it('names the month once for a range inside it', () => {
    expect(dateRange(at('2026-11-12'), at('2026-11-19'), EN, now)).toBe('12–19 November');
  });

  it('names both months for a range across two, the year only when it is not this one', () => {
    expect(dateRange(at('2026-10-20'), at('2026-11-19'), EN, now)).toBe('20 October – 19 November');
    expect(dateRange(at('2025-12-20'), at('2026-01-19'), EN, now)).toBe(
      '20 December 2025 – 19 January 2026',
    );
  });

  it('is one date when the range is one day', () => {
    expect(dateRange(now, now, EN, now)).toBe('19 November');
  });
});

describe('months in the learner calendar', () => {
  const at = (year: number, month: number, date: number, hour = 0) =>
    new Date(year, month - 1, date, hour).getTime();
  const DAY = 86_400_000;

  it('tells the day of the month, Hijri or Gregorian', () => {
    // Friday 20 November 2026 is 10 Jumada al-Akhirah 1448 (Umm al-Qura).
    expect(dayOfMonth(at(2026, 11, 20, 15), 'gregorian')).toBe(20);
    expect(dayOfMonth(at(2026, 11, 20, 15), 'hijri')).toBe(10);
  });

  it('moves a Gregorian month to the same day, or the month’s last', () => {
    expect(monthsAfter(at(2026, 11, 20, 15), 1, 'gregorian')).toBe(at(2026, 12, 20));
    expect(monthsAfter(at(2027, 1, 31), 1, 'gregorian')).toBe(at(2027, 2, 28));
  });

  it('moves a Hijri month or year to the same Hijri day', () => {
    const start = at(2026, 11, 20, 15);
    const month = monthsAfter(start, 1, 'hijri');
    expect(dayOfMonth(month, 'hijri')).toBe(10);
    expect(Math.round((month - at(2026, 11, 20)) / DAY)).toBeGreaterThanOrEqual(29);
    expect(Math.round((month - at(2026, 11, 20)) / DAY)).toBeLessThanOrEqual(30);
    const year = monthsAfter(start, 12, 'hijri');
    expect(dayOfMonth(year, 'hijri')).toBe(10);
    expect([354, 355]).toContain(Math.round((year - at(2026, 11, 20)) / DAY));
  });

  it('ends on the last day of a shorter Hijri month', () => {
    let thirtieth = at(2026, 11, 20);
    while (dayOfMonth(thirtieth, 'hijri') !== 30) thirtieth += DAY;
    const next = monthsAfter(thirtieth, 1, 'hijri');
    const date = dayOfMonth(next, 'hijri')!;
    expect(date).toBeGreaterThanOrEqual(29);
    if (date === 29) expect(dayOfMonth(next + DAY, 'hijri')).toBe(1);
  });
});
