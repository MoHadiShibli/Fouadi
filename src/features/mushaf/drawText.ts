// The Qur'an as continuous text, with no mushaf's page or line breaks: ayat flow and wrap to the
// width, justified, in a text font, with each surah's header and basmala where it begins and
// tajweed colours when on. Draws into a Skia picture as tall as the text needs.

import {
  ClipOp,
  Skia,
  TextAlign,
  TextDirection,
  type SkParagraph,
  type SkPicture,
} from '@shopify/react-native-skia';

import type { PlacedUnit } from '@/quran/mushaf/units';
import type { TajweedSpan } from '@/quran/mushaf/tajweed';

import { REF, drawBasmala, drawHeader, type Ornaments, type Tajweed } from './drawPage';
import { paintGlyphTajweed } from './glyphTajweed';
import { unitTarget, type Target } from './targets';

export type TextBlock =
  | { readonly kind: 'surah'; readonly surah: number }
  | { readonly kind: 'basmala' }
  | {
      readonly kind: 'ayat';
      readonly units: readonly PlacedUnit[];
      /**
       * Lines to draw, the rest cut off: a part of the continuous text is set with one line more
       * than it draws, so its lines justify as in the whole surah (flowLayout).
       */
      readonly keep?: number;
    };

export interface DrawTextInput extends Ornaments {
  readonly blocks: readonly TextBlock[];
  readonly width: number;
  /** The text's size, in points. */
  readonly size: number;
  readonly tajweed: Tajweed | null;
  /** Words left out of the drawing, the text laid out as ever: hidden to recite them. */
  readonly hidden?: (unit: PlacedUnit) => boolean;
}

/** A string's length in UTF-8 bytes: where Skia's glyph clusters count from. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Line height, as a multiple of the text's size: room for the marks above and below. */
const LEADING = 1.9;
/** A header's height, and a basmala's, in lines of text. */
const HEADER_LINES = 1.7;
const BASMALA_LINES = 1.4;

/** One paragraph of ayat, each word with its tajweed colours. */
function ayatParagraph(
  input: DrawTextInput,
  units: readonly PlacedUnit[],
): {
  paragraph: SkParagraph;
  text: string;
  spans: TajweedSpan[];
  /** Where each unit's text starts and ends in the paragraph. */
  ranges: [start: number, end: number][];
  /** The hidden words' glyph clusters, in UTF-8 bytes, for painting glyph by glyph. */
  hiddenBytes: [start: number, end: number][];
} {
  const builder = Skia.ParagraphBuilder.Make(
    { textAlign: TextAlign.Justify, textDirection: TextDirection.RTL },
    input.fonts,
  );
  const style = {
    fontFamilies: [input.family],
    fontSize: input.size,
    heightMultiplier: LEADING,
    color: Skia.Color(input.ink),
  };
  // With tajweed, words are painted glyph by glyph from one uniformly shaped run, so a hidden word
  // is skipped there by its glyphs; without, it is set in a clear colour. Either way the text is
  // laid out exactly as when nothing is hidden: colour never moves a glyph.
  const clear = { ...style, color: Skia.Color('transparent') };
  const byWord = input.hidden !== undefined && input.tajweed === null;
  let text = '';
  let bytes = 0;
  const spans: TajweedSpan[] = [];
  const ranges: [number, number][] = [];
  const hiddenBytes: [number, number][] = [];
  for (const [index, unit] of units.entries()) {
    const offset = text.length;
    ranges.push([offset, offset + unit.text.length]);
    for (const [start, end, rule] of input.tajweed?.spans(unit.ordinal, unit.position) ?? []) {
      spans.push([offset + start, offset + end, rule]);
    }
    const hidden = input.hidden?.(unit) === true;
    const size = utf8Length(unit.text);
    if (hidden) hiddenBytes.push([bytes, bytes + size]);
    // An ayah's number is held to the word before it, so it never starts a line alone.
    const after = index < units.length - 1 ? (units[index + 1]!.end ? ' ' : ' ') : '';
    if (byWord)
      builder
        .pushStyle(hidden ? clear : style)
        .addText(unit.text)
        .pop();
    if (byWord && after) builder.pushStyle(style).addText(after).pop();
    text += unit.text + after;
    bytes += size + utf8Length(after);
  }
  if (!byWord) builder.pushStyle(style).addText(text).pop();
  const paragraph = builder.build();
  paragraph.layout(input.width);
  return { paragraph, text, spans, ranges, hiddenBytes };
}

export interface DrawnText {
  readonly picture: SkPicture;
  readonly height: number;
  /** Each word, ayah number and surah header, in the canvas's own points. */
  readonly targets: Target[];
}

