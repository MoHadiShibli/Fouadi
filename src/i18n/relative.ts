// Days from today in words: today, yesterday, tomorrow, then days, weeks or
// months, counted in local calendar days. The interface language is fixed per
// launch, so this reads the app's i18n instance directly.

import { localDaysBetween } from './format';
import i18n from './index';

/** Whole days from today (negative before it) as "3 days ago", "tomorrow", "in a month". */
export function relativeDays(days: number): string {
  if (days === 0) return i18n.t('relative.today');
  if (days === -1) return i18n.t('relative.yesterday');
  if (days === 1) return i18n.t('relative.tomorrow');
  const n = Math.abs(days);
  const [unit, count] =
    n < 14
      ? (['days', n] as const)
      : n < 28
        ? (['weeks', Math.round(n / 7)] as const)
        : (['months', Math.max(1, Math.round(n / 30))] as const);
  return days < 0
    ? i18n.t(`relative.ago.${unit}`, { count })
    : i18n.t(`relative.ahead.${unit}`, { count });
}

/** When `time` falls relative to `now`, e.g. "3 days ago". */
export function relativeTo(time: number, now: number): string {
  return relativeDays(localDaysBetween(now, time));
}
