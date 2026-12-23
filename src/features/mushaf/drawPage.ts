// Draws one mushaf page into a Skia picture: its text lines, surah headers and
// basmalas, on a grid of equal rows. Everything is set at a reference size and
// scaled so a full line of this mushaf spans the width: the same scale on every
// page, so text keeps its size from page to page (a page font fills its full lines
// exactly; the opening pages' short lines stay short).
//
// A surah header is drawn as the print draws it: the print's own frame, in the
// accent colour, with the surah's name inside it as a mushaf header writes it.
//
// Also returns where each unit landed, so a touch can be answered.

import {
  Skia,
  TextAlign,
  TextDirection,
  type SkCanvas,
  type SkParagraph,
  type SkPicture,
  type SkTypeface,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import { placeLine, type Box, type LineMode } from '@/quran/mushaf/lineLayout';
import type { GlyphLayers } from '@/quran/mushaf/glyphColors';
import type { TajweedRule, TajweedSpan } from '@/quran/mushaf/tajweed';
import type { PlacedUnit } from '@/quran/mushaf/units';
import type { PageLine } from '@/storage/content/contentStore';

import type { HeaderBox } from './targets';
import { FRAME_CIRCLES, FRAME_UNITS, NAME_UNITS, type GlyphBox } from './headerGlyphs';
import { BASMALA, FRAME } from './pageFonts';
import { paintGlyphTajweed } from './glyphTajweed';

/** Everything is measured at this font size, then scaled. */
export const REF = 100;
/** Wide enough that no unit wraps. */
const UNBOUNDED = 100_000;
/** A gap may stretch to this many natural spaces before the line is centred instead. */
const MAX_STRETCH = 5;
/** Leading blank rows above which a page's lines are centred instead (the opening pages). */
const SPARSE_TOP = 3;
/** The tallest a surah header may be, in lines. */
const HEADER_HEIGHT = 1.3;

export interface PageFaces {
  readonly fonts: SkTypefaceFontProvider;
  /** The family the page's units are drawn in. */
  readonly family: string;
  /** Page fonts pack glyphs edge to edge; text fonts spread words across the line. */
  readonly packed: boolean;
}

export interface DrawPageInput extends PageFaces {
  readonly lines: readonly PageLine[];
  /** Rows on a full page of this mushaf. */
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  /** The natural width of a full line at the reference size (`fullLineOf`). */
  readonly fullLine: number;
  /** The print's surah frame and basmala. */
  readonly ornaments: SkTypeface;
  readonly header: HeaderInput;
  /** The basmala in the page's own words, where the print's basmala glyph is not used. */
  readonly basmala: Basmala | null;
  /** Tajweed colours for the page's words, for a mushaf drawn with a text font. */
  readonly tajweed: Tajweed | null;
  readonly ink: string;
  readonly accent: string;
  /**
   * Words (and, when asked, ayah numbers) left out of the drawing, the page laid out as ever:
   * hidden to be recited from memory (MushafScreen).
   */
  readonly hidden?: (unit: PlacedUnit) => boolean;
}

/**
 * The basmala over a surah as the print writes al-Fatihah's first ayah: its words in the
 * page's face (or the 1441 print's opening page font), with their tajweed colours.
 */
export interface Basmala extends PageFaces {
  /** The ayah's words, without its number. */
  readonly units: readonly PlacedUnit[];
  /** Colours for a text font's words; a colour font carries its own. */
  readonly tajweed: Tajweed | null;
}

export interface Tajweed {
  readonly layers: GlyphLayers;
  readonly spans: (ordinal: number, position: number) => readonly TajweedSpan[] | undefined;
  readonly color: (rule: TajweedRule) => string;
}

/**
 * How a surah header is drawn: the print's whole header (frame and name in one
 * glyph), or the print's frame with the name set inside it from ligature runs.
 */
export type HeaderInput =
  | {
      readonly kind: 'print';
      readonly typeface: SkTypeface;
      readonly glyph: (surah: number) => string;
    }
  | {
      readonly kind: 'name';
      readonly typeface: SkTypeface;
      /** The name's glyphs, right to left. */
      readonly glyphs: (surah: number) => readonly GlyphBox[];
      /**
       * The frame's medallions, as the printed header sets them: the surah's order on
       * the right, its count of ayat on the left, each under its label.
       */
      readonly numbers: {
        readonly family: string;
        readonly ayat: (surah: number) => number;
        readonly labels: { readonly order: string; readonly ayat: string };
      } | null;
    };

export interface DrawnLine {
  readonly top: number;
  readonly bottom: number;
  readonly boxes: readonly Box[];
  readonly units: readonly PlacedUnit[];
}

export interface DrawnPage {
  readonly picture: SkPicture;
  /** Text lines only, top to bottom, in the canvas's own points. */
  readonly lines: DrawnLine[];
  /** Where each surah header was drawn, in the canvas's own points. */
  readonly headers: HeaderBox[];
  /** The size the page's text came out at, in points. */
  readonly fontSize: number;
  /** Lines that were wider than a full line and had to be squeezed. */
  readonly squeezed: number;
}

function setRun(
  fonts: SkTypefaceFontProvider,
  family: string,
  text: string,
  size: number,
  color: string,
  align: TextAlign,
  width: number,
): SkParagraph {
  const paragraph = Skia.ParagraphBuilder.Make(
    { textAlign: align, textDirection: TextDirection.RTL, maxLines: 1 },
    fonts,
  )
    .pushStyle({ fontFamilies: [family], fontSize: size, color: Skia.Color(color) })
    .addText(text)
    .pop()
    .build();
  paragraph.layout(width);
  return paragraph;
}

interface Measured {
  readonly line: PageLine;
  readonly runs: SkParagraph[];
  readonly widths: number[];
  /** Units side by side at their natural spacing. */
  readonly natural: number;
}

/** The natural space between two words in a face, at the reference size. */
function spaceOf(faces: PageFaces): number {
  const unit = (text: string) =>
    setRun(faces.fonts, faces.family, text, REF, '#000000', TextAlign.Left, UNBOUNDED);
  const letter = unit('ب').getLongestLine();
  return Math.max(REF * 0.12, unit('ب ب').getLongestLine() - 2 * letter);
}

function measure(faces: PageFaces, lines: readonly PageLine[], color: string) {
  const unit = (text: string) =>
    setRun(faces.fonts, faces.family, text, REF, color, TextAlign.Left, UNBOUNDED);
  const gap = spaceOf(faces);
  const entries: Measured[] = lines
    .filter((line) => line.kind === 'text')
    .map((line) => {
      // Shape once with the original font and one ink style. Colouring styles
      // would clip a vertical slice through a combined Arabic glyph.
      const runs = line.units.map((placed) => unit(placed.text));
      const widths = runs.map((run) => run.getLongestLine());
      const natural =
        widths.reduce((sum, width) => sum + width, 0) +
        (faces.packed ? 0 : (widths.length - 1) * gap);
      return { line, runs, widths, natural };
    });
  return { entries, gap };
}

/**
 * The width a full line of a mushaf takes at the reference size, from one of its
 * full pages: every page of a mushaf is then drawn at the same scale.
 */
export function fullLineOf(faces: PageFaces, lines: readonly PageLine[]): number {
  const { entries } = measure(faces, lines, '#000000');
  return Math.max(REF, ...entries.map((entry) => entry.natural));
}

/** Draws one glyph of `typeface` centred in a box, fitted to its width and height. */
function drawGlyph(
  canvas: SkCanvas,
  typeface: SkTypeface,
  text: string,
  box: { x: number; y: number; width: number; height: number },
  color: string,
): { width: number; height: number; x: number; y: number; size: number } {
  const bounds = Skia.Font(typeface, REF).measureText(text);
  const fit = Math.min(box.width / bounds.width, box.height / bounds.height);
  const sized = Skia.Font(typeface, REF * fit);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  const width = bounds.width * fit;
  const height = bounds.height * fit;
  const x = box.x + (box.width - width) / 2 - bounds.x * fit;
  const y = box.y + (box.height - height) / 2 - bounds.y * fit;
  canvas.drawText(text, x, y, paint, sized);
  // Where the glyph's origin landed and the size it was set at, to place things on it.
  return { width, height, x, y, size: REF * fit };
}

/**
 * Sets a surah name from its glyphs, right to left, centred in a box by their exact
 * outlines (measured from the font, so no font's own spacing throws it off).
 */
function drawName(
  canvas: SkCanvas,
  typeface: SkTypeface,
  units: number,
  glyphs: readonly GlyphBox[],
  color: string,
  box: { x: number; y: number; width: number; height: number },
): void {
  const gap = units * 0.18;
  // Lay the glyphs out in font units, the first at the right.
  let right = 0;
  const placed = glyphs.map(([id, xMin, yMin, xMax, yMax]) => {
    const originX = right - xMax;
    right = originX + xMin - gap;
    return { id, originX, xMin, yMin, xMax, yMax };
  });
  const left = Math.min(...placed.map((glyph) => glyph.originX + glyph.xMin));
  const top = Math.max(...placed.map((glyph) => glyph.yMax));
  const bottom = Math.min(...placed.map((glyph) => glyph.yMin));
  const scale = Math.min(box.width / -left, box.height / (top - bottom));
  const size = units * scale;
  const font = Skia.Font(typeface, size);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  // Centre the ink: its right edge sits half the spare width in from the box's right.
  const x0 = box.x + box.width - (box.width - -left * scale) / 2;
  const baseline = box.y + (box.height - (top - bottom) * scale) / 2 + top * scale;
  for (const glyph of placed) {
    canvas.drawGlyphs(
      [glyph.id],
      [{ x: 0, y: 0 }],
      x0 + glyph.originX * scale,
      baseline,
      font,
      paint,
    );
  }
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arabicNumber = (value: number) =>
  String(value).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]!);

