// Associate already-shaped glyph outlines with the sourced character rules.
// This never shapes text or invents a tajweed rule. It only recovers the logical
// inputs of a font's glyph, including marks consumed into a ligature.

import type { TajweedRule, TajweedSpan } from './tajweed';

export interface GlyphPart {
  /** UTF-16 offsets in the glyph's logical input text. Empty for decoration. */
  readonly source: readonly number[];
  /** The original outline in font units, positive Y upwards. */
  readonly path: string;
}

export interface SemanticGlyph {
  readonly text: string;
  readonly mark?: boolean;
  readonly parts?: readonly GlyphPart[];
}

export interface GlyphLayers {
  readonly unitsPerEm: number;
  readonly glyphs: Readonly<Record<string, SemanticGlyph>>;
}

export interface GlyphOccurrence {
  readonly glyph: number;
  /** UTF-8 index in the paragraph, as reported by the shaping engine. */
  readonly cluster: number;
}

export interface GlyphColors {
  readonly rule: TajweedRule | undefined;
  /** One colour per exact outline part, in its published order. */
  readonly parts: readonly (TajweedRule | undefined)[];
  /** The original target offsets associated with the glyph's input offsets. */
  readonly source: readonly (number | undefined)[];
  /** A colour-font PUA glyph already carries its own exact sourced layers. */
  readonly nativeColor: boolean;
  /** Missing semantics or a part that still crosses different source rules. */
  readonly unresolved: boolean;
}

interface Token {
  readonly value: string;
  readonly offset: number;
}

const inputCache = new WeakMap<GlyphLayers, Map<string, readonly Token[]>>();

function inputOf(layers: GlyphLayers, glyph: number): readonly Token[] {
  let cache = inputCache.get(layers);
  if (!cache) {
    cache = new Map();
    inputCache.set(layers, cache);
  }
  const key = String(glyph);
  let input = cache.get(key);
  if (!input) {
    input = tokens(layers.glyphs[key]?.text ?? '');
    cache.set(key, input);
  }
  return input;
}

const FORMS: Readonly<Record<string, string>> = {
  '\u0649': '\u064a',
  '\u06cc': '\u064a',
  '\u06d2': '\u064a',
  '\u06a9': '\u0643',
  '\u06c1': '\u0647',
  '\u06c3': '\u0629',
  '\u0671': '\u0627',
  '\u066e': '\u064a',
  '\uf61f': '\u0627',
};

// Source-font PUA word ligatures: comparison only; displayed text is untouched.
const PUA: Readonly<Record<string, string>> = {
  '\uf658': 'وليتلطف',
  '\uf664': 'نثى',
  '\uf665': 'نثى',
  '\uf666': 'ثلثى',
  '\uf667': 'لى',
  '\uf668': 'فى',
  '\uf669': 'كى',
};
const isPrivate = (char: string) => /[\ue000-\uf8ff]/u.test(char);

/** Canonical ordering, while retaining the original character's UTF-16 offset. */
function tokens(text: string, base = 0): Token[] {
  const original: Token[] = [];
  let offset = base;
  for (const char of text) {
    for (const expanded of (PUA[char] ?? char).normalize('NFKD')) {
      if (expanded === '\u200c' || expanded === '\u200d') continue;
      original.push({ value: FORMS[expanded] ?? expanded, offset });
    }
    offset += char.length;
  }
  const ordered = original
    .map((token) => token.value)
    .join('')
    .normalize('NFD');
  const remaining = [...original];
  return [...ordered].map((value) => {
    const at = remaining.findIndex((token) => token.value === value);
    return remaining.splice(at, 1)[0]!;
  });
}

function byteOffsets(text: string): Map<number, number> {
  const result = new Map<number, number>();
  let utf8 = 0;
  let utf16 = 0;
  for (const char of text) {
    result.set(utf8, utf16);
    const code = char.codePointAt(0)!;
    utf8 += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    utf16 += char.length;
  }
  result.set(utf8, utf16);
  return result;
}

/**
 * Display canonically composing ا + ◌ٓ consistently with the single letter آ.
 * This only carries an existing madd colour to its otherwise unruled composing
 * mark. The quoted text, stored spans and all other mark colours stay untouched.
 */
