// The pearl: passing a surah's understanding test earns it, and it holds until the next Ramadan
// begins, so one earned in Ramadan lasts until the following one. Passing again renews it; a later
// failed attempt takes nothing away. Whether it shows also needs the surah held in full
// at an index of 90 or more, which the display decides. Pure.

import type { AppEvent } from './events';
import { DAY_MS, parseTimestamp } from './time';

/**
 * The first day of Ramadan by the Umm al-Qura calendar, by Hijri year. Taken from
 * the calendar as the ICU library implements it, and checked against the
 * published dates for 1445–1447. Pinned here because the phone's JavaScript engine
 * may not carry the calendar; a medal's end date cannot be unknown.
 */
export const RAMADAN_STARTS: Readonly<Record<number, string>> = {
  1439: '2018-05-16',
  1440: '2019-05-06',
  1441: '2020-04-24',
  1442: '2021-04-13',
  1443: '2022-04-02',
  1444: '2023-03-23',
  1445: '2024-03-11',
  1446: '2025-03-01',
  1447: '2026-02-18',
  1448: '2027-02-08',
  1449: '2028-01-28',
  1450: '2029-01-16',
  1451: '2030-01-05',
  1452: '2030-12-26',
  1453: '2031-12-16',
  1454: '2032-12-04',
  1455: '2033-11-23',
  1456: '2034-11-12',
  1457: '2035-11-01',
  1458: '2036-10-21',
  1459: '2037-10-10',
  1460: '2038-09-30',
  1461: '2039-09-19',
  1462: '2040-09-08',
  1463: '2041-08-28',
  1464: '2042-08-17',
  1465: '2043-08-06',
  1466: '2044-07-26',
  1467: '2045-07-16',
  1468: '2046-07-05',
  1469: '2047-06-25',
  1470: '2048-06-13',
  1471: '2049-06-02',
  1472: '2050-05-22',
  1473: '2051-05-12',
  1474: '2052-04-30',
  1475: '2053-04-20',
  1476: '2054-04-09',
  1477: '2055-03-30',
  1478: '2056-03-18',
  1479: '2057-03-07',
  1480: '2058-02-24',
  1481: '2059-02-14',
  1482: '2060-02-04',
  1483: '2061-01-23',
  1484: '2062-01-12',
  1485: '2063-01-01',
  1486: '2063-12-21',
  1487: '2064-12-10',
  1488: '2065-11-29',
  1489: '2066-11-19',
  1490: '2067-11-09',
  1491: '2068-10-28',
  1492: '2069-10-17',
  1493: '2070-10-06',
  1494: '2071-09-25',
  1495: '2072-09-14',
  1496: '2073-09-03',
  1497: '2074-08-24',
  1498: '2075-08-13',
  1499: '2076-08-01',
};

const STARTS = Object.values(RAMADAN_STARTS).sort();
/** The mean lunar year, for dates past the end of the table. */
const LUNAR_YEAR_DAYS = 354.367;

/** Local midnight at the start of a calendar date (YYYY-MM-DD). */
function localMidnight(date: string): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(year, month - 1, day).getTime();
}

/** The start of the first Ramadan that begins on a later day than `time`. */
export function nextRamadanStart(time: number): number {
  const day = new Date(time);
  const dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  for (const date of STARTS) {
    const start = localMidnight(date);
    if (start > dayStart) return start;
  }
  let start = localMidnight(STARTS[STARTS.length - 1]!);
  for (let year = 1; start <= dayStart; year += 1) {
    const exact = localMidnight(STARTS[STARTS.length - 1]!) + year * LUNAR_YEAR_DAYS * DAY_MS;
    const date = new Date(exact);
    start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  }
  return start;
}

export interface Pearl {
  readonly surah: number;
  /** When the test was last passed. */
  readonly passedAt: number;
  /** When the pearl lapses: the start of the next Ramadan after the pass. */
  readonly validUntil: number;
}

/** The pearls valid at `now`, by surah: each surah's latest pass, until its Ramadan. */
export function pearlsOf(events: readonly AppEvent[], now: number): Map<number, Pearl> {
  const latest = new Map<number, number>();
  for (const event of events) {
    if (event.type !== 'understanding.attempted' || !event.passed) continue;
    const at = parseTimestamp(event.recordedAt);
    latest.set(event.surah, Math.max(latest.get(event.surah) ?? 0, at));
  }
  const pearls = new Map<number, Pearl>();
  for (const [surah, passedAt] of latest) {
    const validUntil = nextRamadanStart(passedAt);
    if (now < validUntil) pearls.set(surah, { surah, passedAt, validUntil });
  }
  return pearls;
}
