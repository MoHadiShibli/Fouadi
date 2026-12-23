// Tajweed rules for any mushaf drawn with a text font: quran.com marks each word's letters with the
// rule that applies (`<rule class=…>…</rule>`), in a spelling close to, but not always the same as,
// the mushaf's own. The build carries each rule over to the mushaf's spelling letter by letter, so
// the page can colour exactly those letters. Pure.

/** [start, end) in the word's text, and the rule's class name. */
export type RuleSpan = readonly [start: number, end: number, rule: string];

export interface RuledText {
  readonly text: string;
  readonly spans: RuleSpan[];
}

const OPEN = /<rule class=([a-z_-]+)>/y;
const CLOSE = '</rule>';
/** Classes in the markup that only change how a letter is drawn, not a rule. */
const HINTS = new Set(['custom-alef-maksora']);

export function parseRules(markup: string): RuledText {
  let text = '';
  const spans: RuleSpan[] = [];
  const open: { rule: string; start: number }[] = [];
  let index = 0;
  while (index < markup.length) {
    if (markup.startsWith(CLOSE, index)) {
      const rule = open.pop();
      if (!rule) throw new Error(`A rule closes without opening: ${markup}`);
      if (!HINTS.has(rule.rule)) spans.push([rule.start, text.length, rule.rule]);
      index += CLOSE.length;
    } else if (markup[index] === '<') {
      OPEN.lastIndex = index;
      const match = OPEN.exec(markup);
      if (!match) throw new Error(`Unknown markup: ${markup.slice(index, index + 40)}`);
      open.push({ rule: match[1]!, start: text.length });
      index += match[0].length;
    } else {
      text += markup[index];
      index += 1;
    }
  }
  if (open.length > 0) throw new Error(`A rule never closes: ${markup}`);
  return { text, spans: spans.sort((a, b) => a[0] - b[0]) };
}

/** Full-verse Quran Foundation markup, with its sourced ayah-number span removed. */
export function parseVerseRules(markup: string): RuledText {
  return parseRules(
    markup
      .replace(/\s*<span class=end>[\u0660-\u0669\d]+<\/span>\s*$/u, '')
      // The pinned full-verse 32:3 has one broken opening tag. Remove only its
      // markup debris, retaining the sourced letters; no rule is invented.
      .replace('فْتَرَ>ٮٰ</tajweed>', 'فْتَرَٮٰ')
      .replace(/<tajweed class=/g, '<rule class=')
      .replace(/<\/tajweed>/g, '</rule>'),
  );
}

/** A source verse split into its written words, keeping each rule's local offsets. */
function ruledWords(source: RuledText): RuledText[] {
  const words: RuledText[] = [];
  for (const match of source.text.matchAll(/\S+/g)) {
    const start = match.index;
    const end = start + match[0].length;
    // Standalone pause signs are annotations of the previous word.
    if (lettersOf(match[0]).groups.length === 0) continue;
    words.push({
      text: match[0],
      spans: source.spans
        .filter(([from, to]) => from < end && to > start)
        .map(([from, to, rule]) => [
          Math.max(from, start) - start,
          Math.min(to, end) - start,
          rule,
        ]),
    });
  }
  return words;
}

/**
 * Project a full verse onto its mushaf's units. Usually these are one word each;
 * when a layout combines words (8:6 «بعد ما»), map the complete verse and then
 * split by the target's actual unit boundaries, never by the API's array index.
 */
export function mapVerseRules(source: RuledText, target: readonly string[]): (RuleSpan[] | null)[] {
  const words = ruledWords(source);
  if (words.length === target.length)
    return target.map((text, index) => mapRules(words[index]!, text));
  const mapped = mapRules(source, target.join(' '));
  if (mapped === null) return target.map(() => null);
  let at = 0;
  return target.map((text) => {
    const start = at;
    const end = start + text.length;
    at = end + 1;
    return mapped
      .filter(([from, to]) => from < end && to > start)
      .map(([from, to, rule]) => [Math.max(from, start) - start, Math.min(to, end) - start, rule]);
  });
}

/**
 * Marks that ride on a letter: harakat, Qur'anic signs, and the small waw and yaa
 * (U+06E5, U+06E6) that one spelling writes where another writes a mark.
 */
const MARK = new RegExp('[\\p{M}\\u06e5\\u06e6]', 'u');
/**
 * Characters that are no letter of their own: tatweel, joiners, the quarter-hizb
 * sign, the space before a pause mark in IndoPak words, and private-use glyphs a
 * font adds.
 */
const CARRIER = new RegExp('[\\u0640\\u200c\\u200d\\u06de\\s\\ue000-\\uf8ff]');
/** After a space, marks belong to the word's pause sign, not to the letter's colour. */
const SPACE = /\s/;

interface Group {
  /** Where the letter and the marks it is coloured with start and end in the text. */
  readonly start: number;
  end: number;
  readonly base: string;
  /** A space has followed: later marks are the word's, not this letter's. */
  closed: boolean;
  /** A multi-letter font ligature, coloured by its sourced COLR contours. */
  readonly opaque?: boolean;
}

