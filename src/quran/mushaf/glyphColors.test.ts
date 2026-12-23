import { describe, expect, it } from 'vitest';

import { glyphColors, type GlyphLayers } from './glyphColors';
import type { TajweedSpan } from './tajweed';

const ALEF_MADD_LAYERS: GlyphLayers = {
  unitsPerEm: 2048,
  glyphs: {
    1: {
      text: 'آ',
      parts: [
        { source: [0], path: 'alef' },
        { source: [1], path: 'madd' },
      ],
    },
    2: { text: 'َ', mark: true },
    3: { text: 'ّ', mark: true },
    4: { text: 'ٓ', mark: true },
  },
};

describe('colours on the original shaped glyph outlines', () => {
  it('resolves the first wrapped native line using painted-blob clusters', () => {
    // Samsung SM-S921B / Skia m154: extendedVisit reported these same four
    // displayed glyphs with bytes 66,65,63,61 on the first page-3 text line.
    // The regular painted-blob visitor retains their actual source bytes.
    const result = glyphColors(
      'إِنَّ ٱلَّذِينَ كَفَرُواْ سَوَآءٌ',
      [[2, 4, 'ghunnah']],
      [
        { glyph: 287, cluster: 6 },
        { glyph: 96, cluster: 4 },
        { glyph: 106, cluster: 2 },
        { glyph: 63, cluster: 0 },
      ],
      {
        unitsPerEm: 2048,
        glyphs: {
          287: {
            text: 'َّ',
            parts: [
              { source: [0], path: 'shadda' },
              { source: [1], path: 'fatha' },
            ],
          },
          96: { text: 'ن' },
          106: { text: 'ِ', mark: true },
          63: { text: 'إ' },
        },
      },
    );
    expect(result[0]!.parts).toEqual(['ghunnah', undefined]);
    expect(result[1]!.rule).toBe('ghunnah');
    expect(result[2]!.rule).toBeUndefined();
    expect(result[3]!.source).toEqual([0, 0]);
    expect(result.every((glyph) => !glyph.unresolved)).toBe(true);
  });

  it('colours only the dagger in the Hafs الرحمن compound, preserving its noon', () => {
    // KFGQPC Hafs v18: actual glyph IDs and UTF-8 cluster starts from shaping
    // the pinned 1:3 spelling. Glyph 610 consumes حۡمَٰنِ in one outline.
    const layers: GlyphLayers = {
      unitsPerEm: 2048,
      glyphs: {
        610: {
          text: 'حۡمَٰنِ',
          parts: [
            { source: [0, 2, 5], path: 'body' },
            { source: [4], path: 'dagger' },
          ],
        },
        287: { text: 'َّ', mark: true },
        331: { text: 'ر' },
        438: { text: 'ل' },
        139: { text: 'ٱ' },
      },
    };
    const result = glyphColors(
      'ٱلرَّحۡمَٰنِ',
      [
        [0, 1, 'ham_wasl'],
        [1, 2, 'laam_shamsiyah'],
        [9, 10, 'madda_normal'],
      ],
      [
        { glyph: 610, cluster: 10 },
        { glyph: 287, cluster: 6 },
        { glyph: 331, cluster: 4 },
        { glyph: 438, cluster: 2 },
        { glyph: 139, cluster: 0 },
      ],
      layers,
    );
    expect(result[0]!.parts).toEqual([undefined, 'madda_normal']);
    expect(result[0]!.source[4]).toBe(9);
    expect(result[3]!.rule).toBe('laam_shamsiyah');
    expect(result[4]!.rule).toBe('ham_wasl');
    expect(result.every((glyph) => !glyph.unresolved)).toBe(true);
  });

  it('separates a coloured yaa and sukun from an uncoloured noon in IndoPak', () => {
    // IndoPak glyph 648 (uniFC94) is yaa–noon; the sukun is an independent
    // glyph sharing that ligature's HarfBuzz cluster, not part of its body.
    const result = glyphColors(
      'یْنَ',
      [[0, 2, 'madda_permissible']],
      [
        { glyph: 62, cluster: 0 },
        { glyph: 648, cluster: 0 },
      ],
      {
        unitsPerEm: 2048,
        glyphs: {
          62: { text: 'ْ', mark: true },
          648: {
            text: 'ين',
            parts: [
              { source: [0], path: 'yaa' },
              { source: [1], path: 'noon' },
            ],
          },
        },
      },
    );
    expect(result[0]!.rule).toBe('madda_permissible');
    expect(result[1]!.parts).toEqual(['madda_permissible', undefined]);
    expect(result.every((glyph) => !glyph.unresolved)).toBe(true);
  });

  it('keeps shadda and fatha distinct when the font combines them in one glyph', () => {
    const result = glyphColors(
      'نَّا',
      [
        [0, 2, 'ghunnah'],
        [2, 4, 'madda_necessary'],
      ],
      [
        { glyph: 287, cluster: 2 },
        { glyph: 10, cluster: 0 },
        { glyph: 11, cluster: 6 },
      ],
      {
        unitsPerEm: 2048,
        glyphs: {
          287: {
            text: 'َّ',
            mark: true,
            parts: [
              { source: [0], path: 'shadda' },
              { source: [1], path: 'fatha' },
            ],
          },
          10: { text: 'ن' },
          11: { text: 'ا' },
        },
      },
    );
    expect(result[0]!.parts).toEqual(['ghunnah', 'madda_necessary']);
    expect(result[0]!.source).toEqual([1, 2]);
    expect(result.every((glyph) => !glyph.unresolved)).toBe(true);
  });

  it('retains UTF-16 source offsets after an ASCII prefix and a supplementary character', () => {
    const result = glyphColors(
      '1 😀 بِهٖۤ',
      [[8, 10, 'madda_obligatory']],
      [
        { glyph: 66, cluster: 13 },
        { glyph: 126, cluster: 15 },
      ],
      {
        unitsPerEm: 2048,
        glyphs: {
          66: { text: 'ٖ', mark: true },
          126: { text: 'ۤ', mark: true },
        },
      },
    );
    expect(result.map((glyph) => glyph.rule)).toEqual(['madda_obligatory', 'madda_obligatory']);
  });

  it('keeps decoration ink and reports a still undivided mixed outline', () => {
    const result = glyphColors('بن', [[0, 1, 'ikhafa']], [{ glyph: 1, cluster: 0 }], {
      unitsPerEm: 2048,
      glyphs: {
        1: {
          text: 'بن',
          parts: [
            { source: [0, 1], path: 'needs-a-semantic-division' },
            { source: [], path: 'decoration' },
          ],
        },
      },
    });
    expect(result[0]!.unresolved).toBe(true);
    expect(result[0]!.parts[1]).toBeUndefined();
  });

  it('lets a PUA colour-font glyph keep its original exact native layers', () => {
    const result = glyphColors('\uf664', [], [{ glyph: 1, cluster: 0 }], {
      unitsPerEm: 2048,
      glyphs: { 1: { text: '\uf664' } },
    });
    expect(result[0]!.nativeColor).toBe(true);
    expect(result[0]!.unresolved).toBe(false);
  });

  it('gives composed and decomposed alef-madd the same existing madd colour', () => {
    const composed = glyphColors(
      'آ',
      [[0, 1, 'madda_obligatory']],
      [{ glyph: 1, cluster: 0 }],
      ALEF_MADD_LAYERS,
    );
    const decomposed = glyphColors(
      'آ',
      [[0, 1, 'madda_obligatory']],
      [{ glyph: 1, cluster: 0 }],
      ALEF_MADD_LAYERS,
    );
    expect(decomposed[0]!.parts).toEqual(composed[0]!.parts);
    expect(decomposed[0]!.parts).toEqual(['madda_obligatory', 'madda_obligatory']);
    expect(decomposed[0]!.unresolved).toBe(false);
  });

  it('allows canonical composition through a fatha without colouring the fatha', () => {
    const result = glyphColors(
      'آَ',
      [[0, 1, 'madda_necessary']],
      [
        { glyph: 1, cluster: 0 },
        { glyph: 2, cluster: 0 },
      ],
      ALEF_MADD_LAYERS,
    );
    expect(result[0]!.parts).toEqual(['madda_necessary', 'madda_necessary']);
    expect(result[1]!.rule).toBeUndefined();
    expect(result.every((glyph) => !glyph.unresolved)).toBe(true);
  });

  it('keeps an intervening shadda’s explicit colour', () => {
    const result = glyphColors(
      'آّ',
      [
        [0, 1, 'madda_necessary'],
        [1, 2, 'ghunnah'],
      ],
      [
        { glyph: 1, cluster: 0 },
        { glyph: 3, cluster: 0 },
      ],
      ALEF_MADD_LAYERS,
    );
    expect(result[0]!.parts).toEqual(['madda_necessary', 'madda_necessary']);
    expect(result[1]!.rule).toBe('ghunnah');
  });

  it('does not override an explicit rule on the madd mark', () => {
    const result = glyphColors(
      'آ',
      [
        [0, 1, 'madda_necessary'],
        [1, 2, 'madda_permissible'],
      ],
      [{ glyph: 1, cluster: 0 }],
      ALEF_MADD_LAYERS,
    );
    expect(result[0]!.parts).toEqual(['madda_necessary', 'madda_permissible']);
  });

  it.each([
    ['آ', []],
    ['آ', [[0, 1, 'ham_wasl']]],
    ['بٓ', [[0, 1, 'madda_necessary']]],
    ['مٰٓ', [[1, 2, 'madda_obligatory']]],
    ['أٓ', [[0, 1, 'madda_necessary']]],
  ] as const)('does not invent a composing madd colour in %s', (text, spans) => {
    const at = text.indexOf('ٓ');
    const result = glyphColors(
      text,
      spans as readonly TajweedSpan[],
      [{ glyph: 4, cluster: at * 2 }],
      ALEF_MADD_LAYERS,
    );
    expect(result[0]!.rule).toBeUndefined();
  });

  it('colours only the first madd that can compose with an alef', () => {
    const result = glyphColors(
      'آٓ',
      [[0, 1, 'madda_necessary']],
      [
        { glyph: 4, cluster: 2 },
        { glyph: 4, cluster: 4 },
      ],
      ALEF_MADD_LAYERS,
    );
    expect(result.map((glyph) => glyph.rule)).toEqual(['madda_necessary', undefined]);
  });
});
