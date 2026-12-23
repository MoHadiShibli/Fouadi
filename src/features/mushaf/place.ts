// Where the reader is in the Mushaf, kept as an ayah rather than a page number:
// page numbers belong to one mushaf, so the place survives a change of mushaf.
// What the top of a page names: its surah and juz. And the words beside a word, for the word
// card's next and previous. Pure.

import { hizbOfOrdinal, juzOfOrdinal } from '@/quran/divisions';
import { AYAH_COUNT, ordinalOf, surahOfOrdinal } from '@/quran/reference';
import type { PageLine } from '@/storage/content/contentStore';

/** A word of the Qur'an: its ayah and its place in it, as the content database counts. */
export interface WordPlace {
  readonly ordinal: number;
  readonly position: number;
}

export const wordKey = ({ ordinal, position }: WordPlace) => `${ordinal}:${position}`;

/** The words a page shows (not its ayah ends), by wordKey. */
export function pageWordsOf(lines: readonly PageLine[]): ReadonlySet<string> {
  const words = new Set<string>();
  for (const line of lines) {
    for (const unit of line.units) if (!unit.end) words.add(wordKey(unit));
  }
  return words;
}

/**
 * The word after (+1) or before (−1) `word`: along its ayah, else the first word of the next ayah
 * or the last of the one before; null past the Qur'an's first or last word.
 */
export async function wordBeside(
  word: WordPlace,
  step: 1 | -1,
  wordsOf: (ordinal: number) => Promise<readonly { readonly position: number }[]>,
): Promise<WordPlace | null> {
  const here = await wordsOf(word.ordinal);
  const position = word.position + step;
  if (here.some((row) => row.position === position)) return { ordinal: word.ordinal, position };
  const ordinal = word.ordinal + step;
  if (ordinal < 0 || ordinal >= AYAH_COUNT) return null;
  const there = await wordsOf(ordinal);
  const edge = step === 1 ? there[0] : there[there.length - 1];
  return edge ? { ordinal, position: edge.position } : null;
}

/** The ayah a page is remembered by: the first that begins on it, else the one it opens inside. */
export function placeOfPage(lines: readonly PageLine[]): number | null {
  let first: number | null = null;
  for (const line of lines) {
    for (const unit of line.units) {
      if (unit.position === 1) return unit.ordinal;
      first ??= unit.ordinal;
    }
  }
  return first;
}

/** The ayat a page shows, first to last, by ordinal; null for a page with none. */
export function pageSpan(lines: readonly PageLine[]): { from: number; to: number } | null {
  let from = Infinity;
  let to = -Infinity;
  for (const line of lines) {
    for (const unit of line.units) {
      from = Math.min(from, unit.ordinal);
      to = Math.max(to, unit.ordinal);
    }
  }
  return from <= to ? { from, to } : null;
}

export interface PageHeading {
  readonly surah: number;
  readonly juz: number;
  readonly hizb: number;
}

function headingAt(surah: number, ordinal: number): PageHeading {
  return { surah, juz: juzOfOrdinal(ordinal), hizb: hizbOfOrdinal(ordinal) };
}

/** The surah, juz and hizb a page opens in, as the top of a printed page names them. */
export function pageHeading(lines: readonly PageLine[]): PageHeading | null {
  for (const line of lines) {
    const unit = line.units[0];
    if (unit) return headingAt(surahOfOrdinal(unit.ordinal), unit.ordinal);
    if (line.kind === 'surah' && line.surah !== null) {
      return headingAt(line.surah, ordinalOf(line.surah, 1));
    }
  }
  return null;
}

/**
 * The recently read places after jumping from `left` to `opened`: the place left
 * comes first, no place twice, never the one being opened, at most `max`.
 */
export function recentAfter(
  recent: readonly number[],
  left: number,
  opened: number,
  max: number,
): number[] {
  if (left === opened) return [...recent];
  return [left, ...recent.filter((place) => place !== left && place !== opened)].slice(0, max);
}

/**
 * Whether a page the pager reports is one the reader turned to. Android's pager
 * can report, unasked, the page a pager was first created on when a new one is
 * mounted (seen after a jump from search, then a change of view): taking it would
 * move the reader's place. So a page counts when it came with a scroll (the pager
 * moved a moment before), or is the page already shown, or is the first one shown.
 */
export function turnAccepted(turn: {
  readonly shown: number | null;
  readonly next: number;
  readonly scrolling: boolean;
}): boolean {
  return turn.scrolling || turn.shown === null || turn.shown === turn.next;
}