/**
 * Where each line begins when `units` are set as one paragraph at the input's width and size, as
 * indices into `units`: a surah's lines, for the continuous text's parts (flowLayout). Found from
 * the words' places, line by line, as the paragraph sets them.
 */
export function lineStarts(
  input: Omit<DrawTextInput, 'blocks'>,
  units: readonly PlacedUnit[],
): number[] {
  const run = ayatParagraph({ ...input, blocks: [] }, units);
  const starts: number[] = [];
  let lineTop = -Infinity;
  units.forEach((_, index) => {
    const [start, end] = run.ranges[index]!;
    const rect = run.paragraph.getRectsForRange(start, end)[0];
    if (rect && rect.y > lineTop + 1) {
      starts.push(index);
      lineTop = rect.y;
    }
  });
  return starts;
}

export function drawText(input: DrawTextInput): DrawnText {
  const line = input.size * LEADING;
  // Lay everything out first, to know the height to record.
  const laid = input.blocks.map((block) => {
    if (block.kind === 'ayat') {
      const run = ayatParagraph(input, block.units);
      // A part of the continuous text stops at the top of the line it was set with to spare.
      const cut = block.keep === undefined ? undefined : run.paragraph.getLineMetrics()[block.keep];
      const height = cut ? cut.baseline - cut.ascent : run.paragraph.getHeight();
      return { block, height, run };
    }
    const lines = block.kind === 'surah' ? HEADER_LINES : BASMALA_LINES;
    return { block, height: line * lines, run: null };
  });
  const height = Math.ceil(laid.reduce((sum, item) => sum + item.height, 0));

  const recorder = Skia.PictureRecorder();
  const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, input.width, height));
  const targets: Target[] = [];
  let top = 0;
  for (const item of laid) {
    const box = { x: 0, y: top, width: input.width, height: item.height };
    const hiddenBytes = item.run?.hiddenBytes ?? [];
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, top, input.width, item.height), ClipOp.Intersect, true);
    if (item.run && input.tajweed && (item.run.spans.length > 0 || hiddenBytes.length > 0)) {
      paintGlyphTajweed(
        canvas,
        item.run.paragraph,
        {
          text: item.run.text,
          spans: item.run.spans,
          layers: input.tajweed.layers,
          ink: input.ink,
          color: input.tajweed.color,
          skip: (cluster) => hiddenBytes.some(([start, end]) => cluster >= start && cluster < end),
        },
        0,
        top,
      );
    } else if (item.run) item.run.paragraph.paint(canvas, 0, top);
    else if (item.block.kind === 'surah') drawHeader(canvas, input, item.block.surah, box);
    else {
      // The basmala's words at the ayat's own size. drawBasmala measures in the pages' reference
      // size, so the canvas is scaled to it.
      const k = input.size / REF;
      canvas.save();
      canvas.scale(k, k);
      drawBasmala(
        canvas,
        input,
        { x: 0, y: top / k, width: input.width / k, height: item.height / k },
        1,
      );
      canvas.restore();
    }
    canvas.restore();
    if (item.run && item.block.kind === 'ayat') {
      for (const [index, unit] of item.block.units.entries()) {
        const [start, end] = item.run.ranges[index]!;
        // A word never wraps, so its range is one rectangle on one line; the line set to spare
        // is not there to tap.
        const rect = item.run.paragraph.getRectsForRange(start, end)[0];
        if (rect && rect.y < item.height) {
          targets.push(
            unitTarget(unit, {
              x: rect.x,
              y: top + rect.y,
              width: rect.width,
              height: rect.height,
            }),
          );
        }
      }
    } else if (item.block.kind === 'surah') {
      targets.push({ kind: 'header', surah: item.block.surah, rect: box });
    }
    top += item.height;
  }
  return { picture: recorder.finishRecordingAsPicture(), height, targets };
}

/**
 * The blocks for a run of units in mushaf order: a header, and a basmala where the
 * surah has one, before each surah's first ayah.
 */
export function textBlocks(
  units: readonly PlacedUnit[],
  surahOf: (ordinal: number) => number,
  isFirstAyah: (ordinal: number) => boolean,
): TextBlock[] {
  const blocks: TextBlock[] = [];
  let run: PlacedUnit[] = [];
  const close = () => {
    if (run.length > 0) blocks.push({ kind: 'ayat', units: run });
    run = [];
  };
  for (const unit of units) {
    if (unit.position === 1 && isFirstAyah(unit.ordinal)) {
      close();
      const surah = surahOf(unit.ordinal);
      blocks.push({ kind: 'surah', surah });
      if (surah !== 1 && surah !== 9) blocks.push({ kind: 'basmala' });
    }
    run.push(unit);
  }
  close();
  return blocks;
}
