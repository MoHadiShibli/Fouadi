// Reads الحفظ الميسر's similar-ayat quotes: runs of text, each with a colour, where
// colour marks the words that are alike or differ. The build keeps the runs as
// written, and also works out which of the ayah's own words are highlighted, so the
// Mushaf can mark them on the page. Pure.

import { normalizeArabic } from '../../src/quran/normalize';
import type { Segment } from '../../src/storage/content/schema';

export type { Segment };

/** Colours that carry no highlight: plain text, a greyed aside, or no class. */
const PLAIN = new Set(['black', 'dimgray', 'unknown']);

export function segmentsOf(content: readonly Record<string, string>[] | undefined): Segment[] {
  const segments: Segment[] = [];
  for (const run of content ?? []) {
    for (const [colour, text] of Object.entries(run)) {
      if (text !== '') segments.push([colour, text]);
    }
  }
  return segments;
}

/**
 * Letters only, without alefs or spaces: the site's spelling, the Uthmani one and
 * the simple one differ mostly in where an alef is written.
 */
export function skeleton(text: string): string {
  return normalizeArabic(text)
    .replace(/[^\u0621-\u064A]/g, '')
    .replace(/ا/g, '');
}

/**
 * The highlighted words as inclusive 1-based position ranges in the ayah. Empty
 * when nothing is highlighted; null when none of the highlighted phrases is found.
 */
export function locateMarks(
  words: readonly string[],
  segments: readonly Segment[],
): [number, number][] | null {
  let ayah = '';
  const owner: number[] = [];
  for (const [index, word] of words.entries()) {
    const letters = skeleton(word);
    ayah += letters;
    for (let count = 0; count < letters.length; count += 1) owner.push(index + 1);
  }

  // A quote may skip words ("...") or run on into the next ayah ("*"); each
  // stretch between those is found on its own.
  const chunks: { text: string; lit: boolean[] }[] = [{ text: '', lit: [] }];
  for (const [colour, text] of segments) {
    for (const [index, piece] of text.split(/\.{2,}|…|\*/).entries()) {
      if (index > 0) chunks.push({ text: '', lit: [] });
      const chunk = chunks.at(-1)!;
      const letters = skeleton(piece);
      chunk.text += letters;
      for (let count = 0; count < letters.length; count += 1) chunk.lit.push(!PLAIN.has(colour));
    }
  }

  // Stretches are looked for in order, each after the one before. One that is not
  // there (the quote ran on into the next ayah) is passed over.
  const marked = new Set<number>();
  let cursor = 0;
  let missed = false;
  for (const chunk of chunks) {
    if (chunk.text === '') continue;
    const at = ayah.indexOf(chunk.text, cursor);
    if (at < 0) {
      missed ||= chunk.lit.includes(true);
      continue;
    }
    for (const [offset, lit] of chunk.lit.entries()) {
      if (lit) marked.add(owner[at + offset]!);
    }
    cursor = at + chunk.text.length;
  }
  if (missed && marked.size === 0) return null;

  const ranges: [number, number][] = [];
  for (const position of [...marked].sort((a, b) => a - b)) {
    const last = ranges.at(-1);
    if (last && last[1] === position - 1) last[1] = position;
    else ranges.push([position, position]);
  }
  return ranges;
}
