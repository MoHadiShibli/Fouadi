// The heart for the home-screen widget: drawn off screen as the Heart tab draws it at rest, the
// surahs in their colours with their names and the crown worn, on a clear ground so it sits on the
// wallpaper, as a PNG for the widget. The scene is prepared once (heartArt), then
// painted at any scale (heartPng), fitted by what is drawn (contentBox).

import {
  BlendMode,
  FilterMode,
  MipmapMode,
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkImage,
  type SkPicture,
} from '@shopify/react-native-skia';

import { CROWN_ROOM, CROWN_VIEWBOX, crown, type Flower } from '@/features/heart/crown';
import { cardOf } from '@/features/heart/crownImage';
import { CARD_SCALE, FLOWERS } from '@/features/heart/flowers';
import type { FlowerStyle } from '@/features/heart/flowerData';
import { HEART_VIEWBOX, type ViewBox } from '@/features/heart/geometry';
import { SEAMS } from '@/features/heart/HeartCanvas';
import { paintHeartShade } from '@/features/heart/HeartShade';
import { loadHeartFont, measureNames } from '@/features/heart/heartText';
import { layoutNames, type RegionFits } from '@/features/heart/labelLayout';
import { heartMaterials } from '@/features/heart/materials';
import { recordScene } from '@/features/heart/scene';
import { appLanguage } from '@/i18n';
import type { Theme } from '@/ui/theme';
import { bands } from '@/ui/tokens';

import labelData from '../../../assets/heart/labels.json';
import type { Frame } from './heartLayout';
import type { WidgetData } from './widgetData';

const LABEL_REGIONS = labelData.regions as RegionFits[];
/** Seams this wide on screen, as on the Heart tab. */
const SEAM_DP = 1.1;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;

/** The crown worn, for what is held, from its small atlas (plenty at a widget's size). */
function paintCrown(canvas: SkCanvas, image: SkImage, flower: Flower, share: number): void {
  const scaled = {
    ...flower,
    pieces: flower.pieces.map((piece) => ({
      ...piece,
      rect: piece.rect.map((v) => v * CARD_SCALE),
      base: piece.base.map((v) => v * CARD_SCALE),
      reach: piece.reach * CARD_SCALE,
    })),
  };
  const placements = crown(scaled, share).slice(0, CROWN_ROOM);
  if (placements.length === 0) return;
  const sprites = placements.map((p) => {
    const [x, y, w, h] = scaled.pieces[p.piece]!.rect as [number, number, number, number];
    return Skia.XYWHRect(x, y, w, h);
  });
  const transforms = placements.map((p) => Skia.RSXform(p.scos, p.ssin, p.tx, p.ty));
  const tints = placements.map(({ tint: [r = 1, g = 1, b = 1] }) =>
    Skia.Color(`rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`),
  );
  canvas.drawAtlas(image, sprites, transforms, Skia.Paint(), BlendMode.Modulate, tints, SAMPLING);
}

/** The box the heart is drawn in: with its crown's room above when it wears one. */
export function heartViewBox(style: WidgetData['preferences']['heartStyle']): ViewBox {
  return style === 'plain' ? HEART_VIEWBOX : CROWN_VIEWBOX;
}

/** The heart's scene in one look, ready to paint as many windows of it as the widget needs. */
export interface HeartArt {
  readonly theme: Theme;
  readonly picture: SkPicture;
  readonly crown: {
    readonly image: SkImage;
    readonly flower: Flower;
    readonly share: number;
  } | null;
}

export async function heartArt(data: WidgetData, theme: Theme): Promise<HeartArt> {
  const { colors, scheme } = theme;
  const language = appLanguage();
  const fonts = await loadHeartFont();
  const metrics = fonts ? measureNames(fonts, language) : new Map();
  const style = data.preferences.heartStyle;
  const worn: FlowerStyle | null = style === 'plain' ? null : style;
  const flower = worn ? FLOWERS[worn] : null;
  const image = worn ? await cardOf(worn, scheme === 'light') : null;
  const picture = recordScene({
    states: data.rows.map((row) => ({
      surahId: row.surahId,
      visual: row.visual,
      coverage: row.coverage,
    })),
    scheme,
    materials: heartMaterials(colors),
    fonts,
    names: fonts ? layoutNames(LABEL_REGIONS, metrics) : [],
    metrics,
    language,
    focus: null,
    ground: colors.ground,
    inkDark: bands.ink,
    inkLight: colors.ink,
    inkMuted: colors.ink3,
    inkSoft: colors.ink2,
  });
  return {
    theme,
    picture,
    crown: flower && image ? { image, flower, share: data.share } : null,
  };
}

/**
 * A window of the heart, `width` by `height` pixels: `frame` puts heart unit (frame.x, frame.y) at
 * the top-left corner, `frame.scale` pixels to the unit; `pxPerDp` keeps the seams as wide on
 * screen as on the Heart tab.
 */
export function heartImage(
  art: HeartArt,
  width: number,
  height: number,
  frame: Frame,
  pxPerDp: number,
): SkImage {
  const { colors, scheme } = art.theme;
  const surface = Skia.Surface.Make(
    Math.max(1, Math.round(width)),
    Math.max(1, Math.round(height)),
  );
  if (!surface) throw new Error('No surface for the heart widget');
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  canvas.scale(frame.scale, frame.scale);
  canvas.translate(-frame.x, -frame.y);
  // As on the Heart tab: the crown behind the heart, the heart's shade over it, and the heart
  // backed in the ground's colour so none of the crown shows between the surahs.
  if (art.crown) {
    paintCrown(canvas, art.crown.image, art.crown.flower, art.crown.share);
    paintHeartShade(canvas, scheme === 'light');
    const backing = Skia.Paint();
    backing.setColor(Skia.Color(colors.ground));
    canvas.drawPath(SEAMS, backing);
    backing.setStyle(PaintStyle.Stroke);
    backing.setStrokeWidth(5);
    canvas.drawPath(SEAMS, backing);
  }
  canvas.drawPicture(art.picture);
  const seams = Skia.Paint();
  seams.setColor(Skia.Color(colors.seam));
  seams.setStyle(PaintStyle.Stroke);
  seams.setAntiAlias(true);
  seams.setStrokeWidth((SEAM_DP * pxPerDp) / frame.scale);
  canvas.drawPath(SEAMS, seams);
  surface.flush();
  return surface.makeImageSnapshot();
}

/** A picture as the PNG data URL a widget's image takes. */
const pngUri = (image: SkImage) => `data:image/png;base64,${image.encodeToBase64()}`;

/** A window of the heart as a PNG data URL (see heartImage). */
export function heartPng(
  art: HeartArt,
  width: number,
  height: number,
  frame: Frame,
  pxPerDp: number,
): string {
  return pngUri(heartImage(art, width, height, frame, pxPerDp));
}

/**
 * Where anything is drawn of a heart in its box `vb` (the heart, and its crown as grown), in heart
 * units, found on a small drawing of it: the widget fits this, not the crown's reserved room, so
 * the heart fills it.
 */
export function contentBox(art: HeartArt, vb: ViewBox): ViewBox {
  const width = 200;
  const scale = width / vb.width;
  const height = Math.round(vb.height * scale);
  const pixels = heartImage(art, width, height, { x: vb.x, y: vb.y, scale }, 1).readPixels();
  if (!pixels) return vb;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3]! > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return vb;
  return {
    x: vb.x + x0 / scale,
    y: vb.y + y0 / scale,
    width: (x1 - x0 + 1) / scale,
    height: (y1 - y0 + 1) / scale,
  };
}
