// The heart's seams drawn from a distance field worked out once from the geometry
// (scripts/build-heart-seams.mjs), rather than stroked as paths. Stroked, every seam was cut into
// new pieces at each step of a zoom: the dearest part of a frame (timed on a Galaxy S24, 44 ms a frame
// with them, 19 ms without). From the field, each pixel reads how far it is from the nearest seam
// and is painted if within half the seam's width: one picture, sharp and the same width on screen
// at any zoom, and the same over the moving heart's image as over the still heart.

import { FilterMode, loadData, MipmapMode, Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import field from '../../../assets/heart/seams.json';

/** Where the field lies, in heart units, and the farthest distance it holds. */
export const SEAM_FIELD = {
  x: field.x,
  y: field.y,
  width: field.cols * field.texel,
  height: field.rows * field.texel,
  reach: field.reach,
} as const;

/** Read between cells as a straight blend: the field is exact along every seam that way. */
export const SEAM_SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None } as const;

/**
 * Each channel holds the distance to the nearest seam, signed by one bit of the colour of the region
 * the point lies in; the nearest of the three is the distance (see the build script). A seam reaches
 * `halfWidth` either side of its line, its edge smoothed over `aa` either side, in heart units.
 */
export const SEAM_SHADER = Skia.RuntimeEffect.Make(`
uniform shader field;
uniform float reach;
uniform float halfWidth;
uniform float aa;
uniform half4 color;

half4 main(float2 xy) {
  half3 s = field.eval(xy).rgb;
  float3 d = abs(float3(s) * 2.0 - 1.0) * reach;
  float dist = min(d.r, min(d.g, d.b));
  half cover = half(clamp((halfWidth + aa - dist) / (2.0 * aa), 0.0, 1.0));
  return half4(color.rgb * color.a, color.a) * cover;
}`)!;

// Decoded on the JavaScript thread as soon as the heart's code loads, not when first drawn.
const decoded: Promise<SkImage | null> = loadData(
  require('../../../assets/heart/seams.png'),
  (data) => {
    const lazy = Skia.Image.MakeImageFromEncoded(data);
    try {
      return lazy?.makeNonTextureImage() ?? lazy;
    } catch {
      return lazy;
    }
  },
);

/** The field, once decoded (null until then, or if it cannot be). */
export function useSeamField(): SkImage | null {
  const [image, setImage] = useState<SkImage | null>(null);
  useEffect(() => {
    let live = true;
    void decoded.then((found) => {
      if (live) setImage(found);
    });
    return () => {
      live = false;
    };
  }, []);
  return image;
}
