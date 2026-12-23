// Tajweed colouring for a page drawn with a text font (the KFGQPC Hafs typeface, IndoPak):
// the rules quran.com marks on each word, and the colour each is drawn in: the colours the
// 1441 print's own fonts carry, so every print reads in one scheme. Pure.

import { glyphTajweedColor } from './tajweedPalette';

/** Every rule the content database may name, in the order its rows number them. */
export const TAJWEED_RULES = [
  'ham_wasl',
  'laam_shamsiyah',
  'slnt',
  'madda_normal',
  'madda_permissible',
  'madda_necessary',
  'madda_obligatory_mottasel',
  'madda_obligatory_monfasel',
  'qalaqah',
  'ikhafa',
  'ikhafa_shafawi',
  'iqlab',
  'idgham_ghunnah',
  'idgham_wo_ghunnah',
  'idgham_shafawi',
  'idgham_mutajanisayn',
  'idgham_mutaqaribayn',
  'ghunnah',
  // The full-verse source combines the two obligatory-madd classes. Append new
  // names so the indices of the original word-level rules remain unchanged.
  'madda_obligatory',
  // Shown only: worked out from the letters (tafkhimSpans), never stored.
  'tafkhim',
] as const;

export type TajweedRule = (typeof TAJWEED_RULES)[number];

/** The spellings tajweed is carried over to, each drawn with a text font. */
export type TajweedScript = 'hafs' | 'indopak';

/** [start, end) in a word's text as its mushaf draws it, and its rule. */
export type TajweedSpan = readonly [start: number, end: number, rule: TajweedRule];

export function isTajweedRule(value: string): value is TajweedRule {
  return (TAJWEED_RULES as readonly string[]).includes(value);
}

/**
 * One tajweed scheme for every print: the 1441 print's, whose fonts carry their colours (the scheme
 * Tarteel describes). Each rule takes the entry of that print's palette its letters carry, measured
 * on 18 Nov 2026 over all 77,429 words against these rules: a silent letter grey (hamzat al-wasl a
 * lighter grey), the natural madd yellow, the madd before a stop light orange, the joined and
 * separated madd orange-red, the necessary madd dark red, qalqalah light blue, and every nasal
 * letter green: ghunnah, and the noon, tanween or meem of ikhfa, iqlab and idgham with ghunnah.
 * Tafkhim, dark blue in that print, has no rule here.
 */
const ENTRY: Record<TajweedRule, number> = {
  ham_wasl: 15,
  laam_shamsiyah: 2,
  slnt: 2,
  madda_normal: 5,
  madda_permissible: 4,
  madda_necessary: 3,
  madda_obligatory_mottasel: 9,
  madda_obligatory_monfasel: 9,
  madda_obligatory: 9,
  qalaqah: 8,
  ikhafa: 6,
  ikhafa_shafawi: 6,
  iqlab: 6,
  idgham_ghunnah: 6,
  idgham_wo_ghunnah: 2,
  idgham_shafawi: 6,
  idgham_mutajanisayn: 2,
  idgham_mutaqaribayn: 2,
  ghunnah: 6,
  tafkhim: 7,
};

/** The palette entry the 1441 print's fonts draw tafkhim in: heavy letters, dark blue. */
export const TAFKHIM_ENTRY = ENTRY.tafkhim;

export function tajweedColor(rule: TajweedRule, scheme: 'light' | 'dark'): string {
  return glyphTajweedColor(ENTRY[rule], scheme)!;
}

/**
 * Which letter of a rule takes its colour, as the 1441 print colours it. A rule between two
 * letters marks both: the noon, tanween or meem it starts from, and the letter it meets, in the
 * same word or the next. The print colours one of them (measured as above, and as Tarteel's
 * IndoPak page shows): in ikhfa and iqlab the nasal noon, tanween or meem, green, not the letter
 * after it; in idgham with ghunnah the merged noon or tanween grey and the letter it merges into
 * green; in idgham without it the merged noon grey alone; in labial idgham the second meem, green.
 */
const LETTER: Partial<
  Record<TajweedRule, readonly [source: TajweedRule | null, meets: TajweedRule | null]>
