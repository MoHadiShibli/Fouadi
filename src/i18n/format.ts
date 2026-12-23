// Number and date display. Everything takes the language and numeral style
// explicitly: no global formatting state.
//
// Hermes on Android has gaps in Intl: it rejects hyphenated `calendar` option
// values and may ignore numbering-system extensions. So the calendar is chosen
// through the locale tag and verified, and digits are converted by hand.

import type { CalendarPreference, Numerals } from '@/storage/preferences';

import type { Language } from './language';

const EASTERN = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

export interface NumberStyle {
  readonly language: Language;
  readonly numerals: Numerals;
}

/** Eastern Arabic digits only in the Arabic interface with the 'arab' preference. */
function usesEastern({ language, numerals }: NumberStyle): boolean {
  return language === 'ar' && numerals === 'arab';
}

/** Rewrites every digit in `text` (Western, Eastern or Persian) in the requested style. */
export function localizeDigits(text: string, style: NumberStyle): string {
  const eastern = usesEastern(style);
  return text.replace(/[0-9٠-٩۰-۹]/g, (digit) => {
    const value =
      digit >= '0' && digit <= '9'
        ? Number(digit)
        : EASTERN.includes(digit)
          ? EASTERN.indexOf(digit)
          : PERSIAN.indexOf(digit);
    return eastern ? EASTERN[value]! : String(value);
  });
}

export function formatNumber(value: number, style: NumberStyle, maximumFractionDigits = 0): string {
  const western = new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
  if (!usesEastern(style)) return western;
  return localizeDigits(western, style).replace(/,/g, '٬').replace(/\./g, '٫');
}

