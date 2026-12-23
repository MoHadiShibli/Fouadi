// The understanding test's questions. Only real sources are asked from, quoted whole: المختصر's aim
// of the surah, its
// «من فوائد الآيات» and its explanation of each ayah, the word meanings, and the ayat
// themselves. Topic questions wait for a source of topic sections (docs/content.md,
// under Planned).
//
// The test is about the surah's meaning: after the aim, the lessons, the ayat's explanations and
// the words take turns, and «أكمل الآية» only fills what they cannot, at most one question in five.
//
// A question asks about the surah directly and names no book; the Qur'an words it asks about are
// shown, a passage by where it begins and where it ends. Every wrong option must still be wrong,
// not merely less right: another surah's aim, a فائدة of another surah (one from this surah's other
// pages could fit these ayat too), another ayah's explanation or ending, the meaning of a word of
// another root. Other wrong options come from the same surah first, then the surahs beside it.
// Pure; the same material and seed give the same quiz.
//
// No option may give the answer away: a word meaning often names the word itself («الرعد: صوت…») or
// ends with its root's origin («وأصل (صَمَد) في اللغة…»). An option shows the meaning up to that
// origin, the source's whole text follows once the question is answered, and a word whose meaning
// still names it is neither asked nor offered. Likewise an ayah whose explanation repeats most of
// its words is not asked.

import { normalizeArabic } from '@/quran/normalize';
import { surahOfOrdinal } from '@/quran/reference';

import { mulberry32, shuffled } from './random';

/** Bumped whenever the same seed would give different questions. */
export const QUIZ_VERSION = 4;
/**
 * A quiz is as long as its surah warrants (al-Baqarah should not have as many questions as
 * al-Ikhlas): from QUIZ_MIN for the shortest surahs to QUIZ_MAX for al-Baqarah, growing with the
 * square root of the surah's words, so a long surah asks more without the test becoming a chore (8
 * to 30). A surah with less material asks what it has.
 */
export const QUIZ_MIN = 8;
export const QUIZ_MAX = 30;
export function quizLength(words: number): number {
  return Math.min(QUIZ_MAX, Math.max(QUIZ_MIN, Math.round(7 + 0.3 * Math.sqrt(words))));
}
const OPTIONS = 4;
/** The most «أكمل الآية» questions in a quiz of `length`: one in five, and only where meaning runs out. */
export const maxContinue = (length: number) => Math.max(1, Math.floor(length / 5));
/** Explanations longer than this make an option too long to read as a choice. */
const MAX_EXPLANATION = 200;
/** The share of right answers that passes. */
const PASS_SHARE = 0.8;
/** Meanings longer than this make an option too long to read as a choice. */
const MAX_MEANING = 160;
/**
 * A word is asked (and offered as a wrong option) only when its root occurs at
 * most this often in the Qur'an, and it is on the list of words judged uncommon
 * in everyday Arabic (src/quran/quiz/uncommon.ts; not well-known words like قل، يكن، لكن). The list
 * was judged from the words within this bound, so a word beyond it was never judged and is never
 * asked.
 */
export const RARE_ROOT = 10;

export interface QuizWord {
  readonly ordinal: number;
  readonly position: number;
  /** The word as the KFGQPC Hafs font draws it. */
  readonly hafs: string;
  readonly meaning: string | null;
  readonly root: string | null;
  /** How often the word's root occurs in the Qur'an; null when it is not one number. */
  readonly rootCount: number | null;
}

export interface QuizFaidah {
  /** The ayat it is printed under. */
  readonly first: number;
  readonly last: number;
  readonly text: string;
}

export interface QuizMaterial {
  readonly surah: number;
  /** Each surah's aim (مقصد السورة), by surah. */
  readonly aims: ReadonlyMap<number, string>;
  /**
   * «من فوائد الآيات» printed under ayat of this surah and of the surahs beside it. Only
   * those printed under this surah's ayat alone are asked; the rest are wrong options.
   */
  readonly fawaid: readonly QuizFaidah[];
  /** المختصر's explanation of each ayah of this surah and of the surahs beside it, by ordinal. */
  readonly explanations: ReadonlyMap<number, string>;
  /** The words of this surah and of the surahs beside it, in order. */
  readonly words: readonly QuizWord[];
  /**
   * The words a reader may not know in everyday Arabic, as `formOf` gives them
   * (src/quran/quiz/uncommon.ts): only these are asked, or offered as wrong options.
   */
  readonly uncommon: ReadonlySet<string>;
}

interface Choice {
  readonly options: readonly string[];
  /** Index of the right option. */
  readonly answer: number;
}