> = {
  ikhafa: ['ikhafa', null],
  ikhafa_shafawi: ['ikhafa_shafawi', null],
  iqlab: ['iqlab', null],
  idgham_ghunnah: ['slnt', 'idgham_ghunnah'],
  idgham_wo_ghunnah: ['idgham_wo_ghunnah', null],
  idgham_shafawi: [null, 'idgham_shafawi'],
};

/** Marks that sit on a letter (vowels, tanween, sukun, small letters, the madd sign). */
const MARK = /[ؐ-ًؚ-ٰٟۖ-ࣰۭ-ࣲ]/;
/**
 * Each spelling's tanween, the nasal source of its rule, and the small letters it writes a
 * natural madd with (a full long vowel is not coloured for it). The two fonts encode the same
 * marks differently: the KFGQPC Hafs font writes its open tanween with U+0656, U+0657 and
 * U+065E, which the IndoPak font uses for its standing vowels.
 */
const SPELLING: Readonly<Record<TajweedScript, { tanween: RegExp; smallMadd: RegExp }>> = {
  hafs: {
    tanween: /[\u064B-\u064D\u08F0-\u08F2\u0656\u0657\u065E]/,
    smallMadd: /[\u0670\u06E5\u06E6\u06E7]/,
  },
  indopak: {
    tanween: /[\u064B-\u064D\u08F0-\u08F2]/,
    smallMadd: /[\u0670\u0656\u0657\u06E5\u06E6\u06E7]/,
  },
};

/**
 * The marks that belong to the letter before them and take its colour, as the 1441 print colours
 * a letter whole (its glyphs carry each coloured letter's vowels, shadda and sukun in its colour):
 * vowels, tanween, shadda, sukun, the madd sign, a silent letter's zero. Small letters (a dagger
 * alif, a small waw or yaa, the small meem of iqlab) are coloured as letters of their own, and a
 * stop mark never takes a colour. The IndoPak spelling's standing vowels are small letters; the
 * Hafs spelling's U+0656 and U+0657 are open tanween, marks.
 */
const OWN: Readonly<Record<TajweedScript, RegExp>> = {
  hafs: /[\u064B-\u0657\u065C\u065E\u06DF\u06E0\u06E1\u06EA-\u06EC\u08F0-\u08F2]/,
  indopak: /[\u064B-\u0655\u065C\u06DF\u06E0\u06E1\u06EA-\u06EC\u08F0-\u08F2]/,
};

/** Where the letter at `start` ends, with the marks that take its colour. */
function ownEnd(text: string, start: number, script: TajweedScript): number {
  let end = start + 1;
  while (end < text.length && OWN[script].test(text[end] ?? '')) end += 1;
  return end;
}

/** The letter at `at` with its own marks: [start, end). */
function letterAt(text: string, at: number, script: TajweedScript): readonly [number, number] {
  let start = at;
  while (start > 0 && MARK.test(text[start] ?? '')) start -= 1;
  return [start, ownEnd(text, start, script)];
}

/**
 * A span as the 1441 print colours it: without the marks of the letter before it (the
 * annotations begin a madd on the vowel that leads into it), and with its last letter's own
 * marks (they end a ghunnah before the noon's vowel). A madd written with a small letter colours
 * that letter alone.
 */
function asPrinted(span: TajweedSpan, text: string, script: TajweedScript): TajweedSpan {
  const [start, end, rule] = span;
  const own = OWN[script];
  let from = start;
  if (rule.startsWith('madda')) {
    const small = [...text.slice(start, end)].findIndex((char) =>
      SPELLING[script].smallMadd.test(char),
    );
    if (small >= 0) from = start + small;
  }
  while (from < end && own.test(text[from] ?? '')) from += 1;
  if (from === end) {
    // Marks alone: the letter they sit on.
    from = start;
    while (from > 0 && own.test(text[from] ?? '')) from -= 1;
  }
  let to = Math.max(end, from + 1);
  while (to < text.length && own.test(text[to] ?? '')) to += 1;
  return [from, to, rule];
}

/**
 * Where a two-letter rule's nasal source lies in its span, if it does: a tanween in the span (on
 * the letter carrying it), else a noon, else, for the labial rules, a meem.
 */
