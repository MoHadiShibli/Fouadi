// Hiding the page to recite it from memory by word, line, ayah or page: the page's words in reading
// order, how far a tap reveals, and the bands that cover what is still hidden. Ayah numbers and
// surah headers stay in sight, so the reciter knows where each ayah ends. Pure.

import type { Rect, Target } from './targets';

export type HideUnit = 'word' | 'line' | 'ayah' | 'page';
export const HIDE_UNITS: readonly HideUnit[] = ['word', 'line', 'ayah', 'page'];

export interface HiddenWord {
  readonly ordinal: number;
  readonly position: number;
  readonly rect: Rect;
}

/** The page's words as they are read. */
export function hideOrder(targets: readonly Target[]): HiddenWord[] {
  const words: HiddenWord[] = [];
  for (const target of targets) {
    if (target.kind === 'word') {
      words.push({ ordinal: target.ordinal, position: target.position, rect: target.rect });
    }
  }
  return words.sort((a, b) => a.ordinal - b.ordinal || a.position - b.position);
}

const sameLine = (a: HiddenWord, b: HiddenWord) => a.rect.y === b.rect.y;

/** How many words are shown after one more tap, from `shown` words shown. */
export function revealNext(order: readonly HiddenWord[], shown: number, unit: HideUnit): number {
  const next = order[shown];
  if (!next) return order.length;
  if (unit === 'word') return shown + 1;
  if (unit === 'page') return order.length;
  let last = shown;
  while (
    last + 1 < order.length &&
    (unit === 'line' ? sameLine(order[last + 1]!, next) : order[last + 1]!.ordinal === next.ordinal)
  ) {
    last += 1;
  }
  return last + 1;
}

/** How many words are shown once everything up to the end of ayah `ordinal` is. */
export function revealThrough(
  order: readonly HiddenWord[],
  shown: number,
  ordinal: number,
): number {
  let through = shown;
  order.forEach((word, index) => {
    if (word.ordinal <= ordinal) through = Math.max(through, index + 1);
  });
  return through;
}

/** A word's place in the Qur'an: its ayah, then where in the ayah. */
export interface WordKey {
  readonly ordinal: number;
  readonly position: number;
}

const precedes = (a: WordKey, b: WordKey) =>
  a.ordinal < b.ordinal || (a.ordinal === b.ordinal && a.position < b.position);

/**
 * How many of the page's words are shown, when `from` is the first word still hidden (one place
 * where hiding begins, the same for every page of the continuous text). Null: nothing shown yet.
 */
export function shownBefore(order: readonly HiddenWord[], from: WordKey | null): number {
  if (!from) return 0;
  let shown = 0;
  for (const word of order) {
    if (!precedes(word, from)) break;
    shown += 1;
  }
  return shown;
}

/** The first word left hidden once `shown` of the page's words are: the next, or just past its last. */
export function hiddenFrom(order: readonly HiddenWord[], shown: number): WordKey | null {
  const next = order[shown];
  if (next) return { ordinal: next.ordinal, position: next.position };
  const last = order[order.length - 1];
  return last ? { ordinal: last.ordinal, position: last.position + 0.5 } : null;
}

/** Whether a word is hidden, when `from` is the first word still hidden (null: all of them). */
export function isHidden(word: WordKey, from: WordKey | null): boolean {
  return from === null || !precedes(word, from);
}

/**
 * Whether an ayah's number is hidden, the numbers being hidden too: until the ayah's last word is
 * revealed (`marker` is the number's own place, the ayah's last).
 */
export function numberHidden(marker: WordKey, from: WordKey | null): boolean {
  return isHidden({ ordinal: marker.ordinal, position: marker.position - 1 }, from);
}

/**
 * One run of hidden words on a line within one ayah: where a line marks what is hidden. The words
 * themselves are left out of the drawing (drawPage, drawText), not covered over, so nothing of them
 * shows past a run however their marks reach.
 */
export function hiddenRuns(
  order: readonly HiddenWord[],
  shown: number,
  /** The numbers hidden too: one run a line, so the gaps never show where an ayah ends. */
  acrossAyat = false,
): Rect[] {
  const bands: Rect[] = [];
  let run: HiddenWord | null = null;
  let left = 0;
  let right = 0;
  const flush = () => {
    if (run) bands.push({ x: left, y: run.rect.y, width: right - left, height: run.rect.height });
  };
  for (const word of order.slice(shown)) {
    if (run && sameLine(run, word) && (acrossAyat || run.ordinal === word.ordinal)) {
      left = Math.min(left, word.rect.x);
      right = Math.max(right, word.rect.x + word.rect.width);
      continue;
    }
    flush();
    run = word;
    left = word.rect.x;
    right = word.rect.x + word.rect.width;
  }
  flush();
  return bands;
}

/**
 * The hidden words with the hidden numbers among them, in reading order, for their runs: with the
 * numbers hidden too, a run reaches over a hidden number's blank, at a line's end as anywhere, so
 * where it stops never shows where an ayah ends.
 */
export function withHiddenNumbers(
  order: readonly HiddenWord[],
  shown: number,
  targets: readonly Target[],
): HiddenWord[] {
  const hidden = order.slice(shown);
  const open = new Set(hidden.map((word) => word.ordinal));
  const numbers = targets.flatMap((target) =>
    target.kind === 'end' && open.has(target.ordinal)
      ? [{ ordinal: target.ordinal, position: Infinity, rect: target.rect }]
      : [],
  );
  return [...hidden, ...numbers].sort((a, b) => a.ordinal - b.ordinal || a.position - b.position);
}

/** The line under a run is this thick, and keeps this far clear of a surah's header. */
export const RUN_LINE = 1.5;
const HEADER_CLEAR = 3;

/**
 * Where each run's line goes: along its foot, lifted clear of a surah header that starts right
 * there, where it vanished into the header's frame.
 */
export function runLines(
  runs: readonly Rect[],
  headers: readonly Rect[],
): { x: number; y: number; width: number }[] {
  return runs.map((run) => {
    let y = run.y + run.height - RUN_LINE;
    for (const header of headers) {
      if (header.y <= y + RUN_LINE + HEADER_CLEAR && header.y + header.height > y) {
        y = Math.min(y, header.y - HEADER_CLEAR - RUN_LINE);
      }
    }
    return { x: run.x, y, width: run.width };
  });
}
