// Small text helpers for the content build. Pure.

import { normalizeArabic } from '../../src/quran/normalize';

export interface Footnoted {
  /** The text, with each footnote replaced by ⟦n⟧ (n counts from 1). */
  readonly body: string;
  readonly notes: string[];
}

/**
 * Tafsir Center marks a footnote ¬like this¥ inside the text. The footnote is the
 * source's own reference and grading, so it is kept whole and only moved out.
 */
export function splitFootnotes(source: string): Footnoted {
  const notes: string[] = [];
  let body = '';
  let open = -1;
  const text = source.replace(/\r\n?/g, '\n');
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '¬') {
      if (open >= 0) throw new Error('A footnote opens inside another');
      open = index;
    } else if (char === '¥') {
      if (open < 0) throw new Error('A footnote closes without opening');
      notes.push(text.slice(open + 1, index).trim());
      body += `⟦${notes.length}⟧`;
      open = -1;
    } else if (open < 0) {
      body += char;
    }
  }
  if (open >= 0) throw new Error('A footnote never closes');
  return {
    body: body
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    notes,
  };
}

/**
 * A surah's long texts (on its names, on its revelation): three of them reach the
 * source's 32,767-character limit and stop inside a footnote, and one has a stray
 * footnote mark inside another. A cut text is quoted up to where its unfinished
 * footnote began, and marked `cut` so the app can say the source's text ends there.
 */
export function splitLongFootnotes(source: string): Footnoted & { readonly cut: boolean } {
  const notes: string[] = [];
  let body = '';
  let open = -1;
  const text = source.replace(/\r\n?/g, '\n');
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '¬') {
      if (open < 0) open = index;
    } else if (char === '¥') {
      if (open < 0) throw new Error('A footnote closes without opening');
      notes.push(text.slice(open + 1, index).trim());
      body += `⟦${notes.length}⟧`;
      open = -1;
    } else if (open < 0) {
      body += char;
    }
  }
  return {
    body: body
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    notes,
    cut: open >= 0,
  };
}

const letters = (word: string): string => normalizeArabic(word).replace(/ /g, '');

/**
 * For each word of `ours`, the indexes of the words of `theirs` it shares letters
 * with. Two sources split a few ayat differently («بَعْدَ مَا» as one unit or two);
 * they must still spell the same letters.
 */
export function alignWords(ours: readonly string[], theirs: readonly string[]): number[][] {
  const owner: number[] = [];
  let theirText = '';
  for (const [index, word] of theirs.entries()) {
    const text = letters(word);
    theirText += text;
    for (let count = 0; count < text.length; count += 1) owner.push(index);
  }
  let ourText = '';
  const spans = ours.map((word) => {
    const text = letters(word);
    const from = ourText.length;
    ourText += text;
    return [from, ourText.length] as const;
  });
  if (ourText !== theirText) throw new Error('The two word lists spell different letters');
  return spans.map(([from, to]) => [...new Set(owner.slice(from, to))]);
}
