// Records the heart once into a Skia picture: every region in its material and
// fill, and every surah's name set inside its region. The camera then only moves
// and scales this picture, so pinching and panning cost nothing but a transform.
// It is recorded again only when what it shows changes (strengths, theme,
// language, the zone in focus).

import {
  ClipOp,
  createPicture,
  Skia,
  TileMode,
  vec,
  type SkCanvas,
  type SkPaint,
  type SkPicture,
  type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import type { Language } from '@/i18n/language';
import { surahName } from '@/quran/names';
import type { Scheme } from '@/ui/tokens';

import { HEART_REGIONS, HEART_VIEWBOX, type Box, type Zone } from './geometry';
import { REGION_PATHS, type RegionState } from './HeartCanvas';
import { breakName, nameParagraph } from './heartText';
import type { NameMetrics, PlacedName } from './labelLayout';
import {
  HATCH_SHADER,
  NACRE_SHADER,
  nacreUniformList,
  nacreUniforms,
  type HeartMaterials,
  type Material,
  type RegionVisual,
} from './materials';

export interface SceneInput {
  readonly states: readonly RegionState[];
  readonly scheme: Scheme;
  /** The theme's materials (materials.ts). */
  readonly materials: HeartMaterials;
  readonly fonts: SkTypefaceFontProvider | null;
  readonly names: readonly PlacedName[];
  readonly metrics: ReadonlyMap<number, NameMetrics>;
  readonly language: Language;
  /** The zone in focus: the others are veiled. */
  readonly focus: Zone | null;
  /** The screen ground, for the veil. */
  readonly ground: string;
  /** Name colours: on bright fills, and on dark tiles. */
  readonly inkDark: string;
  readonly inkLight: string;
  readonly inkMuted: string;
  /** Names on the dark theme's empty tiles. */
  readonly inkSoft: string;
}

function paintFor(material: Material, bounds: Box, surahId: number): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  switch (material.kind) {
    case 'flat':
      paint.setColor(Skia.Color(material.color));
      break;
    case 'gradient':
      if (material.nacre) {
        paint.setShader(
          NACRE_SHADER.makeShader(nacreUniformList(nacreUniforms(surahId, bounds, material.nacre))),
        );
        break;
      }
      paint.setShader(
        Skia.Shader.MakeLinearGradient(
          vec(bounds.x0, bounds.y0),
          vec(bounds.x1, bounds.y1),
          material.colors.map((color) => Skia.Color(color)),
          [...material.positions],
          TileMode.Clamp,
        ),
      );
      break;
    case 'hatch':
      paint.setShader(HATCH_SHADER.makeShader([...material.base, ...material.line, 9]));
      break;
  }
  return paint;
}

/** One region in its material, the memorized share filling it from its base upward. */
function drawRegion(
  canvas: SkCanvas,
  index: number,
  state: RegionState | undefined,
  input: SceneInput,
) {
  const palette = input.materials;
  const region = HEART_REGIONS[index]!;
  const path = REGION_PATHS[index]!;
  const visual = state?.visual ?? 'empty';
  const coverage = Math.min(1, Math.max(0, state?.coverage ?? 0));
  canvas.drawPath(path, paintFor(palette.empty, region.bounds, region.surahId));
  if (visual === 'empty' || coverage <= 0) return;
  const { x0, y0, x1, y1 } = region.bounds;
  canvas.save();
  if (coverage < 1) {
    const top = y1 - coverage * (y1 - y0);
    canvas.clipRect(Skia.XYWHRect(x0 - 1, top, x1 - x0 + 2, y1 - top + 1), ClipOp.Intersect, true);
  }
  canvas.drawPath(path, paintFor(palette[visual], region.bounds, region.surahId));
  canvas.restore();
}