export type Question =
  | ({ readonly kind: 'aim'; readonly surah: number } & Choice)
  | ({
      readonly kind: 'faida';
      readonly first: number;
      readonly last: number;
      /** Where the passage begins, and where it ends (null when it is one ayah), by `opening`. */
      readonly start: string;
      readonly end: string | null;
    } & Choice)
  | ({
      readonly kind: 'tafsir';
      readonly ordinal: number;
      /** The ayah's words, as the KFGQPC Hafs font draws them. */
      readonly ayah: string;
    } & Choice)
  | ({ readonly kind: 'continue'; readonly ordinal: number; readonly shown: string } & Choice)
  | ({
      readonly kind: 'meaning';
      readonly ordinal: number;
      readonly position: number;
      readonly word: string;
      /** The words of its ayah around it: three before and two after, «…» where it goes on. */
      readonly before: string;
      readonly after: string;
      /** The source's whole meaning of the word, shown once the question is answered. */
      readonly full: string;
    } & Choice);

/** The small marks of a pause in the Hafs text (صلى، قلى، م، لا، ج، ∴). */
const PAUSE = /[\u06D6-\u06DB]/;

/**
 * Where an ayah begins, to name a passage by it: its words to the first pause, five at most, then
 * «…» if it goes on.
 */
export function opening(words: readonly string[]): string {
  const pause = words.findIndex((word) => PAUSE.test(word));
  const count = Math.min(pause < 0 ? words.length : pause + 1, 5);
  return count < words.length ? `${words.slice(0, count).join(' ')} …` : words.join(' ');
}

/** Passing takes 80% right, and always allows one mistake: 4 of 5, 5 of 6, 16 of 20. */
export function passes(score: number, total: number): boolean {
  return total > 0 && score >= Math.min(total - 1, Math.ceil(total * PASS_SHARE));
}

/**
 * The right option among wrong ones, placed at random; null when there are not
 * enough wrong options different from it and from each other.
 */
function choice(right: string, wrong: readonly string[], random: () => number): Choice | null {
  const picked: string[] = [];
  for (const option of wrong) {
    if (option !== right && !picked.includes(option)) picked.push(option);
    if (picked.length === OPTIONS - 1) break;
  }
  if (picked.length < OPTIONS - 1) return null;
  const options = shuffled([right, ...picked], random);
  return { options, answer: options.indexOf(right) };
}

/** This surah's items first, then the neighbours', each group shuffled. */
function nearFirst<T>(items: readonly T[], own: (item: T) => boolean, random: () => number): T[] {
  return [
    ...shuffled(items.filter(own), random),
    ...shuffled(
      items.filter((item) => !own(item)),
      random,
    ),
  ];
}

function aimQuestion(material: QuizMaterial, random: () => number): Question | null {
  const aim = material.aims.get(material.surah);
  if (!aim) return null;
  const others = shuffled(
    [...material.aims].filter(([surah]) => surah !== material.surah).map(([, text]) => text),
    random,
  );
  const asked = choice(aim, others, random);
  return asked && { kind: 'aim', surah: material.surah, ...asked };
}

/** A question still to be drawn: null when its material leaves too few wrong options. */
type Ask = () => Question | null;

/**
 * The فوائد printed under this surah's ayat alone, each asked once: a فائدة from every page
 * first, then a second, so the pages take turns. Wrong options are فوائد of other surahs.
 */
function faidaAsks(
  material: QuizMaterial,
  ayat: ReadonlyMap<number, readonly string[]>,
  own: (ordinal: number) => boolean,
  random: () => number,
): Ask[] {
  const spans = new Map<string, QuizFaidah[]>();
  for (const row of material.fawaid) {
    if (!own(row.first) || !own(row.last)) continue;
    const key = `${row.first}-${row.last}`;
    spans.set(key, [...(spans.get(key) ?? []), row]);
  }
  const pages = shuffled([...spans.values()], random).map((rows) => shuffled(rows, random));
  const asks: Ask[] = [];
  for (let turn = 0; pages.some((rows) => rows.length > turn); turn += 1) {
    for (const rows of pages) {
      const right = rows[turn];
      if (!right) continue;
      asks.push(() => {
        const under = new Set(rows.map((row) => row.text));
        const elsewhere = shuffled(
          material.fawaid.filter(
            (row) => !own(row.first) && !own(row.last) && !under.has(row.text),
          ),
          random,
        ).map((row) => row.text);
        const asked = choice(right.text, elsewhere, random);
        const words = (ordinal: number) => ayat.get(ordinal) ?? [];
        return (
          asked && {
            kind: 'faida',
            first: right.first,
            last: right.last,
            start: opening(words(right.first)),
            end: right.last === right.first ? null : opening(words(right.last)),
            ...asked,
          }
        );
      });
    }
  }
  return asks;
}

