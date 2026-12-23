// The ayah's picture cards (docs/decisions.md#mushaf): 1080×1350 posts in the look in use, drawn by
// Skia off screen (as the heart widget's picture is) and written as PNG files for the share sheet.
// What does not fit one card at a readable size continues on more, split between lines
// (shareCardLayout).

import {
  ClipOp,
  loadData,
  PaintStyle,
  Skia,
  TextAlign,
  TextDirection,
  TileMode,
  type SkCanvas,
  type SkColor,
  type SkImage,
  type SkParagraph,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';
import { Directory, File, Paths } from 'expo-file-system';

import { heroLattice, linesPath } from '@/ui/patternLines';
import type { Ornament, Palette } from '@/ui/tokens';

import { balancedWidth, paginate, type Block, type Slice } from './shareCardLayout';

export interface ShareCardInput {
  readonly look: 'wood' | 'stone';
  readonly colors: Palette;
  readonly ornament: Ornament;
  /** The ayah with its number (ayahWithNumber); null when only its meaning is shared. */
  readonly ayahText: string | null;
  /** «البقرة، آية ٢٥٥». */
  readonly reference: string;
  readonly meaning: {
    readonly text: string;
    readonly credit: string;
    readonly english: boolean;
  } | null;
  /** «١/٢»: card `n` of `total`. */
  readonly count: (n: number, total: number) => string;
  /** The app's name under its mark. */
  readonly brand: string;
}

const W = 1080;
const H = 1350;
/**
 * Pixels to the dp on a phone 1080 px wide at density 450: the lines keep the size they have in the
 * app.
 */
const DP = 2.8125;
const LEFT = 110;
const WIDTH = 860;
const TOP = 130;
const BOTTOM = 1160;
const FOOT = 1200;
const MARK = 58;

const HAFS = 'CardHafs';
const DISPLAY = 'CardDisplay';
const TEXT = 'CardText';
const MEANING = 'CardMeaning';

const FACES: Record<string, number> = {
  [HAFS]: require('../../../assets/fonts/kfgqpc/kfgqpc-hafs-v18.ttf'),
  [DISPLAY]: require('../../../assets/fonts/thmanyah/thmanyahserifdisplay-Medium.otf'),
  [TEXT]: require('../../../assets/fonts/thmanyah/thmanyahseriftext-Regular.otf'),
  [MEANING]: require('../../../assets/fonts/cormorant-garamond/CormorantGaramond-MediumItalic.ttf'),
};

const MARKS = {
  wood: require('../../../assets/brand/splash-mark.png') as number,
  stone: require('../../../assets/brand/splash-mark-light.png') as number,
};

let faces: Promise<SkTypefaceFontProvider> | null = null;

/** The card's faces, loaded into a font manager of their own once. */
function cardFonts(): Promise<SkTypefaceFontProvider> {
  faces ??= (async () => {
    const fonts = Skia.TypefaceFontProvider.Make();
    for (const [family, source] of Object.entries(FACES)) {
      const face = await loadData(source, (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data));
      if (!face) throw new Error(`Not a font Skia can read: ${family}`);
      fonts.registerFont(face, family);
    }
    return fonts;
  })();
  faces.catch(() => {
    faces = null;
  });
  return faces;
}

function markOf(look: ShareCardInput['look']): Promise<SkImage | null> {
  return loadData(MARKS[look], (data) => Skia.Image.MakeImageFromEncoded(data));
}

function color(hex: string, alpha = 1): SkColor {
  const value = Skia.Color(hex);
  value[3] = alpha;
  return value;
}

interface Style {
  readonly family: string;
  readonly size: number;
  readonly color: string;
  readonly height: number;
  readonly rtl: boolean;
  readonly align?: TextAlign;
}

function set(fonts: SkTypefaceFontProvider, text: string, style: Style, width: number) {
  const paragraph = Skia.ParagraphBuilder.Make(
    {
      textAlign: style.align ?? TextAlign.Center,
      textDirection: style.rtl ? TextDirection.RTL : TextDirection.LTR,
    },
    fonts,
  )
    .pushStyle({
      fontFamilies: [style.family],
      fontSize: style.size,
      heightMultiplier: style.height,
      color: Skia.Color(style.color),
    })
    .addText(text)
    .pop()
    .build();
  paragraph.layout(width);
  return paragraph;
}

/** A paragraph laid out, with its lines' heights and tops; a justified ayah's last line apart. */
interface Laid {
  readonly paragraph: SkParagraph;
  readonly heights: readonly number[];
  readonly tops: readonly number[];
  readonly inset: number;
  readonly last: SkParagraph | null;
  readonly height: number;
}

function laid(paragraph: SkParagraph, inset = 0, last: SkParagraph | null = null): Laid {
  const heights = paragraph.getLineMetrics().map((line) => line.height);
  const tops = heights.map((_, index) => heights.slice(0, index).reduce((sum, h) => sum + h, 0));
  return { paragraph, heights, tops, inset, last, height: paragraph.getHeight() };
}

/**
 * The ayah set as the Mushaf sets it: centred up to three lines; from four, justified at the width
 * that leaves no line loose, its last line centred.
 */
function setAyah(fonts: SkTypefaceFontProvider, text: string, style: Style): Laid {
  const plain = set(fonts, text, style, WIDTH);
  const count = plain.getLineMetrics().length;
  if (count <= 3) return laid(plain);
  const width = balancedWidth(
    WIDTH,
    (trial) =>
      set(fonts, text, style, trial)
        .getLineMetrics()
        .map((line) => line.width),
    count,
  );
  const justified = set(fonts, text, { ...style, align: TextAlign.Justify }, width);
  const lines = justified.getLineMetrics();
  const tail = set(fonts, text.slice(lines[lines.length - 1]!.startIndex), style, width);
  return laid(justified, (WIDTH - width) / 2, tail);
}

/** What a card set at one size holds. */
interface Content {
  readonly primary: Laid;
  readonly secondary: Laid | null;
  readonly credit: Laid | null;
  readonly reference: Laid;
}

const AFTER_PRIMARY = 34;
const BEFORE_SECONDARY = 56;
const BEFORE_CREDIT = 14;

function setContent(fonts: SkTypefaceFontProvider, input: ShareCardInput, size: number): Content {
  const { colors, meaning } = input;
  const meaningStyle = (at: number): Style =>
    meaning?.english
      ? { family: MEANING, size: at + 4, color: colors.ink2, height: 1.35, rtl: false }
      : { family: TEXT, size: at, color: colors.ink2, height: 1.7, rtl: true };
  const reference = laid(
    set(
      fonts,
      input.reference,
      { family: DISPLAY, size: 38, color: colors.brass, height: 1.2, rtl: true },
      WIDTH,
    ),
  );
  const credit =
    meaning &&
    laid(
      set(
        fonts,
        `— ${meaning.credit}`,
        {
          family: meaning.english ? MEANING : TEXT,
          size: 26,
          color: colors.ink3,
          height: 1.3,
          rtl: !meaning.english,
        },
        WIDTH,
      ),
    );
  if (input.ayahText === null) {
    // Only the meaning: it leads, at the ayah's sizes scaled to a prose face.
    const primary = laid(
      set(fonts, meaning?.text ?? '', meaningStyle(Math.round(size * 0.6)), WIDTH),
    );
    return { primary, secondary: null, credit, reference };
  }
  const primary = setAyah(fonts, input.ayahText, {
    family: HAFS,
    size,
    color: colors.ink,
    height: 1.95,
    rtl: true,
  });
  const secondary =
    meaning &&
    laid(
      set(
        fonts,
        meaning.text,
        meaningStyle(Math.max(30, Math.min(40, Math.round(size * 0.5)))),
        WIDTH,
      ),
    );
  return { primary, secondary, credit, reference };
}

/** Height on one card: the ayah, the reference under it, then the meaning and its source. */
function oneCardHeight(content: Content): number {
  let height = content.primary.height + AFTER_PRIMARY + content.reference.height;
  if (content.secondary) height += BEFORE_SECONDARY + content.secondary.height;
  if (content.credit) height += BEFORE_CREDIT + content.credit.height;
  return height;
}

const MAX_SIZE = 120;
const MIN_SIZE = 40;

/** The largest even size from 120 down to 40 at which everything fits one card; null if none. */
function fitOne(fonts: SkTypefaceFontProvider, input: ShareCardInput): Content | null {
  let low = MIN_SIZE / 2;
  let high = MAX_SIZE / 2;
  let best: Content | null = null;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const content = setContent(fonts, input, mid * 2);
    if (oneCardHeight(content) <= BOTTOM - TOP) {
      best = content;
      low = mid + 1;
    } else high = mid - 1;
  }
  return best;
}

