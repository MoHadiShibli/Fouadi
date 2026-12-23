// The فهرس's juz list, after the mushaf's own index and the quran.com apps: each
// juz with its eight quarters of the hizb (أرباع الأحزاب), every quarter by the
// words it opens with. Pure.

import type { Quarter } from '@/storage/content/contentStore';

/** The sign that opens a quarter of the hizb in the printed text. */
const QUARTER_SIGN = '\u06DE';

/**
 * The first `count` words of an ayah, as the mushaf's index quotes it: without the
 * quarter sign before it or the number after it.
 */
export function openingWords(hafs: string, count: number): string {
  return hafs
    .replace(QUARTER_SIGN, '')
    .split(/\s+/)
    .filter((word) => word !== '' && !/^[\u0660-\u0669]+$/.test(word))
    .slice(0, count)
    .join(' ');
}

export interface QuarterEntry extends Quarter {
  /** The hizb it belongs to, 1–60. */
  readonly hizb: number;
  /** Its place in the hizb: 0 opens it; 1, 2, 3 are its quarter, half and three quarters. */
  readonly part: 0 | 1 | 2 | 3;
}

export interface JuzSection {
  readonly juz: number;
  readonly quarters: readonly QuarterEntry[];
}

/** The quarters, eight to a juz. */
export function quarterSections(quarters: readonly Quarter[]): JuzSection[] {
  const sections: JuzSection[] = [];
  for (const quarter of quarters) {
    const index = quarter.number - 1;
    const juz = Math.floor(index / 8) + 1;
    const entry: QuarterEntry = {
      ...quarter,
      hizb: Math.floor(index / 4) + 1,
      part: (index % 4) as QuarterEntry['part'],
    };
    const section = sections[juz - 1];
    if (section) (section.quarters as QuarterEntry[]).push(entry);
    else sections[juz - 1] = { juz, quarters: [entry] };
  }
  return sections;
}
