// Letters per ayah, for the deeds estimate (see scripts/build-letters.mjs for how
// they are counted). Counts only: no Qur'an text is bundled here.

import data from './data/letters.json';
import type { Span } from './ranges';
import { AYAH_COUNT } from './reference';

const counts: readonly number[] = data.surahs.flat();
if (counts.length !== AYAH_COUNT) throw new Error('letters.json does not match the reference');

/** Running totals: letters before each ordinal, so a passage is two lookups. */
const before = new Float64Array(AYAH_COUNT + 1);
for (let ordinal = 0; ordinal < AYAH_COUNT; ordinal += 1) {
  before[ordinal + 1] = before[ordinal]! + counts[ordinal]!;
}

export const LETTERS_TOTAL: number = data.total;

/** The same rule as the build script, for checking it. */
export function countLetters(text: string): number {
  return (text.match(/[\u0621-\u063A\u0641-\u064A\u0671]/gu) ?? []).length;
}

export function lettersOf(ordinal: number): number {
  return counts[ordinal] ?? 0;
}

export function lettersBetween(span: Span): number {
  return before[span.to + 1]! - before[span.from]!;
}