/** What a surah header and a basmala are drawn with. */
export interface Ornaments {
  readonly fonts: SkTypefaceFontProvider;
  /** The page's own family, for a basmala written in it. */
  readonly family: string;
  readonly ornaments: SkTypeface;
  readonly header: HeaderInput;
  readonly basmala: Basmala | null;
  readonly ink: string;
  readonly accent: string;
}

/** A surah's header, fitted to a box: the print's frame with its name, or the print's own. */
export function drawHeader(
  canvas: SkCanvas,
  input: Ornaments,
  surah: number,
  box: { x: number; y: number; width: number; height: number },
): void {
  if (input.header.kind === 'print') {
    drawGlyph(canvas, input.header.typeface, input.header.glyph(surah), box, input.accent);
    return;
  }
  const frame = drawGlyph(canvas, input.ornaments, FRAME, box, input.accent);
  const unit = frame.size / FRAME_UNITS;
  const toCanvas = (point: { x: number; y: number }) => ({
    x: frame.x + point.x * unit,
    y: frame.y - point.y * unit,
  });
  // The name sits in the frame's middle cartouche, between the medallions.
  const left = toCanvas(FRAME_CIRCLES.left);
  const right = toCanvas(FRAME_CIRCLES.right);
  const ring = FRAME_CIRCLES.size * unit;
  drawName(canvas, input.header.typeface, NAME_UNITS, input.header.glyphs(surah), input.ink, {
    x: left.x + ring * 0.95,
    y: left.y - ring * 0.39,
    width: right.x - left.x - ring * 1.9,
    height: ring * 0.78,
  });
  const numbers = input.header.numbers;
  if (numbers) {
    // As in the print: «ترتيبها» and the surah's order on the right, «آياتها» and
    // its count of ayat on the left, the label above the number.
    const medallions: [typeof left, string, number][] = [
      [right, numbers.labels.order, surah],
      [left, numbers.labels.ayat, numbers.ayat(surah)],
    ];
    for (const [centre, label, value] of medallions) {
      const caption = setRun(
        input.fonts,
        numbers.family,
        label,
        ring * 0.27,
        input.ink,
        TextAlign.Center,
        ring,
      );
      const digits = setRun(
        input.fonts,
        numbers.family,
        arabicNumber(value),
        ring * 0.42,
        input.ink,
        TextAlign.Center,
        ring,
      );
      // Stacked by their ink, not their line boxes: the naskh face's boxes leave
      // room for marks far above and below, which pushed the number away from its
      // label. The label's letters rise about 0.75 of its size above its baseline
      // and its yā' falls 0.25 below; the digits rise about 0.7 of theirs.
      const captionSize = ring * 0.27;
      const digitSize = ring * 0.42;
      const gap = ring * 0.08;
      const ink = captionSize + gap + digitSize * 0.7;
      const captionBaseline = centre.y - ink / 2 + captionSize * 0.75;
      const digitsBaseline = captionBaseline + captionSize * 0.25 + gap + digitSize * 0.7;
      const baselineOf = (run: SkParagraph) => run.getLineMetrics()[0]?.baseline ?? 0;
      caption.paint(canvas, centre.x - ring / 2, captionBaseline - baselineOf(caption));
      digits.paint(canvas, centre.x - ring / 2, digitsBaseline - baselineOf(digits));
    }
  }
}

