// The heart's shade on the crown behind it (it gives depth, and darkens the stems where they meet
// the heart): the heart's shape in black, soft at its edge, drawn between the crown and the heart,
// so only its edge shows. Drawn once into a small picture of its own, and that is what each frame
// draws: a blur worked out afresh on every frame of a pinch or a drag cost the phone. Half a pixel
// per heart unit is plenty for something so soft.

import { BlurStyle, Image, Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { useTheme } from '@/ui/theme';

import { HEART_VIEWBOX } from './geometry';
import { SEAMS } from './HeartCanvas';

/** How dark at the heart's edge, and how soft, in heart units. */
const SHADE_OPACITY = 0.45;
/** On the light theme, this share of it (the whole of it is too strong there). */
const LIGHT_SHARE = 0.35;
const SHADE_BLUR = 12;
const SHADE_PX = 0.5;
const SHADE_PAD = SHADE_BLUR * 3;
const SHADE_BOX = {
  x: HEART_VIEWBOX.x - SHADE_PAD,
  y: HEART_VIEWBOX.y - SHADE_PAD,
  width: HEART_VIEWBOX.width + 2 * SHADE_PAD,
  height: HEART_VIEWBOX.height + 2 * SHADE_PAD,
};

let shade: SkImage | null | undefined;
function heartShade(): SkImage | null {
  if (shade !== undefined) return shade;
  const surface = Skia.Surface.Make(
    Math.ceil(SHADE_BOX.width * SHADE_PX),
    Math.ceil(SHADE_BOX.height * SHADE_PX),
  );
  if (!surface) return (shade = null);
  const canvas = surface.getCanvas();
  canvas.scale(SHADE_PX, SHADE_PX);
  canvas.translate(-SHADE_BOX.x, -SHADE_BOX.y);
  const paint = Skia.Paint();
  paint.setColor(Skia.Color('black'));
  paint.setAlphaf(SHADE_OPACITY);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, SHADE_BLUR, true));
  canvas.drawPath(SEAMS, paint);
  surface.flush();
  return (shade = surface.makeImageSnapshot());
}

/** The same shade drawn straight onto a canvas, for a heart drawn off screen (a widget). */
export function paintHeartShade(canvas: SkCanvas, light: boolean): void {
  const image = heartShade();
  if (!image) return;
  const paint = Skia.Paint();
  paint.setAlphaf(light ? LIGHT_SHARE : 1);
  canvas.drawImageRect(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(SHADE_BOX.x, SHADE_BOX.y, SHADE_BOX.width, SHADE_BOX.height),
    paint,
  );
}

/** The shade, in heart units: draw it over the crown and under the heart. */
export function HeartShade() {
  const { scheme } = useTheme();
  const image = useMemo(() => heartShade(), []);
  if (!image) return null;
  return (
    <Image
      image={image}
      opacity={scheme === 'light' ? LIGHT_SHARE : 1}
      x={SHADE_BOX.x}
      y={SHADE_BOX.y}
      width={SHADE_BOX.width}
      height={SHADE_BOX.height}
      fit="fill"
    />
  );
}
