// Text on the heart is set by Skia itself, inside the drawing, so names move and
// scale with the map on the UI thread. Skia needs the interface face loaded into
// its own font manager (the app's native font registration does not reach it);
// it then shapes Arabic exactly as React Native would (HarfBuzz).

import {
  loadData,
  PaintStyle,
  Skia,
  StrokeJoin,
  TextAlign,
  TextDirection,
  useFonts,
  type SkPaint,
  type SkParagraph,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import type { Language } from '@/i18n/language';
import { surahName } from '@/quran/names';
import { SURAH_COUNT } from '@/quran/reference';

import type { NameMetrics } from './labelLayout';

const FAMILY = 'HeartText';
const FACE = require('../../../assets/fonts/thmanyah/thmanyahseriftext-Medium.otf') as number;

/** Loads the face the names are set in; null until it is ready. */
export function useHeartFont(): SkTypefaceFontProvider | null {
  return useFonts({ [FAMILY]: [FACE] });
}

let loaded: Promise<SkTypefaceFontProvider | null> | null = null;

/** The same face, loaded once without a hook: for a heart drawn off screen (a widget). */
export function loadHeartFont(): Promise<SkTypefaceFontProvider | null> {
  loaded ??= loadData(FACE, (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data)).then((face) => {
    if (!face) return null;
    const fonts = Skia.TypefaceFontProvider.Make();
    fonts.registerFont(face, FAMILY);
    return fonts;
  });
  return loaded;
}

/**
 * One name set as a paragraph, centred, at `size` (heart units), on one or two lines.
 * With `halo`, the letters are stroked instead of filled: drawn under the filled name,
 * it keeps the name legible over any fill.
 */
export function nameParagraph(
  fonts: SkTypefaceFontProvider,
  text: string,
  size: number,
  color: string,
  language: Language,
  width: number,
  halo?: { readonly color: string; readonly width: number; readonly opacity: number },
): SkParagraph {
  // Shaping Arabic is the costly part of drawing the heart, and the same names come back on every
  // redraw (a zone chosen, a minute passed): each is set once and kept.
  const key = `${language}|${text}|${size}|${color}|${width}|${halo ? `${halo.color}|${halo.width}|${halo.opacity}` : ''}`;
  let kept = setNames.get(fonts);
  if (!kept) {
    kept = new Map();
    setNames.set(fonts, kept);
  }
  const found = kept.get(key);
  if (found) return found;
  const paragraph = setName(fonts, text, size, color, language, width, halo);
  kept.set(key, paragraph);
  return paragraph;
}

/** The names already set, per font provider. */
const setNames = new WeakMap<SkTypefaceFontProvider, Map<string, SkParagraph>>();

function setName(
  fonts: SkTypefaceFontProvider,
  text: string,
  size: number,
  color: string,
  language: Language,
  width: number,
  halo?: { readonly color: string; readonly width: number; readonly opacity: number },
): SkParagraph {
  let stroke: SkPaint | undefined;
  if (halo) {
    stroke = Skia.Paint();
    stroke.setAntiAlias(true);
    stroke.setStyle(PaintStyle.Stroke);
    stroke.setStrokeJoin(StrokeJoin.Round);
    stroke.setStrokeWidth(halo.width);
    stroke.setColor(Skia.Color(halo.color));
    stroke.setAlphaf(halo.opacity);
  }
  const paragraph = Skia.ParagraphBuilder.Make(
    {
      textAlign: TextAlign.Center,
      textDirection: language === 'ar' ? TextDirection.RTL : TextDirection.LTR,
      maxLines: 2,
    },
    fonts,
  )
    .pushStyle(
      {
        fontFamilies: [FAMILY],
        fontSize: size,
        fontStyle: { weight: 500 },
        color: Skia.Color(color),
      },
      stroke,
    )
    .addText(text)
    .pop()
    .build();
  paragraph.layout(width);
  return paragraph;
}

const MEASURE_SIZE = 100;

function widthOf(fonts: SkTypefaceFontProvider, text: string, language: Language): number {
  const paragraph = nameParagraph(fonts, text, MEASURE_SIZE, '#000000', language, 100000);
  return paragraph.getMaxIntrinsicWidth() / MEASURE_SIZE;
}

/** "Al-", "An-", "Ash-" and the like at the start of an English name. */
const ARTICLE = /^([A-Z][a-z]{0,2}-)(.+)$/;

/**
 * The name's two lines, if it can break: at the space that best balances them, or, for an English
 * name with no space, after its article ("Al-" / "Baqarah"). Breaking is one more way to fit a
 * name, used only where it helps.
 */
export function breakName(name: string): [string, string] | null {
  const words = name.split(' ');
  if (words.length < 2) {
    const article = ARTICLE.exec(name);
    return article ? [article[1]!, article[2]!] : null;
  }
  let best: [string, string] | null = null;
  let bestLongest = Infinity;
  for (let split = 1; split < words.length; split += 1) {
    const first = words.slice(0, split).join(' ');
    const second = words.slice(split).join(' ');
    const longest = Math.max(first.length, second.length);
    if (longest < bestLongest) {
      bestLongest = longest;
      best = [first, second];
    }
  }
  return best;
}

/** Every surah name's widths, in em, measured with the real face. */
export function measureNames(
  fonts: SkTypefaceFontProvider,
  language: Language,
): Map<number, NameMetrics> {
  const metrics = new Map<number, NameMetrics>();
  for (let surahId = 1; surahId <= SURAH_COUNT; surahId += 1) {
    const name = surahName(surahId, language);
    const lines = breakName(name);
    metrics.set(surahId, {
      oneLine: widthOf(fonts, name, language),
      twoLines: lines
        ? Math.max(widthOf(fonts, lines[0], language), widthOf(fonts, lines[1], language))
        : null,
    });
  }
  return metrics;
}