function sourceIn(
  text: string,
  start: number,
  end: number,
  rule: TajweedRule,
  script: TajweedScript,
): readonly [number, number] | null {
  for (let at = start; at < end; at += 1) {
    if (SPELLING[script].tanween.test(text[at] ?? '')) return letterAt(text, at, script);
  }
  for (let at = start; at < end; at += 1) {
    const char = text[at] ?? '';
    if (char === 'ن' || (rule.endsWith('shafawi') && char === 'م')) {
      return letterAt(text, at, script);
    }
  }
  return null;
}

/**
 * A word's rules as the page colours them: each two-letter rule on the letter the print colours,
 * and a natural madd only where a small letter writes it (the IndoPak spelling writes some as
 * full letters, which the print does not colour).
 */
export function shownSpans(
  spans: readonly TajweedSpan[],
  text: string,
  script: TajweedScript,
): TajweedSpan[] {
  const { smallMadd } = SPELLING[script];
  const shown: TajweedSpan[] = [];
  for (const [start, end, rule] of spans) {
    if (rule === 'madda_normal' && !smallMadd.test(text.slice(start, end))) continue;
    const letters = LETTER[rule];
    if (!letters) {
      shown.push([start, end, rule]);
      continue;
    }
    if (rule === 'idgham_shafawi') {
      // Always across two words: the meem that begins its word is the second.
      const as = letters[start === 0 ? 1 : 0];
      if (as) shown.push([start, end, as]);
      continue;
    }
    const source = sourceIn(text, start, end, rule, script);
    if (source) {
      if (letters[0]) shown.push([source[0], source[1], letters[0]]);
    } else if (letters[1]) {
      shown.push([start, end, letters[1]]);
    }
  }
  return shown.map((span) => asPrinted(span, text, script));
}

/**
 * Each spelling's vowels and stop marks, as tafkhim reads them. The KFGQPC Hafs font writes its
 * sukun U+06E1 (its U+0652 is the round zero of a silent letter) and its open tanween U+0656,
 * U+0657, U+065E; the IndoPak font writes sukun U+0652 and standing vowels U+0670, U+0656, U+0657.
 */
const VOWELS: Readonly<
  Record<TajweedScript, { heavy: RegExp; light: RegExp; sukun: RegExp; stop: RegExp }>
> = {
  hafs: {
    heavy: /[\u064E\u064F\u064B\u064C\u0657\u065E\u08F0\u08F1]/,
    light: /[\u0650\u064D\u0656\u08F2]/,
    sukun: /[\u06E1]/,
    stop: /[\u06D6\u06D7\u06D8\u06DA\u06DB]/,
  },
  indopak: {
    heavy: /[\u064E\u064F\u064B\u064C\u0670\u0657]/,
    light: /[\u0650\u064D\u0656]/,
    sukun: /[\u0652]/,
    stop: /[\u0615\u06D6\u06D7\u06D8\u06DA\u06DB]/,
  },
};

/** The heavy letters, حروف الاستعلاء (خص ضغط قظ), always read full (Tafsir Center, 23:74). */
const HEAVY = new Set([...'\u062E\u0635\u0636\u063A\u0637\u0642\u0638']);
const QALQALAH = new Set([...'\u0642\u0637\u0628\u062C\u062F']);

interface Letter {
  readonly start: number;
  readonly end: number;
  readonly char: string;
  readonly marks: string;
}

function lettersOf(text: string): Letter[] {
  const letters: Letter[] = [];
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at]!;
    if (MARK.test(char)) {
      const last = letters.pop();
      if (last) letters.push({ ...last, end: at + 1, marks: last.marks + char });
    } else {
      letters.push({ start: at, end: at + 1, char, marks: '' });
    }
  }
  return letters;
}

/** Where a word sits in its reading: the word before it in its ayah, and whether it is stopped on. */
export interface WordPlace {
  readonly before: string;
  readonly stop: boolean;
}