/** Parses typed digits in any of the three styles; null for anything else. */
export function parseInteger(text: string): number | null {
  const normalized = localizeDigits(text.trim(), { language: 'en', numerals: 'latn' });
  if (!/^\d+$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isSafeInteger(value) ? value : null;
}

export interface DateStyle extends NumberStyle {
  readonly calendar: CalendarPreference;
}

const CALENDAR_ID: Record<CalendarPreference, string> = {
  hijri: 'islamic-umalqura',
  gregorian: 'gregory',
};

const DATE_LOCALE: Record<Language, string> = { ar: 'ar-SA', en: 'en-GB' };

/** The week begins on Saturday (Date.getDay()). */
export const WEEK_START = 6;

/** The Hijri day-of-month formatter, built once; null when the runtime lacks the calendar. */
let hijriDays: Intl.DateTimeFormat | null | undefined;

/**
 * The day of the month an instant falls on, in the learner's calendar; null when the runtime
 * cannot give that calendar.
 */
export function dayOfMonth(time: number, calendar: CalendarPreference): number | null {
  if (calendar === 'gregorian') return new Date(time).getDate();
  try {
    if (hijriDays === undefined) {
      const formatter = new Intl.DateTimeFormat(`en-u-ca-${CALENDAR_ID.hijri}`, { day: 'numeric' });
      hijriDays = formatter.resolvedOptions().calendar === CALENDAR_ID.hijri ? formatter : null;
    }
    if (hijriDays === null) return null;
    const day = Number(
      hijriDays.formatToParts(new Date(time)).find((part) => part.type === 'day')?.value,
    );
    return Number.isInteger(day) && day >= 1 ? day : null;
  } catch {
    return null;
  }
}

/** The Hijri year-and-month formatter, built once; null when the runtime lacks the calendar. */
let hijriMonths: Intl.DateTimeFormat | null | undefined;

/**
 * Which month an instant falls in, counted from year 0 of the learner's calendar: the
 * difference of two is the months between them (Gregorian when the runtime cannot give Hijri).
 */
export function monthIndexOf(time: number, calendar: CalendarPreference): number {
  const date = new Date(time);
  const gregorian = date.getFullYear() * 12 + date.getMonth();
  if (calendar === 'gregorian') return gregorian;
  try {
    if (hijriMonths === undefined) {
      const formatter = new Intl.DateTimeFormat(`en-u-ca-${CALENDAR_ID.hijri}`, {
        year: 'numeric',
        month: 'numeric',
      });
      hijriMonths = formatter.resolvedOptions().calendar === CALENDAR_ID.hijri ? formatter : null;
    }
    if (hijriMonths === null) return gregorian;
    const parts = hijriMonths.formatToParts(date);
    const year = Number.parseInt(parts.find((part) => part.type === 'year')?.value ?? '', 10);
    const month = Number.parseInt(parts.find((part) => part.type === 'month')?.value ?? '', 10);
    return Number.isInteger(year) && Number.isInteger(month) ? year * 12 + month - 1 : gregorian;
  } catch {
    return gregorian;
  }
}

/**
 * Local midnight of the day some months after `time`'s, in the learner's calendar: the same day
 * of the month, or that month's last when it is shorter (Gregorian when the runtime cannot give
 * the Hijri calendar).
 */
export function monthsAfter(time: number, months: number, calendar: CalendarPreference): number {
  const start = new Date(time);
  start.setHours(0, 0, 0, 0);
  const day = calendar === 'gregorian' ? null : dayOfMonth(start.getTime(), calendar);
  if (day === null) {
    const last = new Date(start.getFullYear(), start.getMonth() + months + 1, 0).getDate();
    return new Date(
      start.getFullYear(),
      start.getMonth() + months,
      Math.min(start.getDate(), last),
    ).getTime();
  }
  const dayAfter = (from: Date) => {
    const next = new Date(from);
    next.setDate(next.getDate() + 1);
    return next;
  };
  // On to the first day of the month `months` on (no month is longer than 30 days)…
  let at = start;
  for (let crossed = 0, steps = 0; crossed < months && steps < months * 31; steps += 1) {
    at = dayAfter(at);
    if (dayOfMonth(at.getTime(), calendar) === 1) crossed += 1;
  }
  // …then to the same day of it, or its last.
  for (let date = 1; date < day; date += 1) {
    const next = dayAfter(at);
    if (dayOfMonth(next.getTime(), calendar) === 1) break;
    at = next;
  }
  return at.getTime();
}

/** Formats with a built formatter; null for an invalid instant or a runtime failure. */
const formatWith =
  (formatter: Intl.DateTimeFormat, style: NumberStyle) =>
  (time: number): string | null => {
    const date = new Date(time);
    if (Number.isNaN(date.getTime())) return null;
    try {
      return localizeDigits(formatter.format(date), style);
    } catch {
      return null;
    }
  };

/**
 * A formatter for many dates in one style, e.g. "٨ ربيع الآخر ١٤٤٨", built once.
 * Null when the runtime cannot produce the requested calendar (callers show a
 * translated fallback); a Gregorian date is never presented as Hijri.
 */
export function dateFormatter(
  style: DateStyle,
  /** 'month' is the month and its year; 'monthName' the month alone. */
  parts: 'full' | 'dayMonth' | 'month' | 'monthName' | 'year' | 'day' = 'full',
): ((time: number) => string | null) | null {
  const calendar = CALENDAR_ID[style.calendar];
  const locale = DATE_LOCALE[style.language];
  try {
    const formatter = new Intl.DateTimeFormat(`${locale}-u-ca-${calendar}`, {
      ...(parts === 'month' || parts === 'monthName' || parts === 'year' ? {} : { day: 'numeric' }),
      ...(parts === 'year' || parts === 'day' ? {} : { month: 'long' }),
      ...(parts === 'dayMonth' || parts === 'monthName' || parts === 'day'
        ? {}
        : { year: 'numeric' }),
    });
    if (formatter.resolvedOptions().calendar !== calendar) return null;
    return formatWith(formatter, style);
  } catch {
    return null;
  }
}

/** Formats an instant as a calendar date; see `dateFormatter`. */
export function formatDate(
  time: number,
  style: DateStyle,
  parts: 'full' | 'dayMonth' | 'month' = 'full',
): string | null {
  return dateFormatter(style, parts)?.(time) ?? null;
}

/**
 * A date without its year when it falls in the year of `now`, in the learner's calendar; another
 * year's keeps it.
 */
export function shortDate(time: number, style: DateStyle, now: number): string | null {
  const year = dateFormatter(style, 'year');
  const thisYear = year !== null && year(time) === year(now);
  return formatDate(time, style, thisYear ? 'dayMonth' : 'full');
}

/**
 * A span of days with its month and year said once: «١٢–١٩ جمادى الأولى», "20 October –
 * 19 November"; the year only when it is not this one. One day is one date.
 */
export function dateRange(from: number, to: number, style: DateStyle, now: number): string | null {
  const year = dateFormatter(style, 'year');
  const monthYear = dateFormatter(style, 'month');
  const monthName = dateFormatter(style, 'monthName');
  const day = dateFormatter(style, 'day');
  if (!year || !monthYear || !monthName || !day) return null;
  if (monthYear(from) === monthYear(to)) {
    if (day(from) === day(to)) return shortDate(to, style, now);
    const month = year(to) === year(now) ? monthName(to) : monthYear(to);
    return `${day(from)}–${day(to)} ${month}`;
  }
  if (year(from) === year(to)) {
    const end = year(to) === year(now) ? formatDate(to, style, 'dayMonth') : formatDate(to, style);
    return `${formatDate(from, style, 'dayMonth')} – ${end}`;
  }
  return `${formatDate(from, style)} – ${formatDate(to, style)}`;
}

/** A formatter for weekdays, e.g. "الأحد", built once; null when the runtime cannot name them. */
export function weekdayFormatter(language: Language): ((time: number) => string | null) | null {
  try {
    const formatter = new Intl.DateTimeFormat(DATE_LOCALE[language], { weekday: 'long' });
    return formatWith(formatter, { language, numerals: 'latn' });
  } catch {
    return null;
  }
}

/** The clock time of an instant, e.g. "٩:١٥ م" or "9:15 pm"; null when the runtime cannot. */
export function formatTime(time: number, style: NumberStyle): string | null {
  try {
    const formatter = new Intl.DateTimeFormat(DATE_LOCALE[style.language], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return localizeDigits(formatter.format(new Date(time)), style);
  } catch {
    return null;
  }
}

/** Whole local calendar days from `from` to `to` (0 = same day, 1 = the next day). */
export function localDaysBetween(from: number, to: number): number {
  const start = new Date(from);
  const end = new Date(to);
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endDay - startDay) / 86_400_000);
}
