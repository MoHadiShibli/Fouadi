import i18n, { formatAppNumber } from '@/i18n';

import { clockParts } from './clock';

/** A time of day in the interface's digits, e.g. "٥:٣٠ ص" or "5:30 AM". */
export function clockLabel(minutes: number): string {
  const { hour, minute, pm } = clockParts(minutes);
  return i18n.t('reminder.clock', {
    hour: formatAppNumber(hour),
    minute: `${minute < 10 ? formatAppNumber(0) : ''}${formatAppNumber(minute)}`,
    period: i18n.t(pm ? 'reminder.pm' : 'reminder.am'),
  });
}
