export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

/** ISO 8601 timestamp with an explicit UTC offset, e.g. 2026-10-17T09:30:00.000+03:00. */
export type Timestamp = string;

const TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

/** Parses a stored timestamp; rejects missing offsets and calendar rollover (e.g. Feb 30). */
export function parseTimestamp(value: unknown): number {
  if (typeof value !== 'string') throw new RangeError('Timestamp must be a string');
  const match = TIMESTAMP.exec(value);
  const time = match ? Date.parse(value) : NaN;
  if (!match || !Number.isFinite(time)) throw new RangeError(`Invalid timestamp: ${value}`);
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(Number) as number[];
  const daysInMonth = new Date(Date.UTC(year!, month!, 0)).getUTCDate();
  if (
    month! < 1 ||
    month! > 12 ||
    day! < 1 ||
    day! > daysInMonth ||
    hour! > 23 ||
    minute! > 59 ||
    second! > 59
  ) {
    throw new RangeError(`Invalid timestamp: ${value}`);
  }
  return time;
}

/** Formats an instant with the given UTC offset (minutes east of UTC). */
export function formatTimestamp(time: number, offsetMinutes: number): Timestamp {
  const shifted = new Date(time + offsetMinutes * 60_000).toISOString().slice(0, -1);
  const sign = offsetMinutes < 0 ? '-' : '+';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `${shifted}${sign}${hours}:${minutes}`;
}

/** Formats an instant with the device's current offset. */
export function localTimestamp(date: Date = new Date()): Timestamp {
  return formatTimestamp(date.getTime(), -date.getTimezoneOffset());
}