function paintGround(canvas: SkCanvas, input: ShareCardInput): void {
  const { colors, ornament } = input;
  const ground = Skia.Paint();
  ground.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: W / 2, y: 0 },
      H * 0.95,
      [color(colors.glow), color(colors.ground)],
      [0, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(Skia.XYWHRect(0, 0, W, H), ground);

  // The look's pattern as faint lines, fading from the bottom-left corner (ui/Ornament HeroLines).
  const { pattern, colour, opacity } = ornament.heroLines;
  const width = W / DP;
  const height = H / DP;
  const lattice = heroLattice(pattern, width, height);
  const path = Skia.Path.MakeFromSVGString(
    linesPath(pattern, width, height, lattice.origin, lattice.unit),
  );
  if (!path) return;
  const stops = [0, 0.25, 0.5, 0.75, 1];
  const stroke = Skia.Paint();
  stroke.setStyle(PaintStyle.Stroke);
  stroke.setStrokeWidth(2 / DP);
  stroke.setAntiAlias(true);
  stroke.setShader(
    Skia.Shader.MakeRadialGradient(
      { x: 0, y: height },
      0.95 * Math.hypot(width, height),
      stops.map((t) => color(colour, Math.min(1, opacity * (1 - t) ** 1.1))),
      stops,
      TileMode.Clamp,
    ),
  );
  canvas.save();
  canvas.scale(DP, DP);
  canvas.drawPath(path, stroke);
  canvas.restore();
}