function drawRegions(canvas: SkCanvas, input: SceneInput) {
  const byId = new Map(input.states.map((state) => [state.surahId, state]));
  HEART_REGIONS.forEach((region, index) =>
    drawRegion(canvas, index, byId.get(region.surahId), input),
  );
  if (input.focus === null) return;
  // A chosen zone stands out: every other region sinks under a veil of the ground colour.
  const veil = Skia.Paint();
  veil.setAntiAlias(true);
  veil.setColor(Skia.Color(input.ground));
  veil.setAlphaf(0.72);
  HEART_REGIONS.forEach((region, index) => {
    if (region.zone !== input.focus) canvas.drawPath(REGION_PATHS[index]!, veil);
  });
}

/** The ink that reads on a region's own fill: dark on the bright bands and the light theme's tiles. */
function inkFor(
  visual: RegionVisual,
  input: Pick<SceneInput, 'scheme' | 'inkDark' | 'inkSoft' | 'inkLight'>,
): string {
  if (input.scheme === 'light') return input.inkDark;
  if (visual === 'empty') return input.inkSoft;
  if (visual === 'unassessed') return input.inkLight;
  return input.inkDark;
}

/**
 * Outline width, in em, for a name that crosses the edge of its region's fill (0.22 was too thick).
 */
export const EDGE_HALO_EM = 0.1;

/**
 * Each placed name's colours, in order: its letters', and its outline's (null: none). A partly
 * filled region's name is inked for the unfilled tile and outlined in the tile's own colour, so
 * over the unfilled part the outline vanishes and over the fill it cuts the letters out cleanly;
 * empty and fully filled regions need no outline; the zones out of focus are veiled.
 */
export function nameInks(
  input: Omit<SceneInput, 'fonts' | 'metrics' | 'language'>,
): { ink: string; outline: string | null }[] {
  const states = new Map(input.states.map((state) => [state.surahId, state]));
  const tile = input.materials.empty;
  const tileColor = tile.kind === 'flat' ? tile.color : input.ground;
  return input.names.map((name) => {
    const region = HEART_REGIONS[name.surahId - 1]!;
    const state = states.get(name.surahId);
    const visual = state?.visual ?? 'empty';
    const veiled = input.focus !== null && region.zone !== input.focus;
    const partial = !veiled && visual !== 'empty' && (state?.coverage ?? 0) < 1;
    return {
      ink: veiled ? input.inkMuted : inkFor(partial ? 'empty' : visual, input),
      outline: partial ? tileColor : null,
    };
  });
}

function drawNames(canvas: SkCanvas, input: SceneInput) {
  if (!input.fonts) return;
  const inks = nameInks(input);
  for (const [index, name] of input.names.entries()) {
    const metrics = input.metrics.get(name.surahId);
    if (!metrics) continue;
    const text = surahName(name.surahId, input.language);
    const lines = name.lines === 2 ? breakName(text) : null;
    const content = lines ? `${lines[0]}\n${lines[1]}` : text;
    const width =
      (lines ? (metrics.twoLines ?? metrics.oneLine) : metrics.oneLine) * name.size * 1.04 + 2;
    const { ink, outline: tileColor } = inks[index]!;
    canvas.save();
    canvas.translate(name.x, name.y);
    if (name.angle !== 0) canvas.rotate((name.angle * 180) / Math.PI, 0, 0);
    if (tileColor !== null) {
      const outline = nameParagraph(
        input.fonts,
        content,
        name.size,
        tileColor,
        input.language,
        width,
        {
          color: tileColor,
          width: name.size * EDGE_HALO_EM,
          opacity: 1,
        },
      );
      outline.paint(canvas, -width / 2, -outline.getHeight() / 2);
    }
    const paragraph = nameParagraph(input.fonts, content, name.size, ink, input.language, width);
    // Centred on the fitted box's centre (the old overlay treated a baseline as a centre).
    paragraph.paint(canvas, -width / 2, -paragraph.getHeight() / 2);
    canvas.restore();
  }
}

/** The whole heart, in heart units, as one picture. */
export function recordScene(input: SceneInput): SkPicture {
  const bounds = Skia.XYWHRect(
    HEART_VIEWBOX.x,
    HEART_VIEWBOX.y,
    HEART_VIEWBOX.width,
    HEART_VIEWBOX.height,
  );
  return createPicture((canvas) => {
    drawRegions(canvas, input);
    drawNames(canvas, input);
  }, bounds);
}
