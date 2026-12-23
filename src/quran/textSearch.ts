// Searching the Qur'an's text. Queries are matched against each ayah in its everyday spelling
// (Tanzil's simple text, which is how people type), and found words are lit in the Mushaf's own
// spelling, word by word: by position where the two spellings split an ayah into the same words,
// else by the word's letters. A cascade, each stage tried only when the one before found nothing:
// the phrase in order, then all its words in any order (the last as a prefix), then
// part of a word, then words one slip away, and for Latin letters the English
// meaning. Pure; the index is built once from the content database.

import { normalizeArabic } from './normalize';
import { surahOfOrdinal } from './reference';

export interface TextRow {
  readonly ordinal: number;
  /** The ayah in everyday spelling. */
  readonly simple: string;
  /** The Mushaf's spelling of each word, by position (1 first). */
  readonly words: readonly string[];
  /** The ayah's English meaning, for Latin-letter queries. */
  readonly english?: string;
}

interface Entry {
  readonly ordinal: number;
  /** Folded everyday-spelling tokens. */
  readonly tokens: readonly string[];
  /** Folded Mushaf-spelling words, by position − 1. */
  readonly words: readonly string[];
  /** True when tokens and words are the same words, one for one. */
  readonly aligned: boolean;
  readonly english: string;
}

export interface TextIndex {
  readonly entries: readonly Entry[];
  /** Every distinct folded token, for near matches. */
  readonly vocabulary: readonly string[];
}

export type SearchStage = 'phrase' | 'words' | 'part' | 'near' | 'meaning' | 'none';

export interface TextHit {
  readonly ordinal: number;
  /** Word positions to light, 1 first; empty for a match in the meaning. */
  readonly positions: readonly number[];
  /** Times the query occurs in the ayah. */
  readonly count: number;
}

export interface TextResult {
  readonly stage: SearchStage;
  readonly hits: readonly TextHit[];
  readonly occurrences: number;
  readonly surahs: number;
}

/** Signs the Mushaf sets between words (rub' al-hizb, sajdah) and direction marks. */
const NOT_WORDS = /[۞۩‎‏]/g;

export function fold(text: string): string {
  return normalizeArabic(text.replace(NOT_WORDS, ' '));
}

const split = (text: string) => (text === '' ? [] : text.split(' '));

export function buildTextIndex(rows: readonly TextRow[]): TextIndex {
  const vocabulary = new Set<string>();
  const entries = rows.map((row) => {
    const tokens = split(fold(row.simple));
    const words = row.words.map((word) => fold(word));
    for (const token of tokens) vocabulary.add(token);
    return {
      ordinal: row.ordinal,
      tokens,
      words,
      aligned: tokens.length === words.length,
      english: (row.english ?? '').toLowerCase(),
    };
  });
  return { entries, vocabulary: [...vocabulary] };
}

/** What may be written onto the front of a word: و/ف, then ب/ك/ل/س, then the article. */
const CLITICS = /^[وف]?(?:لل|[بكلس]?(?:ال)?)$/;

/** The word, or the word with clitics written onto its front. */
export function matchesWord(token: string, word: string): boolean {
  if (token.endsWith(word) && CLITICS.test(token.slice(0, token.length - word.length))) {
    return true;
  }
  // ل before the article drops its alef (للصلاة = ل + الصلاة).
  if (!word.startsWith('ال')) return false;
  const bare = word.slice(2);
  return token.endsWith(bare) && /^[وف]?لل$/.test(token.slice(0, token.length - bare.length));
}

/** A word that begins with `start`, clitics allowed. */
function startsWord(token: string, start: string): boolean {
  for (let cut = 0; cut <= Math.min(4, token.length); cut += 1) {
    if (CLITICS.test(token.slice(0, cut)) && token.slice(cut).startsWith(start)) return true;
  }
  return false;
}

type Test = (token: string, word: string) => boolean;

/** Token indexes where each query word matches, for a test per word. */
function matchAll(tokens: readonly string[], query: readonly string[], tests: readonly Test[]) {
  const found: number[][] = query.map((word, i) =>
    tokens.flatMap((token, at) => (tests[i]!(token, word) ? [at] : [])),
  );
  return found.every((list) => list.length > 0) ? found : null;
}

/** Start indexes where the query words follow one another. */
function phraseStarts(tokens: readonly string[], query: readonly string[]): number[] {
  const starts: number[] = [];
  for (let at = 0; at + query.length <= tokens.length; at += 1) {
    if (query.every((word, i) => matchesWord(tokens[at + i]!, word))) starts.push(at);
  }
  return starts;
}