/** Lines `from`…`to` of a laid paragraph, their top at `y`; returns their height. */
function paintLines(canvas: SkCanvas, text: Laid, from: number, to: number, y: number): number {
  const top = text.tops[from] ?? 0;
  const height = text.heights.slice(from, to).reduce((sum, h) => sum + h, 0);
  const lastLine = text.heights.length - 1;
  const drawsLast = text.last !== null && to > lastLine;
  const clipped = drawsLast ? (text.tops[lastLine] ?? 0) - top : height;
  canvas.save();
  canvas.clipRect(Skia.XYWHRect(0, y, W, clipped), ClipOp.Intersect, true);
  text.paragraph.paint(canvas, LEFT + text.inset, y - top);
  canvas.restore();
  if (drawsLast) text.last!.paint(canvas, LEFT + text.inset, y + clipped);
  return height;
}

function paintReference(canvas: SkCanvas, reference: Laid, y: number, brass: string): void {
  const rule = Skia.Paint();
  rule.setColor(color(brass, 0.6));
  rule.setStrokeWidth(2);
  rule.setAntiAlias(true);
  const half = reference.paragraph.getLongestLine() / 2;
  const middle = y + reference.height / 2 + 2;
  canvas.drawLine(W / 2 - half - 90, middle, W / 2 - half - 24, middle, rule);
  canvas.drawLine(W / 2 + half + 24, middle, W / 2 + half + 90, middle, rule);
  reference.paragraph.paint(canvas, LEFT, y);
}

function paintFoot(
  canvas: SkCanvas,
  fonts: SkTypefaceFontProvider,
  input: ShareCardInput,
  mark: SkImage | null,
): void {
  const name = set(
    fonts,
    input.brand,
    { family: DISPLAY, size: 34, color: input.colors.ink2, height: 1.1, rtl: true },
    400,
  );
  const nameWidth = name.getLongestLine();
  const markWidth = mark ? MARK + 14 : 0;
  const x = (W - markWidth - nameWidth) / 2;
  if (mark) {
    canvas.drawImageRect(
      mark,
      Skia.XYWHRect(0, 0, mark.width(), mark.height()),
      Skia.XYWHRect(x, FOOT, MARK, MARK),
      Skia.Paint(),
    );
  }
  name.paint(canvas, x + markWidth - (400 - nameWidth) / 2, FOOT + (MARK - name.getHeight()) / 2);
}