/** An explanation as an option shows it: without the marks المختصر sets around the words it explains. */
export const explanationOf = (text: string): string =>
  text.replace(/_/g, '').replace(/\s+/g, ' ').trim();

/**
 * A word as the giveaway check compares it: plain letters, without a leading و or ف, nor an
 * ال that leaves three letters or more (الصمد: صمد; الله and الذي stay whole).
 */
function bare(hafs: string): string {
  let word = lettersOf(hafs).join('');
  if (/^[وف]/.test(word) && word.length >= 3) word = word.slice(1);
  if (word.startsWith('ال') && word.length >= 5) word = word.slice(2);
  return word;
}

/**
 * Whether an explanation repeats most of its ayah's words (المختصر often explains an ayah
 * in its own words: «الذي خلق الموت وخلق الحياة…»), and so gives the ayah away.
 */
export function repeatsAyah(explanation: string, words: readonly string[]): boolean {
  const tokens = lettersOf(explanation).map(bare);
  const known = new Set(tokens);
  const repeated = words.filter((hafs) => {
    const word = bare(hafs);
    return known.has(word) || (word.length >= 3 && tokens.some((token) => token.startsWith(word)));
  }).length;
  return repeated * 2 > words.length;
}

/**
 * The ayat of this surah to ask the meaning of, in المختصر's words, each against other
 * ayat's explanations; never an ayah whose explanation repeats most of its words, and
 * never, as a wrong option, the explanation of the same words elsewhere.
 */
function tafsirAsks(
  material: QuizMaterial,
  ayat: ReadonlyMap<number, readonly string[]>,
  own: (ordinal: number) => boolean,
  random: () => number,
): Ask[] {
  const sameWords = new Map([...ayat].map(([ordinal, words]) => [ordinal, words.join(' ')]));
  const explained = [...material.explanations]
    .map(([ordinal, text]) => ({ ordinal, text: explanationOf(text) }))
    .filter(
      ({ ordinal, text }) => ayat.has(ordinal) && text !== '' && text.length <= MAX_EXPLANATION,
    );
  const seen = new Set<string>();
  const asked = shuffled(
    explained.filter(({ ordinal }) => own(ordinal)),
    random,
  ).filter(
    ({ ordinal, text }) =>
      !repeatsAyah(text, ayat.get(ordinal)!) && !seen.has(text) && seen.add(text),
  );
  return asked.map((item) => () => {
    const words = sameWords.get(item.ordinal);
    const others = nearFirst(
      explained.filter(
        ({ ordinal }) => ordinal !== item.ordinal && sameWords.get(ordinal) !== words,
      ),
      ({ ordinal }) => own(ordinal),
      random,
    ).map(({ text }) => text);
    const picked = choice(item.text, others, random);
    return (
      picked && {
        kind: 'tafsir',
        ordinal: item.ordinal,
        ayah: ayat.get(item.ordinal)!.join(' '),
        ...picked,
      }
    );
  });
}

/** The words of each ayah, in order. */
function ayatOf(words: readonly QuizWord[]): Map<number, string[]> {
  const ayat = new Map<number, string[]>();
  for (const word of words) ayat.set(word.ordinal, [...(ayat.get(word.ordinal) ?? []), word.hafs]);
  return ayat;
}

/** Where an ayah of `count` words is cut: its first half is shown. */
const cut = (count: number) => Math.min(Math.ceil(count / 2), 6);

function continueQuestion(
  ordinal: number,
  ayat: ReadonlyMap<number, readonly string[]>,
  own: (ordinal: number) => boolean,
  random: () => number,
): Question | null {
  const words = ayat.get(ordinal)!;
  const at = cut(words.length);
  const endings = nearFirst(
    [...ayat].filter(([other]) => other !== ordinal),
    ([other]) => own(other),
    random,
  ).map(([, other]) => other.slice(cut(other.length)).join(' '));
  const asked = choice(words.slice(at).join(' '), endings, random);
  return asked && { kind: 'continue', ordinal, shown: words.slice(0, at).join(' '), ...asked };
}

/**
 * A meaning that names grammar rather than sense: a particle, a pronoun, an adverb,
 * an interrogative or a demonstrative («حَرْف…», «ظرف زمان…»), in plain letters
 * after its headword («لكن: حرف…») is set aside.
 */