/**
 * The basmala, centred in a box: in the page's own words, coloured as the page is, or as the
 * print's basmala glyph. A page font's words are set at the page's size, a text font's a little
 * smaller than the box, or at `size` (a share of the reference size) where one is given.
 */
export function drawBasmala(
  canvas: SkCanvas,
  input: Ornaments,
  box: { x: number; y: number; width: number; height: number },
  size?: number,
): void {
  const { basmala } = input;
  if (basmala) {
    const scale = size ?? (basmala.packed ? 1 : Math.min(0.9, (box.height * 0.6) / REF));
    const runs = basmala.units.map((unit) =>
      setRun(basmala.fonts, basmala.family, unit.text, REF, input.ink, TextAlign.Left, UNBOUNDED),
    );
    const widths = runs.map((run) => run.getLongestLine());
    const gap = basmala.packed ? 0 : spaceOf(basmala);
    const total = widths.reduce((sum, width) => sum + width, 0) + gap * (runs.length - 1);
    canvas.save();
    canvas.translate(box.x + (box.width - total * scale) / 2, box.y + box.height / 2);
    canvas.scale(scale, scale);
    // Right to left: the first word at the right.
    let x = total;
    for (const [index, run] of runs.entries()) {
      const unit = basmala.units[index]!;
      x -= widths[index]!;
      const y = -run.getHeight() / 2;
      const spans = basmala.tajweed?.spans(unit.ordinal, unit.position);
      if (basmala.tajweed && spans?.length) {
        paintGlyphTajweed(
          canvas,
          run,
          {
            text: unit.text,
            spans,
            layers: basmala.tajweed.layers,
            ink: input.ink,
            color: basmala.tajweed.color,
          },
          x,
          y,
        );
      } else {
        run.paint(canvas, x, y);
      }
      x -= gap;
    }
    canvas.restore();
    return;
  }
  drawGlyph(
    canvas,
    input.ornaments,
    BASMALA,
    {
      x: box.x + box.width * 0.2,
      y: box.y + box.height * 0.12,
      width: box.width * 0.6,
      height: box.height * 0.76,
    },
    input.ink,
  );
}

