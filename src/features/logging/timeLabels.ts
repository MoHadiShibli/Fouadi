// How the log names times: hours, days counted back from the sheet's opening,
// and lengths. Dates are always shown, even for today and yesterday. The
// interface language is fixed per launch, so these read the app's i18n instance
// directly.

import i18n, { appLanguage, appNumberStyle } from '@/i18n';
import { dateFormatter, weekdayFormatter } from '@/i18n/format';
import { preferencesStore } from '@/state/preferencesStore';

import { noonOf, type When } from './when';

/**
 * Dates in the learner's calendar and the interface's digits; the other calendar
 * where the runtime lacks the preferred one (a date is never mislabelled).
 */
function dates(parts: 'full' | 'dayMonth'): (time: number) => string | null {
  const style = appNumberStyle();
  const preferred = preferencesStore.getState().preferences.calendar;
  const other = preferred === 'hijri' ? 'gregorian' : 'hijri';
  const format =
    dateFormatter({ ...style, calendar: preferred }, parts) ??
    dateFormatter({ ...style, calendar: other }, parts);
  return (time) => format?.(time) ?? null;
}

/** Names days: today, yesterday, then the weekday. */
function dayNames(opened: number): (daysAgo: number) => string | null {
  const weekday = weekdayFormatter(appLanguage());
  return (daysAgo) => {
    if (daysAgo === 0) return i18n.t('log.today');
    if (daysAgo === 1) return i18n.t('log.yesterday');
    return weekday?.(noonOf(daysAgo, opened)) ?? null;
  };
}

/** The day wheel's rows, e.g. "اليوم، ٨ جمادى الأولى"; formatters are built once for all. */
export function dayLabels(daysAgo: readonly number[], opened: number): string[] {
  const name = dayNames(opened);
  const date = dates('dayMonth');
  return daysAgo.map((days) => {
    const day = name(days);
    const text = date(noonOf(days, opened));
    if (day === null || text === null) return day ?? text ?? '';
    return i18n.t('log.dayDate', { day, date: text });
  });
}

/** A day's full date, e.g. "٨ جمادى الأولى ١٤٤٨ هـ". */
export function fullDate(daysAgo: number, opened: number): string {
  return dates('full')(noonOf(daysAgo, opened)) ?? '';
}

/** An hour of the day on a 12-hour clock, e.g. "٩ م". */
export function hourLabel(hour: number): string {
  return i18n.t(hour < 12 ? 'log.hourAm' : 'log.hourPm', { hour: hour % 12 || 12 });
}

/** A choice as one phrase: "today, now" or "yesterday, 9 pm"; the date is shown beside it. */
export function whenLabel(when: When, opened: number): string {
  if (when.hour === null) return i18n.t('log.nowToday');
  const day = dayNames(opened)(when.daysAgo) ?? fullDate(when.daysAgo, opened);
  return i18n.t('log.dayAt', { day, hour: hourLabel(when.hour) });
}

/** A length in hours and minutes, e.g. "ساعة و٣٠ دقيقة". */
export function lengthLabel(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return i18n.t('units.minutes', { count: minutes });
  if (minutes === 0) return i18n.t('units.hours', { count: hours });
  return i18n.t('log.hoursMinutes', {
    hours: i18n.t('units.hours', { count: hours }),
    minutes: i18n.t('units.minutes', { count: minutes }),
  });
}
