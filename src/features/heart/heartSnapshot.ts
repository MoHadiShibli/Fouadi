// The whole heart as one image, made while it is still, to draw while it moves. Drawn as it is (the
// crown, its shade and backing, the tiles, the names), each frame of a zoom redrew every part at
// the new size; timed on a Galaxy S24, a zone's zoom ran at a median of 44 ms a frame with the crown
// on, every part adding to it. One image costs a frame almost nothing; when the heart settles, it
// is drawn as ever again, sharp at the new size. The seams are left out: baked in, they thickened
// as the image was zoomed, so they are drawn over it from their own field (seamField), their width
// on screen at any zoom.

import {
  BlendMode,
  FilterMode,
  MipmapMode,
  Skia,
  type SkImage,
  type SkPath,
  type SkPicture,
  type SkRect,
  type SkRSXform,
} from '@shopify/react-native-skia';

import type { ViewBox } from './geometry';
import { paintHeartShade } from './HeartShade';

const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;

export interface AtlasDraw {
  readonly image: SkImage;
  readonly sprites: readonly SkRect[];
  readonly transforms: readonly SkRSXform[];
  readonly colors: readonly Float32Array[];
}

export interface SnapshotInput {
  /** The part of the heart drawn: the crown's room above it when one is worn. */
  readonly viewBox: ViewBox;
  /** Pixels to a heart unit in the image. */
  readonly resolution: number;
  /** The crown, grown in full, with the heart's shade over it and the backing behind the heart. */
  readonly crown: { readonly pieces: AtlasDraw; readonly backing: SkPath } | null;
  readonly shade: boolean;
  readonly light: boolean;
  readonly ground: string;
  readonly tiles: SkPicture;
  readonly names: AtlasDraw | null;
}

/** The heart drawn once into an image the drawing thread can use, or null when it cannot be. */
export function heartSnapshot(input: SnapshotInput): SkImage | null {
  const { viewBox: vb, resolution: k } = input;
  const width = Math.ceil(vb.width * k);
  const height = Math.ceil(vb.height * k);
  const surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));
  canvas.scale(k, k);
  canvas.translate(-vb.x, -vb.y);
  const paint = Skia.Paint();
  if (input.crown) {
    const { pieces, backing } = input.crown;
    canvas.drawAtlas(
      pieces.image,
      [...pieces.sprites],
      [...pieces.transforms],
      paint,
      BlendMode.Modulate,
      [...pieces.colors],
      SAMPLING,
    );
    if (input.shade) paintHeartShade(canvas, input.light);
    const back = Skia.Paint();
    back.setColor(Skia.Color(input.ground));
    canvas.drawPath(backing, back);
  }
  canvas.drawPicture(input.tiles);
  if (input.names) {
    canvas.drawAtlas(
      input.names.image,
      [...input.names.sprites],
      [...input.names.transforms],
      paint,
      BlendMode.Modulate,
      [...input.names.colors],
      SAMPLING,
    );
  }
  surface.flush();
  const image = surface.makeImageSnapshot();
  // Made on this thread, drawn on the drawing thread: kept in memory rather than on this thread's
  // graphics card.
  try {
    return image.makeNonTextureImage() ?? image;
  } catch {
    return image;
  }
}