/**
 * A page laid out once, with a way to draw it again leaving some words out (hiding them to recite
 * them). The words are shaped and placed once; drawing again only paints, so a tap that reveals a
 * word costs a repaint of the page, not its layout.
 */
export function pagePainter(input: DrawPageInput): {
  readonly page: DrawnPage;
  readonly paint: (hidden: (unit: PlacedUnit) => boolean) => SkPicture;
} {
  const measured = measure(input, input.lines, input.ink);
  return {
    page: paintPage(input, measured),
    paint: (hidden) => paintPage({ ...input, hidden }, measured).picture,
  };
}

function paintPage(input: DrawPageInput, measured: ReturnType<typeof measure>): DrawnPage {
  const { ink } = input;
  const { entries, gap } = measured;

  const scale = input.width / input.fullLine;
  const refWidth = input.fullLine;
  const row = input.height / scale / input.rows;

  // The opening pages hold a few short lines in the middle of the page, not at its
  // foot, each centred as it is: none is stretched to the width.
  const numbers = input.lines.map((line) => line.line);
  const first = Math.min(...numbers);
  const last = Math.max(...numbers);
  const sparse = first - 1 > SPARSE_TOP;
  const shift = sparse ? first - 1 - (input.rows - (last - first + 1)) / 2 : 0;
  const topOf = (line: number) => (line - 1 - shift) * row;
  const mode: LineMode = input.packed
    ? { mode: 'packed' }
    : { mode: 'spread', gap, maxGap: sparse ? gap : gap * MAX_STRETCH };

  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, input.width, input.height));
  canvas.scale(scale, scale);

  const drawn: DrawnLine[] = [];
  let squeezed = 0;
  for (const entry of entries) {
    const top = topOf(entry.line.line);
    const placed = placeLine(entry.widths, refWidth, mode);
    if (placed.scale < 1) squeezed += 1;
    for (const [index, run] of entry.runs.entries()) {
      const unit = entry.line.units[index]!;
      // A hidden word is not drawn at all: nothing of it can show, and nothing near it is covered.
      if (input.hidden?.(unit)) continue;
      const box = placed.boxes[index]!;
      const y = top + (row - run.getHeight()) / 2;
      canvas.save();
      canvas.translate(box.x, y);
      if (placed.scale !== 1) canvas.scale(placed.scale, 1);
      const spans = input.tajweed?.spans(unit.ordinal, unit.position);
      if (input.tajweed && spans?.length) {
        paintGlyphTajweed(canvas, run, {
          text: unit.text,
          spans,
          layers: input.tajweed.layers,
          ink,
          color: input.tajweed.color,
        });
      } else {
        run.paint(canvas, 0, 0);
      }
      canvas.restore();
    }
    drawn.push({
      top: top * scale,
      bottom: (top + row) * scale,
      boxes: placed.boxes.map((box) => ({ x: box.x * scale, width: box.width * scale })),
      units: entry.line.units,
    });
  }

  const headers: HeaderBox[] = [];
  for (const line of input.lines) {
    if (line.kind === 'text' || line.surah === null) continue;
    const top = topOf(line.line);
    if (line.kind === 'surah') {
      // The header spans the width, a little taller than a line where it must, as
      // in the print; it never grows past HEADER_HEIGHT lines.
      const box = {
        x: 0,
        y: top + (row - row * HEADER_HEIGHT) / 2,
        width: refWidth,
        height: row * HEADER_HEIGHT,
      };
      drawHeader(canvas, input, line.surah, box);
      headers.push({
        surah: line.surah,
        rect: {
          x: box.x * scale,
          y: box.y * scale,
          width: box.width * scale,
          height: box.height * scale,
        },
      });
    } else {
      drawBasmala(canvas, input, { x: 0, y: top, width: refWidth, height: row });
    }
  }

  return {
    picture: recorder.finishRecordingAsPicture(),
    lines: drawn,
    headers,
    fontSize: REF * scale,
    squeezed,
  };
}
