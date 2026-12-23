// A word of the Hafs text cut into plain and coloured parts, for showing a tajweed rule's
// letters in its colour with React Native text (the Mushaf guide's examples). Pure.

/** Arabic marks that sit on a letter: a coloured part never starts or ends between them. */
const MARK = /[ؐ-ًؚ-ٰٟۖ-ۭ]/;
/** Letters that join only to the letter before them (never to the next). */
const RIGHT_ONLY = new Set([...'اأإآٱدذرزوؤة']);
/** Letters that join (the tatweel among them); the hamza on the line joins neither side. */
const LETTER = /[ؠ-ؿف-يـٮ-ۓ]/;
const ZWJ = '‍';

/** The last letter of `text`, past its marks. */
const lastLetter = (text: string) => [...text].reverse().find((c) => !MARK.test(c)) ?? '';
/** The first letter of `text`, past any marks. */
const firstLetter = (text: string) => [...text].find((c) => !MARK.test(c)) ?? '';
/** Whether the letters either side of a colour's edge are joined in the word. */
const joined = (before: string, after: string) => {
  const a = lastLetter(before);
  const b = firstLetter(after);
  return LETTER.test(a) && a !== 'ء' && !RIGHT_ONLY.has(a) && LETTER.test(b) && b !== 'ء';
};

export interface WordPart {
  text: string;
  readonly coloured: boolean;
}

/**
 * A word cut into plain and coloured parts at its rules' letters. A rule that starts on a
 * vowel mark starts at the letter after it (the mark is the previous letter's vowel); one made
 * of marks alone colours the letter they sit on; every part takes its letter's marks.
 *
 * Android shapes each styled part alone, so a letter at a colour's edge would lose its joined
 * form: a zero-width joiner on both sides of the edge keeps the word joined where it is joined.
 */
export function colourParts(
  text: string,
  spans: readonly (readonly [number, number, ...unknown[]])[],
): WordPart[] {
  const ranges = spans
    .map(([from, to]) => {
      let start = from;
      while (start < to && MARK.test(text[start] ?? '')) start += 1;
      if (start === to) {
        start = from;
        while (start > 0 && MARK.test(text[start] ?? '')) start -= 1;
      }
      let end = Math.max(to, start + 1);
      while (end < text.length && MARK.test(text[end] ?? '')) end += 1;
      return [start, end] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  const parts: WordPart[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    const from = Math.max(start, at);
    if (end <= from) continue;
    if (from > at) parts.push({ text: text.slice(at, from), coloured: false });
    const last = parts[parts.length - 1];
    if (last?.coloured && from === at) last.text += text.slice(from, end);
    else parts.push({ text: text.slice(from, end), coloured: true });
    at = end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), coloured: false });
  for (let index = 1; index < parts.length; index += 1) {
    const before = parts[index - 1]!;
    const after = parts[index]!;
    if (joined(before.text, after.text)) {
      before.text += ZWJ;
      after.text = ZWJ + after.text;
    }
  }
  return parts;
}