/** Draws the cards for `input` and writes them as PNGs; returns their file URIs, in order. */
export async function renderShareCards(input: ShareCardInput): Promise<string[]> {
  const fonts = await cardFonts();
  const mark = await markOf(input.look);
  const one = fitOne(fonts, input);

  const content = one ?? setContent(fonts, input, MIN_SIZE);
  // The parts in order, with the space before each when it follows another on a card.
  const parts = [
    { text: content.primary, gap: 0 },
    ...(content.secondary ? [{ text: content.secondary, gap: BEFORE_SECONDARY }] : []),
    ...(content.credit ? [{ text: content.credit, gap: BEFORE_CREDIT }] : []),
  ];
  let cards: Slice[][] = [[]];
  if (!one) {
    const blocks: Block[] = parts.map((part) => ({
      lines: part.text.heights,
      gapBefore: part.gap,
    }));
    const count = set(
      fonts,
      input.count(9, 9),
      { family: DISPLAY, size: 28, color: input.colors.ink3, height: 1.2, rtl: true },
      WIDTH,
    );
    const room = BOTTOM - TOP - AFTER_PRIMARY - content.reference.height - 10 - count.getHeight();
    cards = paginate(blocks, room);
  }

  const folder = new Directory(Paths.cache, 'share');
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  const stamp = Date.now();
  const uris: string[] = [];
  for (const [index, slices] of cards.entries()) {
    const surface = Skia.Surface.MakeOffscreen(W, H) ?? Skia.Surface.Make(W, H);
    if (!surface) throw new Error('No surface to draw the card on');
    const canvas = surface.getCanvas();
    paintGround(canvas, input);
    if (one) {
      let y = TOP + (BOTTOM - TOP - oneCardHeight(content)) / 2;
      y +=
        paintLines(canvas, content.primary, 0, content.primary.heights.length, y) + AFTER_PRIMARY;
      paintReference(canvas, content.reference, y, input.colors.brass);
      y += content.reference.height;
      if (content.secondary) {
        y += BEFORE_SECONDARY;
        y += paintLines(canvas, content.secondary, 0, content.secondary.heights.length, y);
      }
      if (content.credit)
        paintLines(canvas, content.credit, 0, content.credit.heights.length, y + BEFORE_CREDIT);
    } else {
      const count = set(
        fonts,
        input.count(index + 1, cards.length),
        { family: DISPLAY, size: 28, color: input.colors.ink3, height: 1.2, rtl: true },
        WIDTH,
      );
      const body = slices.reduce(
        (sum, slice, at) =>
          sum +
          (at > 0 ? parts[slice.block]!.gap : 0) +
          parts[slice.block]!.text.heights.slice(slice.from, slice.to).reduce((s, h) => s + h, 0),
        0,
      );
      const total = body + AFTER_PRIMARY + content.reference.height + 10 + count.getHeight();
      let y = TOP + (BOTTOM - TOP - total) / 2;
      slices.forEach((slice, at) => {
        const part = parts[slice.block]!;
        if (at > 0) y += part.gap;
        y += paintLines(canvas, part.text, slice.from, slice.to, y);
      });
      y += AFTER_PRIMARY;
      paintReference(canvas, content.reference, y, input.colors.brass);
      count.paint(canvas, LEFT, y + content.reference.height + 10);
    }
    paintFoot(canvas, fonts, input, mark);
    surface.flush();
    const bytes = surface.makeImageSnapshot().encodeToBytes();
    const file = new File(folder, `ayah-${stamp}-${index + 1}.png`);
    file.create({ overwrite: true });
    file.write(bytes);
    uris.push(file.uri);
  }
  return uris;
}