const strip = (word: string, letters: RegExp) => word.replace(letters, '');
const LONG_VOWELS = /[اء]/g;
const ALL_VOWELS = /[اويء]/g;

/** Mushaf words that spell a query word, where the spellings split differently. */
function spelledAt(words: readonly string[], word: string): number[] {
  for (const letters of [LONG_VOWELS, ALL_VOWELS]) {
    const target = strip(word, letters);
    if (target.length < (letters === ALL_VOWELS ? 2 : 1)) continue;
    const hits = words.flatMap((mushaf, at) => {
      const shape = strip(mushaf, letters);
      return shape.endsWith(target) && shape.length - target.length <= 3 ? [at] : [];
    });
    if (hits.length > 0) return hits;
  }
  return [];
}

/** Word positions to light for matched token indexes (and the query words). */
function positionsOf(entry: Entry, at: readonly number[], query: readonly string[]): number[] {
  const indexes = entry.aligned ? at : query.flatMap((word) => spelledAt(entry.words, word));
  return [...new Set(indexes)].sort((a, b) => a - b).map((i) => i + 1);
}

function result(stage: SearchStage, hits: TextHit[]): TextResult {
  if (hits.length === 0) return { stage: 'none', hits: [], occurrences: 0, surahs: 0 };
  return {
    stage,
    hits,
    occurrences: hits.reduce((sum, hit) => sum + hit.count, 0),
    surahs: new Set(hits.map((hit) => surahOfOrdinal(hit.ordinal))).size,
  };
}

function byWords(index: TextIndex, query: readonly string[], tests: readonly Test[]): TextHit[] {
  return index.entries.flatMap((entry) => {
    const found = matchAll(entry.tokens, query, tests);
    if (!found) return [];
    return [
      {
        ordinal: entry.ordinal,
        positions: positionsOf(entry, found.flat(), query),
        count: Math.min(...found.map((list) => list.length)),
      },
    ];
  });
}

/** Damerau–Levenshtein distance (adjacent swaps count one), stopping past `limit`. */
export function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const rows: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i += 1) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, rows[i - 2]![j - 2]! + 1);
      }
      rows[i]![j] = value;
      best = Math.min(best, value);
    }
    if (best > limit) return limit + 1;
  }
  return rows[a.length]![b.length]!;
}

const nearLimit = (word: string) => (word.length >= 7 ? 2 : 1);

const DIGIT = /[0-9٠-٩۰-۹]/;

export function searchText(index: TextIndex, raw: string): TextResult {
  if (/[a-z]/i.test(raw)) {
    const terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return result('none', []);
    const hits = index.entries.flatMap((entry) =>
      entry.english !== '' && terms.every((term) => entry.english.includes(term))
        ? [{ ordinal: entry.ordinal, positions: [], count: 1 }]
        : [],
    );
    return result('meaning', hits);
  }
  const query = split(fold(raw));
  // The text holds no numbers, and a lone digit is one slip from the lone letters (ص، ق، ن).
  if (query.length === 0 || DIGIT.test(raw)) return result('none', []);

  const phrase = index.entries.flatMap((entry) => {
    const starts = phraseStarts(entry.tokens, query);
    if (starts.length === 0) return [];
    const at = starts.flatMap((start) => query.map((_, i) => start + i));
    return [
      { ordinal: entry.ordinal, positions: positionsOf(entry, at, query), count: starts.length },
    ];
  });
  if (phrase.length > 0) return result('phrase', phrase);

  const last = query.length - 1;
  const words = byWords(
    index,
    query,
    query.map((_, i) => (i === last ? startsWord : matchesWord)),
  );
  if (words.length > 0) return result('words', words);

  const part = byWords(
    index,
    query,
    query.map(() => (token: string, word: string) => token.includes(word)),
  );
  if (part.length > 0) return result('part', part);

  // Each query word stands for the vocabulary words one slip from it.
  const near = query.map((word) =>
    index.vocabulary.filter((token) => distance(token, word, nearLimit(word)) <= nearLimit(word)),
  );
  if (near.some((options) => options.length === 0)) return result('none', []);
  const close = index.entries.flatMap((entry) => {
    const found = near.map((options) =>
      entry.tokens.flatMap((token, at) => (options.includes(token) ? [at] : [])),
    );
    if (!found.every((list) => list.length > 0)) return [];
    const spelled = found.map((list) => entry.tokens[list[0]!]!);
    return [
      {
        ordinal: entry.ordinal,
        positions: positionsOf(entry, found.flat(), spelled),
        count: Math.min(...found.map((list) => list.length)),
      },
    ];
  });
  return result('near', close);
}