function canonicalMaddColors(text: string, rules: (TajweedRule | undefined)[]): void {
  for (let base = 0; base < text.length; base += 1) {
    const rule = rules[base];
    if (text[base] !== '\u0627' || !rule?.startsWith('madda_')) continue;
    let at = base + 1;
    while (at < text.length) {
      const mark = String.fromCodePoint(text.codePointAt(at)!);
      if (!/\p{M}/u.test(mark)) break;
      if (mark === '\u0653' && rules[at] === undefined) {
        const before = text.slice(base, at).normalize('NFC');
        const after = text.slice(base, at + mark.length).normalize('NFC');
        // NFC handles intervening marks and composition blockers. A second
        // madd mark cannot reuse an alef that has already composed with one.
        if (!before.startsWith('\u0622') && after.startsWith('\u0622')) rules[at] = rule;
      }
      at += mark.length;
    }
  }
}

/**
 * Recover source character ownership for each shaped glyph. A body ligature
 * consumes its GSUB inputs first, leaving independent marks for the mark glyphs.
 * Canonical ordering handles fonts that combine shadda and a vowel in one glyph.
 */
export function glyphColors(
  text: string,
  spans: readonly TajweedSpan[],
  occurrences: readonly GlyphOccurrence[],
  layers: GlyphLayers,
): GlyphColors[] {
  const rules: (TajweedRule | undefined)[] = new Array(text.length);
  for (const [start, end, rule] of spans)
    for (let index = start; index < end; index += 1) rules[index] = rule;
  canonicalMaddColors(text, rules);
  const offsets = byteOffsets(text);
  const starts = [...new Set(occurrences.map((glyph) => glyph.cluster))].sort((a, b) => a - b);
  const totalBytes = Math.max(...offsets.keys());
  const ends = new Map(starts.map((start, index) => [start, starts[index + 1] ?? totalBytes]));
  const groups = new Map<number, number[]>();
  occurrences.forEach((glyph, index) => {
    const group = groups.get(glyph.cluster) ?? [];
    group.push(index);
    groups.set(glyph.cluster, group);
  });
  const result: GlyphColors[] = occurrences.map(() => ({
    rule: undefined,
    parts: [],
    source: [],
    nativeColor: false,
    unresolved: true,
  }));

  for (const [cluster, indices] of groups) {
    const start = offsets.get(cluster);
    const end = offsets.get(ends.get(cluster)!);
    if (start === undefined || end === undefined) continue;
    const available = tokens(text.slice(start, end), start);
    const used = new Set<number>();
    const inputs = new Map(
      indices.map((index) => [index, inputOf(layers, occurrences[index]!.glyph)]),
    );
    // The shaped order is visual RTL order. For equally long inputs, consume
    // logical order so repeated marks within a shared cluster stay attached.
    const ordered = [...indices].sort(
      (a, b) => inputs.get(b)!.length - inputs.get(a)!.length || b - a,
    );
    for (const index of ordered) {
      const metadata = layers.glyphs[String(occurrences[index]!.glyph)];
      const input = inputs.get(index)!;
      const source: (number | undefined)[] = new Array(metadata?.text.length ?? 0);
      const matched: number[] = [];
      let cursor = 0;
      let complete = input.length > 0;
      for (const token of input) {
        const at = available.findIndex(
          (candidate, candidateIndex) =>
            candidateIndex >= cursor &&
            !used.has(candidateIndex) &&
            candidate.value === token.value,
        );
        if (at < 0) {
          complete = false;
          break;
        }
        matched.push(at);
        source[token.offset] = available[at]!.offset;
        cursor = at + 1;
      }
      if (complete) matched.forEach((at) => used.add(at));
      else source.fill(undefined);

      const colorOf = (selected: readonly (number | undefined)[]) => {
        const colors = new Set(selected.map((at) => (at === undefined ? undefined : rules[at])));
        return { rule: colors.size === 1 ? [...colors][0] : undefined, mixed: colors.size > 1 };
      };
      const whole = colorOf(source);
      const partColors = (metadata?.parts ?? []).map((part) =>
        colorOf(part.source.map((at) => source[at])),
      );
      const nativeColor =
        complete &&
        source.some((at) => at !== undefined) &&
        source.every((at) => at === undefined || isPrivate(text[at]!));
      result[index] = {
        rule: whole.rule,
        parts: partColors.map((part) => part.rule),
        source,
        nativeColor,
        unresolved:
          !complete || (metadata?.parts ? partColors.some((part) => part.mixed) : whole.mixed),
      };
    }
  }
  return result;
}