/**
 * IndoPak v4.2.1 word ligatures, identified against the pinned source words.
 * These virtual letters are for alignment only: never expand the displayed
 * spelling, and never paint an entire mixed-colour ligature with a text span.
 */
const LIGATURE_LETTERS: Record<string, string> = {
  '\uf658': 'وليتلطف',
  '\uf664': 'نثى',
  '\uf665': 'نثى',
  '\uf666': 'ثلثى',
  '\uf667': 'لى',
  '\uf668': 'فى',
  '\uf669': 'كى',
};

/**
 * The text as letters, each with the marks that follow it. A mark after a tatweel
 * belongs to the letter before the tatweel; a pause mark after a joiner likewise.
 */
function lettersOf(text: string): { groups: Group[]; owner: number[] } {
  const groups: Group[] = [];
  const owner: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    const ligature = LIGATURE_LETTERS[char];
    if (ligature) {
      for (const base of ligature)
        groups.push({ start: index, end: index + 1, base, closed: true, opaque: true });
      owner.push(groups.length - 1);
      continue;
    }
    // IndoPak's U+F61F is its special initial alef (e.g. 2:180); unlike the
    // font's spacing/annotation PUA it represents a letter of the word.
    if (MARK.test(char) || (CARRIER.test(char) && char !== '\uf61f')) {
      const last = groups.at(-1);
      if (last && SPACE.test(char)) last.closed = true;
      else if (last && !last.closed) last.end = index + 1;
      owner.push(groups.length - 1);
    } else {
      groups.push({ start: index, end: index + 1, base: char, closed: false });
      owner.push(groups.length - 1);
    }
  }
  return { groups, owner };
}

/**
 * Letters two spellings write differently: alef wasla, a hamza on its seat (IndoPak
 * writes the seat and puts the hamza in a mark), a final yaa with or without its
 * dots, and the Persian forms of yaa, kaf and haa that IndoPak uses.
 */
const SAME: Record<string, string> = {
  '\u0671': '\u0627',
  // The full-verse annotation uses this special alef where the print can have
  // a dagger alef (e.g. 1:7 and 2:2).
  '\u0672': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0622': '\u0627',
  '\u0626': '\u064a',
  '\u0624': '\u0648',
  '\u0649': '\u064a',
  '\u06cc': '\u064a',
  '\u06d2': '\u064a',
  '\u06a9': '\u0643',
  '\u06c1': '\u0647',
  '\u06c3': '\u0629',
  // quran.com's custom-alef-maksora hint uses dotless beh for the yaa seat.
  '\u066e': '\u064a',
  '\uf61f': '\u0627',
};
const same = (letter: string): string => SAME[letter] ?? letter;

/** Long vowels one spelling writes as a letter and another as a mark (a dagger alef). */
const LONG_VOWEL = new Set(['\u0627', '\u0648', '\u064a']);
/** Equivalent printed marks in the two spellings, never changes displayed text. */
const SAME_MARK: Record<string, string> = {
  '\u06e5': '\u0657', // small waw / inverted damma
  '\u06e6': '\u0656', // small yaa / subscript alef
  '\u06e7': '\u0656', // small high yaa / subscript alef
  '\u06e4': '\u0653', // small high madd / madd above
  '\u06e1': '\u0652', // small high dotless head of khah / sukun
  '\u064b': '\u0657', // the Hafs font's open fathatan
  '\u064c': '\u065e', // the Hafs font's open dammatan
  '\u064d': '\u0656', // the Hafs font's open kasratan
  '\u06ed': '\u06e2', // small low meem / small high meem (iqlab)
};
const sameMark = (mark: string): string => SAME_MARK[mark] ?? mark;

/**
 * The share of a word's letters that may fail to line up before its rules are not
 * carried over; a long vowel written out in the target does not count.
 */
const MAX_UNALIGNED = 0.2;

/**
 * Pairs the letters of two spellings of one word: for each source letter, the
 * target letter it is, or -1. Longest common subsequence over normalised letters.
 */
function align(source: readonly Group[], target: readonly Group[]): number[] {
  const a = source.map((group) => same(group.base));
  const b = target.map((group) => same(group.base));
  const lengths = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  );
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      lengths[i]![j] =
        a[i] === b[j]
          ? lengths[i + 1]![j + 1]! + 1
          : Math.max(lengths[i + 1]![j]!, lengths[i]![j + 1]!);
    }
  }
  const pairs = new Array<number>(a.length).fill(-1);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pairs[i] = j;
      i += 1;
      j += 1;
    } else if (lengths[i + 1]![j]! >= lengths[i]![j + 1]!) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
}

/**
 * The rules of `source` as spans of `target`, a spelling of the same word: a rule on
 * a letter colours that letter; only explicitly selected marks get a colour.
 * A rule on marks (a madd written on a tatweel or dagger alef) colours their
 * equivalents, or the long vowel the target writes out. Unrelated target marks
 * stay in ink. Null when too few letters line up.
 */