/**
 * The letters of a word read with tafkhim (full, heavy), as the 1441 print's fonts colour them
 * dark blue: worked out from the word's letters and vowels, and checked on 18 Nov 2026 against
 * which of that print's 77,429 words carry the colour (99.95% agree; the rest are stop readings
 * of a ra' and the disjoined letters that open some surahs). The heavy letters always, except one
 * read with qalqalah, sakin or stopped on, which takes that colour; the ra' with a fatha or damma,
 * or sakin after one (or after the kasra of hamzat al-wasl, or before a heavy letter); and the lam
 * of the Name after a fatha or damma. A letter stopped on also takes its qalqalah.
 */
export function tafkhimSpans(
  text: string,
  spans: readonly TajweedSpan[],
  script: TajweedScript,
  place: WordPlace,
): TajweedSpan[] {
  const { heavy, light, sukun, stop: stopMark } = VOWELS[script];
  const stop = place.stop || stopMark.test(text);
  const qalqalah = spans.filter(([, , rule]) => rule === 'qalaqah');
  const letters = lettersOf(text).filter((letter) => !/^[\u0640]$/.test(letter.char));
  const found: TajweedSpan[] = [];
  // A letter as the print colours it: with its own marks.
  const own = (letter: Letter) => ownEnd(text, letter.start, script);
  const lastVowel = (marks: string) => {
    for (const char of [...marks].reverse()) {
      if (heavy.test(char)) return 'heavy';
      if (light.test(char)) return 'light';
    }
    return null;
  };
  const lastVowelOf = (word: string) => lastVowel(word.replace(/\u0671/g, ''));

  // The Name: two lams then a voweled ha that ends the word (or begins اللهم).
  for (let k = 0; k + 2 < letters.length; k += 1) {
    const [first, doubled, ha] = [letters[k]!, letters[k + 1]!, letters[k + 2]!];
    const after = letters[k + 3];
    if (
      first.char === '\u0644' &&
      doubled.char === '\u0644' &&
      ha.char === '\u0647' &&
      doubled.marks.includes('\u0651') &&
      !sukun.test(ha.marks) &&
      (!after || after.char === '\u0645')
    ) {
      const weight =
        lastVowel(text.slice(0, doubled.start).replace(/\u0671/g, '')) ??
        (place.before ? lastVowelOf(place.before) : 'heavy');
      if (weight === 'heavy') found.push([doubled.start, own(doubled), 'tafkhim']);
      break;
    }
  }

  letters.forEach((letter, k) => {
    const last = k === letters.length - 1;
    const inQalqalah = qalqalah.some(([start, end]) => start <= letter.start && letter.start < end);
    if (HEAVY.has(letter.char)) {
      if (inQalqalah) return;
      if (stop && last && QALQALAH.has(letter.char)) return;
      found.push([letter.start, own(letter), 'tafkhim']);
      return;
    }
    if (letter.char !== '\u0631') return;
    if (heavy.test(letter.marks) && !(stop && last)) {
      found.push([letter.start, own(letter), 'tafkhim']);
      return;
    }
    if (light.test(letter.marks) && !(stop && last)) return;
    // Sakin, or stopped on: as the letter before reads.
    const before = letters[k - 1];
    if (!before) {
      found.push([letter.start, own(letter), 'tafkhim']);
      return;
    }
    if ((before.char === '\u064A' || before.char === '\u06CC') && !heavy.test(before.marks)) return;
    if (heavy.test(before.marks)) {
      found.push([letter.start, own(letter), 'tafkhim']);
      return;
    }
    if (light.test(before.marks)) {
      const next = letters[k + 1];
      if (next && HEAVY.has(next.char) && !(stop && k + 1 === letters.length - 1)) {
        found.push([letter.start, own(letter), 'tafkhim']);
      }
      return;
    }
    const further = letters[k - 2];
    if (further && light.test(further.marks)) return;
    found.push([letter.start, own(letter), 'tafkhim']);
  });

  // A qalqalah letter stopped on, which the annotations mark only at an ayah's end.
  const final = letters[letters.length - 1];
  if (
    stop &&
    final &&
    QALQALAH.has(final.char) &&
    !qalqalah.some(([start, end]) => start <= final.start && final.start < end)
  ) {
    found.push([final.start, own(final), 'qalaqah']);
  }
  return found;
}
