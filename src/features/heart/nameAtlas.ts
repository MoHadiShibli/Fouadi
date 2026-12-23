// The surah names as one image, drawn once. Set as text inside the heart's recorded picture, every
// name was shaped and its glyphs drawn afresh on each frame of a zoom or a pinch, at the new size.
// Here each name is set once, in white, with its outline beside it, into one image at a few pixels
// to a heart unit; each frame then draws them all in one atlas draw, each tinted its own colour, so
// a zone chosen or a surah filled changes only colours, never the image.

import {
  Skia,
  type SkImage,
  type SkRSXform,
  type SkRect,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import type { Language } from '@/i18n/language';
import { surahName } from '@/quran/names';

import { breakName, nameParagraph } from './heartText';
import type { NameMetrics, PlacedName } from './labelLayout';
import { EDGE_HALO_EM } from './scene';

/** Pixels to a heart unit in the image: sharp to about three times the whole heart's size. */
const SCALE = 4;
/** The widest the image may be; it grows down as names need. */
const MAX_WIDTH = 2048;

export interface NameAtlas {
  readonly image: SkImage;
  /** Per name, in `names` order: its filled letters' place in the image, and its outline's. */
  readonly fills: readonly SkRect[];
  readonly halos: readonly SkRect[];
  /** Per name: how to draw it in heart units, the same for its letters and its outline. */
  readonly transforms: readonly SkRSXform[];
}

/** A name's text and the width it is set in, as the scene set it. */
function nameText(
  name: PlacedName,
  metrics: NameMetrics,
  language: Language,
): { content: string; width: number } {
  const text = surahName(name.surahId, language);
  const lines = name.lines === 2 ? breakName(text) : null;
  return {
    content: lines ? `${lines[0]}\n${lines[1]}` : text,
    width: (lines ? (metrics.twoLines ?? metrics.oneLine) : metrics.oneLine) * name.size * 1.04 + 2,
  };
}

/** Every name set once into one image, white, letters and outline apart. */
export function buildNameAtlas(
  fonts: SkTypefaceFontProvider,
  names: readonly PlacedName[],
  metrics: ReadonlyMap<number, NameMetrics>,
  language: Language,
): NameAtlas | null {
  const white = '#FFFFFF';
  // Lay the cells out in rows first, to know the image's size.
  const cells = names.map((name) => {
    const found = metrics.get(name.surahId);
    if (!found) return null;
    const { content, width } = nameText(name, found, language);
    const halo = { color: white, width: name.size * EDGE_HALO_EM, opacity: 1 };
    const fill = nameParagraph(fonts, content, name.size, white, language, width);
    const outline = nameParagraph(fonts, content, name.size, white, language, width, halo);
    const pad = name.size * EDGE_HALO_EM + 1;
    return {
      fill,
      outline,
      pad,
      w: Math.ceil((width + 2 * pad) * SCALE),
      h: Math.ceil((fill.getHeight() + 2 * pad) * SCALE),
    };
  });
  let x = 0;
  let y = 0;
  let row = 0;
  const places: { fill: SkRect; halo: SkRect }[] = [];
  const place = (w: number, h: number): SkRect => {
    if (x + w > MAX_WIDTH) {
      x = 0;
      y += row;
      row = 0;
    }
    const rect = Skia.XYWHRect(x, y, w, h);
    x += w;
    row = Math.max(row, h);
    return rect;
  };
  for (const cell of cells) {
    places.push(
      cell
        ? { fill: place(cell.w, cell.h), halo: place(cell.w, cell.h) }
        : { fill: none(), halo: none() },
    );
  }
  const height = y + row;
  const surface = Skia.Surface.Make(MAX_WIDTH, Math.max(1, Math.ceil(height)));
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  cells.forEach((cell, index) => {
    if (!cell) return;
    const { fill, halo } = places[index]!;
    for (const [paragraph, rect] of [
      [cell.fill, fill],
      [cell.outline, halo],
    ] as const) {
      canvas.save();
      canvas.translate(rect.x, rect.y);
      canvas.scale(SCALE, SCALE);
      paragraph.paint(canvas, cell.pad, cell.pad);
      canvas.restore();
    }
  });
  surface.flush();
  const transforms = names.map((name, index) => {
    const cell = cells[index];
    if (!cell) return Skia.RSXform(0, 0, 0, 0);
    // The cell's centre is the name's centre, turned by its angle, at a heart unit to SCALE pixels.
    const scos = Math.cos(name.angle) / SCALE;
    const ssin = Math.sin(name.angle) / SCALE;
    const cx = cell.w / 2;
    const cy = cell.h / 2;
    return Skia.RSXform(
      scos,
      ssin,
      name.x - (scos * cx - ssin * cy),
      name.y - (ssin * cx + scos * cy),
    );
  });
  return {
    image: surface.makeImageSnapshot(),
    fills: places.map((p) => p.fill),
    halos: places.map((p) => p.halo),
    transforms,
  };
}

const none = () => Skia.XYWHRect(0, 0, 0, 0);
