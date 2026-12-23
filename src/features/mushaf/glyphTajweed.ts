// Paint a paragraph's original shaped glyphs, selecting exact source-outline
// parts instead of clipping a character-colour span across an Arabic ligature.

import {
  Skia,
  type SkCanvas,
  type SkFont,
  type SkParagraph,
  type SkPath,
  type SkPoint,
} from '@shopify/react-native-skia';

import { glyphColors, type GlyphLayers, type GlyphOccurrence } from '@/quran/mushaf/glyphColors';
import type { TajweedRule, TajweedSpan } from '@/quran/mushaf/tajweed';

export interface GlyphTajweedInput {
  readonly text: string;
  readonly spans: readonly TajweedSpan[];
  readonly layers: GlyphLayers;
  readonly ink: string;
  readonly color: (rule: TajweedRule) => string;
  /** Glyphs left unpainted, by their cluster (UTF-8 bytes into `text`): words hidden to recite. */
  readonly skip?: (cluster: number) => boolean;
}

interface PositionedGlyph extends GlyphOccurrence {
  readonly font: SkFont;
  readonly point: SkPoint;
}

interface PaintedGlyphRun {
  readonly font: SkFont;
  readonly origin: SkPoint;
  readonly glyphs: readonly number[];
  readonly positions: readonly SkPoint[];
  readonly utf8Starts: readonly number[];
}

interface PaintedParagraph extends SkParagraph {
  /** Installed by scripts/patch-skia-paragraph.cjs; uses Skia's regular visitor. */
  visitGlyphs(visitor: (line: number, run: PaintedGlyphRun | null) => void): void;
}

const paths = new Map<string, SkPath>();
const auditedParagraphs = new Set<string>();
function auditLog(value: unknown): void {
  const message = `[tajweed-glyph-audit] ${JSON.stringify(value)}`;
  const nativeLog = (
    globalThis as unknown as {
      nativeLoggingHook?: (message: string, level: number) => void;
    }
  ).nativeLoggingHook;
  if (nativeLog) nativeLog(message, 1);
  else console.log(message);
}
function pathOf(svg: string): SkPath {
  let path = paths.get(svg);
  if (!path) {
    path = Skia.Path.MakeFromSVGString(svg) ?? undefined;
    if (!path) throw new Error('Invalid source glyph outline');
    paths.set(svg, path);
  }
  return path;
}

/** `paragraph` must be shaped with one uniform ink style and the original font. */
export function paintGlyphTajweed(
  canvas: SkCanvas,
  paragraph: SkParagraph,
  input: GlyphTajweedInput,
  x = 0,
  y = 0,
): { readonly unresolved: number } {
  const glyphs: PositionedGlyph[] = [];
  // m154 extendedVisit pairs a sliced line's glyphs with unsliced run clusters.
  // The regular visitor exposes the exact painted blobs, with their matching
  // cluster slice and justification positions. Keep the resolved native font.
  (paragraph as PaintedParagraph).visitGlyphs((_line, run) => {
    if (!run) return;
    run.glyphs.forEach((glyph, index) => {
      const point = run.positions[index]!;
      glyphs.push({
        glyph,
        cluster: run.utf8Starts[index]!,
        font: run.font,
        point: { x: x + run.origin.x + point.x, y: y + run.origin.y + point.y },
      });
    });
  });
  const colors = glyphColors(input.text, input.spans, glyphs, input.layers);
  if (input.text.length > 300) {
    const key = `${input.text.length}:${input.text.slice(0, 80)}`;
    if (!auditedParagraphs.has(key)) {
      auditedParagraphs.add(key);
      auditLog({
        dev: __DEV__,
        visitor: 'painted-blob',
        text: input.text.slice(0, 140),
        length: input.text.length,
        spans: input.spans.slice(0, 14),
        glyphs: glyphs.length,
        unresolved: colors.filter((color) => color.unresolved).length,
        colored: colors.filter((color) => color.rule || color.parts.some(Boolean)).length,
      });
      const selected = glyphs
        .map((glyph, index) => ({
          glyph: glyph.glyph,
          cluster: glyph.cluster,
          metadata: input.layers.glyphs[String(glyph.glyph)]?.text,
          source: colors[index]!.source,
          rule: colors[index]!.rule,
          parts: colors[index]!.parts,
          unresolved: colors[index]!.unresolved,
        }))
        .filter((glyph) => glyph.cluster < 240)
        .slice(0, 96);
      for (let at = 0; at < selected.length; at += 8) {
        auditLog(selected.slice(at, at + 8));
      }
    }
  }
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  let unresolved = 0;
  for (const [index, glyph] of glyphs.entries()) {
    if (input.skip?.(glyph.cluster)) continue;
    const metadata = input.layers.glyphs[String(glyph.glyph)];
    const selected = colors[index]!;
    if (selected.unresolved) unresolved += 1;
    if (!metadata?.parts || selected.nativeColor) {
      paint.setColor(Skia.Color(selected.rule ? input.color(selected.rule) : input.ink));
      canvas.drawGlyphs(
        [glyph.glyph],
        [{ x: 0, y: 0 }],
        glyph.point.x,
        glyph.point.y,
        glyph.font,
        paint,
      );
      continue;
    }
    canvas.save();
    canvas.translate(glyph.point.x, glyph.point.y);
    const scale = glyph.font.getSize() / input.layers.unitsPerEm;
    canvas.scale(scale * glyph.font.getScaleX(), -scale);
    metadata.parts.forEach((part, partIndex) => {
      const rule = selected.parts[partIndex];
      paint.setColor(Skia.Color(rule ? input.color(rule) : input.ink));
      canvas.drawPath(pathOf(part.path), paint);
    });
    canvas.restore();
  }
  return { unresolved };
}