const GRAMMAR = /^(?:حرف|ضمير|ظرف|اسم (?:استفهام|اشاره|موصول|شرط))/;
/** Direction marks and joiners some meanings carry. */
const INVISIBLE = /[\u200c-\u200f]/g;
/** Where a meaning turns from the word's sense to its root's origin («وأصل …»). */
const ORIGIN =
  /\s*و\s*أ[\u064B-\u065F]*ص[\u064B-\u065F]*ل[\u064B-\u065F]*(?:ه[\u064B-\u065F]*|ها)?(?=[\s(:«])/;
const LETTERS = /[\u0621-\u064A]+/g;
/** Letters a root's weak radical may take any of. */
const WEAK = new Set(['ا', 'و', 'ي']);
/** Hamza and the seats it sits on, which spellings of one word differ in. */
const HAMZA_SEATS = /[ءئؤ]/g;
/** A headword the source sets before the sense («البرق: ضوء…»): it names the word. */
const HEADWORD = /^[^\s:،.؛]{1,20}(?:\s[^\s:،.؛]{1,20}){0,2}:\s*/;

/**
 * A word's sense as an option shows it: the source's own text, without a headword
 * before it and up to the root's origin after it.
 */
export function definitionOf(meaning: string): string {
  const text = meaning.replace(INVISIBLE, '').trim().replace(HEADWORD, '');
  const at = text.search(ORIGIN);
  return at > 0 ? text.slice(0, at).replace(/[\s،؛:]+$/, '') : text;
}

/** The words of a text, as plain letters; a hamza's seat is left out (هيئة, هيـٔة). */
const lettersOf = (text: string): string[] =>
  normalizeArabic(text.replace(INVISIBLE, '').replace(HAMZA_SEATS, '')).match(LETTERS) ?? [];

/** A word as plain letters, clitics and all («وَٱلۡعَصۡرِ»: والعصر): how the word lists name it. */
export const formOf = (hafs: string): string => lettersOf(hafs).join('');

/** A root's strong letters, a doubled one once (صرر: ص ر), as a shadda writes it. */
function strongLetters(root: string): string[] {
  const letters: string[] = [];
  for (const letter of lettersOf(root).join('')) {
    if (WEAK.has(letter) || letters[letters.length - 1] === letter) continue;
    letters.push(letter);
  }
  return letters;
}

/** The letters in order within a token, at most `spread` apart: a word of that root. */
function hasRoot(token: string, letters: readonly string[], spread: number): boolean {
  const first = letters[0]!;
  for (let start = token.indexOf(first); start >= 0; start = token.indexOf(first, start + 1)) {
    let at = start;
    for (const letter of letters.slice(1)) {
      at = at < 0 ? at : token.indexOf(letter, at + 1);
    }
    if (at >= 0 && at - start <= spread) return true;
  }
  return false;
}

/**
 * How far apart a root's letters may fall in one of its words. A doubled root of two
 * letters (دمم، عفف) keeps them side by side (الدم، العفة); allowing a gap would find
 * it in unrelated words (دعع in يدفع).
 */
function spreadOf(root: string, strong: readonly string[]): number {
  const raw = lettersOf(root)
    .join('')
    .split('')
    .filter((letter) => !WEAK.has(letter));
  return raw.length > strong.length && strong.length === 2 ? 1 : strong.length + 2;
}

/**
 * Whether a text names a word, and so gives it away: a word of its root, the word
 * itself, or a statement of a root's origin («أصلٌ واحد»).
 */
export function namesWord(
  text: string,
  word: { readonly hafs: string; readonly root: string | null },
): boolean {
  const tokens = lettersOf(text);
  if (tokens.some((token) => /^و?(?:ال)?اصل(?:ه|ها|هم)?$/.test(token))) return true;
  const strong = strongLetters(word.root ?? '');
  const spread = spreadOf(word.root ?? '', strong);
  if (strong.length >= 2 && tokens.some((token) => hasRoot(token, strong, spread))) return true;
  const letters = lettersOf(word.hafs).join('');
  const forms = [letters, letters.replace(/^[وف]?[بكل]?(?:ال)?/, '')].filter(
    (form) => form.length >= 3,
  );
  return tokens.some((token) => forms.some((form) => token.includes(form)));
}

interface Meaningful extends QuizWord {
  readonly meaning: string;
  readonly root: string;
  /** What an option shows: the meaning up to its root's origin. */
  readonly definition: string;
}

/** A word that can be asked, or offered as a wrong option; null when it cannot. */
function meaningfulOf(word: QuizWord, uncommon: ReadonlySet<string>): Meaningful | null {
  if (word.meaning === null || word.root === null || word.root === '') return null;
  if (typeof word.rootCount !== 'number' || word.rootCount > RARE_ROOT) return null;
  if (!uncommon.has(formOf(word.hafs))) return null;
  // A root of one strong letter (لوي، أدي) cannot be found in a meaning by its
  // letters, and a name (هاروت) is paired in its meaning with another: neither is asked.
  if (strongLetters(word.root).length < 2 || lettersOf(word.root).join('').length >= 5) {
    return null;
  }
  const definition = definitionOf(word.meaning);
  if (definition.length < 2 || definition.length > MAX_MEANING) return null;
  // A pronoun's explanation names what it refers to, which other options may name.
  const plain = lettersOf(definition).join(' ');
  if (GRAMMAR.test(plain) || plain.includes('ضمير')) return null;
  if (namesWord(definition, word)) return null;
  return { ...word, meaning: word.meaning, root: word.root, definition };
}

function meaningQuestion(
  word: Meaningful,
  words: readonly Meaningful[],
  all: readonly QuizWord[],
  own: (ordinal: number) => boolean,
  random: () => number,
): Question | null {
  const picked: string[] = [];
  const roots = new Set([word.root]);
  // A word of the same ayah may name the same thing (a pronoun and its noun), so
  // neither it nor the same meaning given elsewhere is offered as wrong.
  const sameAyah = new Set(
    all
      .filter((item) => item.ordinal === word.ordinal && item.meaning !== null)
      .map((item) => definitionOf(item.meaning!)),
  );
  for (const other of nearFirst(words, (item) => own(item.ordinal), random)) {
    if (sameAyah.has(other.definition) || picked.includes(other.definition)) continue;
    if (roots.has(other.root) || other.definition === word.definition) continue;
    // A wrong option that names the word asked about would look right.
    if (namesWord(other.definition, word)) continue;
    roots.add(other.root);
    picked.push(other.definition);
  }
  const asked = choice(word.definition, picked, random);
  if (!asked) return null;
  // Its ayah's words around it, to read it in.
  const ayah = all.filter((item) => item.ordinal === word.ordinal).map((item) => item.hafs);
  const at = all
    .filter((item) => item.ordinal === word.ordinal)
    .findIndex((item) => item.position === word.position);
  const from = Math.max(0, at - 3);
  const to = Math.min(ayah.length, at + 3);
  return {
    kind: 'meaning',
    ordinal: word.ordinal,
    position: word.position,
    word: word.hafs,
    before: [...(from > 0 ? ['…'] : []), ...ayah.slice(from, at)].join(' '),
    after: [...ayah.slice(at + 1, to), ...(to < ayah.length ? ['…'] : [])].join(' '),
    full: word.meaning,
    ...asked,
  };
}

/** The quiz for a surah: the same material and seed give the same questions. */
export function buildQuiz(material: QuizMaterial, seed: number): Question[] {
  const random = mulberry32(seed);
  const own = (ordinal: number) => surahOfOrdinal(ordinal) === material.surah;
  const questions: Question[] = [];
  const length = quizLength(material.words.filter((word) => own(word.ordinal)).length);

  const aim = aimQuestion(material, random);
  if (aim) questions.push(aim);

  const ayat = ayatOf(material.words);
  const endings = shuffled(
    [...ayat].filter(([ordinal, words]) => own(ordinal) && words.length >= 2).map(([o]) => o),
    random,
  );
  const meaningful = material.words.flatMap((word) => {
    const usable = meaningfulOf(word, material.uncommon);
    return usable ? [usable] : [];
  });
  const seenRoots = new Set<string>();
  const meanings = shuffled(
    meaningful.filter((word) => own(word.ordinal)),
    random,
  ).filter((word) => !seenRoots.has(word.root) && seenRoots.add(word.root));

  // The meaning first: the lessons, the ayat's explanations and the words take turns.
  const pools: Ask[][] = shuffled(
    [
      faidaAsks(material, ayat, own, random),
      tafsirAsks(material, ayat, own, random),
      meanings.map(
        (word): Ask =>
          () =>
            meaningQuestion(word, meaningful, material.words, own, random),
      ),
    ],
    random,
  );
  while (questions.length < length && pools.some((pool) => pool.length > 0)) {
    for (const pool of pools) {
      if (questions.length === length) break;
      const next = pool.shift()?.();
      if (next) questions.push(next);
    }
  }
  // «أكمل الآية» fills what the meaning cannot, at most one question in five.
  let continued = 0;
  while (questions.length < length && continued < maxContinue(length) && endings.length > 0) {
    const next = continueQuestion(endings.shift()!, ayat, own, random);
    if (next) {
      questions.push(next);
      continued += 1;
    }
  }
  return shuffled(questions, random);
}