export function mapRules(source: RuledText, target: string): RuleSpan[] | null {
  const from = lettersOf(source.text);
  const to = lettersOf(target);
  const pairs = align(from.groups, to.groups);
  const paired = new Set(pairs);
  const missing = pairs.filter(
    (pair, index) =>
      pair < 0 &&
      !LONG_VOWEL.has(same(from.groups[index]!.base)) &&
      from.groups[index]!.base !== '\u0621',
  ).length;
  const extra = to.groups.filter(
    (group, index) => !paired.has(index) && !LONG_VOWEL.has(same(group.base)),
  ).length;
  if (
    from.groups.length === 0 ||
    missing > Math.floor(MAX_UNALIGNED * from.groups.length) ||
    extra > Math.floor(MAX_UNALIGNED * to.groups.length)
  ) {
    return null;
  }

  const spans: RuleSpan[] = [];
  const markSpans: RuleSpan[] = [];
  const add = (start: number, end: number, rule: string) => {
    const last = spans.at(-1);
    if (last && last[2] === rule && last[1] === start)
      spans[spans.length - 1] = [last[0], end, rule];
    else spans.push([start, end, rule]);
  };
  // Outer rules go first so a nested rule (e.g. silent waw inside madd) keeps
  // its own colour after the spans have been projected and overlaps resolved.
  const ordered = [...source.spans].sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  for (const [start, end, rule] of ordered) {
    const whole = new Set<number>();
    const marks = new Map<number, Set<string>>();
    for (let index = start; index < end; index += 1) {
      const char = source.text[index]!;
      const group = from.owner[index]!;
      if (group < 0 || (CARRIER.test(char) && char !== '\uf61f')) continue;
      if (MARK.test(char)) {
        let set = marks.get(group);
        if (!set) marks.set(group, (set = new Set()));
        set.add(sameMark(char));
      } else {
        whole.add(group);
      }
    }
    for (const group of [...whole].sort((a, b) => a - b)) {
      const target_ = pairs[group]!;
      if (target_ < 0) {
        // A written-out alef in the source can be the target's dagger alef on
        // the previous consonant (e.g. 55:13). Colour that mark, not its carrier.
        if (same(from.groups[group]!.base) === '\u0627' && group > 0) {
          const previous = to.groups[pairs[group - 1] ?? -1];
          if (previous) {
            for (let index = previous.start; index < previous.end; index += 1)
              if (target[index] === '\u0670') markSpans.push([index, index + 1, rule]);
          }
        }
        continue;
      }
      if (to.groups[target_]!.opaque) continue;
      const letter = to.groups[target_]!;
      add(letter.start, letter.start + 1, rule);
      // A precomposed source letter owns its hamza even when the target writes
      // that same letter as a seat followed by a combining hamza. This does not
      // extend the rule to the target's unrelated vowel or pause marks.
      const decomposition = from.groups[group]!.base.normalize('NFD');
      const hamza = /[\u0654\u0655]/u.test(decomposition);
      for (let index = letter.start + 1; index < letter.end; index += 1) {
        const mark = target[index]!;
        if (
          (hamza && /[\u0654\u0655]/u.test(mark)) ||
          (decomposition.length > 1 && decomposition.slice(1).includes(mark))
        )
          markSpans.push([index, index + 1, rule]);
      }
    }
    for (const [group, chars] of marks) {
      const target_ = pairs[group]!;
      if (target_ < 0) continue;
      const letter = to.groups[target_]!;
      if (letter.opaque) continue;
      let found = false;
      for (let index = letter.start; index < letter.end; index += 1) {
        if (chars.has(sameMark(target[index]!))) {
          markSpans.push([index, index + 1, rule]);
          found = true;
        }
      }
      // The target writes the long vowel out as a letter of its own.
      const next = to.groups[target_ + 1];
      if (!found && next && !paired.has(target_ + 1) && LONG_VOWEL.has(same(next.base))) {
        markSpans.push([next.start, next.start + 1, rule]);
        for (let index = next.start + 1; index < next.end; index += 1)
          if (chars.has(sameMark(target[index]!))) markSpans.push([index, index + 1, rule]);
        found = true;
      }
      // In الصلاة/الزكاة, the two spellings place the dagger alef on opposite
      // sides of the silent waw. Match the actual mark on the preceding letter.
      const previous = to.groups[target_ - 1];
      if (
        !found &&
        previous &&
        (chars.has('\u0670') || LONG_VOWEL.has(same(from.groups[group]!.base)))
      ) {
        for (let index = previous.start; index < previous.end; index += 1)
          if (chars.has(sameMark(target[index]!))) markSpans.push([index, index + 1, rule]);
      }
    }
  }
  // A narrower marks-only rule can override the surrounding letter's rule.
  // Resolve overlaps before creating spans: the renderer must never repeat text.
  const colours: (string | undefined)[] = new Array(target.length);
  for (const [start, end, rule] of [...spans, ...markSpans])
    for (let index = start; index < end; index += 1) colours[index] = rule;
  const merged: RuleSpan[] = [];
  for (const [index, rule] of colours.entries()) {
    if (!rule) continue;
    const last = merged.at(-1);
    if (last && last[2] === rule && last[1] === index) {
      merged[merged.length - 1] = [last[0], index + 1, rule];
    } else {
      merged.push([index, index + 1, rule]);
    }
  }
  return merged;
}
