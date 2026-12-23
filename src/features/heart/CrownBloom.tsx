// A crown growing through its whole growth on a clock of its own, from nothing to full bloom: its
// first stage's pieces one by one, then each stage's in the order they were placed, the buds set to
// leave going as their stage passes. The crown cards in Settings play it when a crown comes to the
// middle; the welcome's heart plays it as its pearls are laid.

import {
  Atlas,
  FilterMode,
  MipmapMode,
  Skia,
  useRSXformBuffer,
  type SkImage,
  type SkRSXform,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import { CROWN_ROOM, growthOf } from './crown';
import type { FlowerStyle } from './flowerData';
import { FLOWERS } from './flowers';

/** The growth runs over this long, each piece growing in over this long. */
const BLOOM_MS = 1700;
const PIECE_MS = 360;
/** The whole growth, to the last piece fully grown, in ms of the clock. */
export const BLOOM_END = BLOOM_MS + PIECE_MS;
/** The stretch of the growth its first stage's pieces come in over, one by one. */
const FIRST = 0.15;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear } as const;
/** Empty slots: drawn at no size. */
const NONE = 1e9;
/** Before it grows, a piece is drawn too small to see, so its atlas is sent to the graphics card. */
const UNSEEN = 0.001;

/**
 * The crown `style` at `clock` ms of its growth (0 to BLOOM_END), in heart units, from `image`: its
 * atlas, or the atlas at `scale` of its size (the small one the cards and the welcome draw).
 */
export function CrownBloom({
  style,
  image,
  clock,
  scale = 1,
}: {
  style: FlowerStyle;
  image: SkImage;
  clock: SharedValue<number>;
  scale?: number;
}) {
  const growth = useMemo(() => {
    const full = FLOWERS[style];
    // The pieces where the smaller atlas has them: the same in every way but size.
    const flower = {
      ...full,
      pieces: full.pieces.map((piece) => ({
        ...piece,
        rect: piece.rect.map((v) => v * scale),
        base: piece.base.map((v) => v * scale),
        reach: piece.reach * scale,
      })),
    };
    const pieces = growthOf(flower).slice(0, CROWN_ROOM);
    const first = pieces.filter((piece) => piece.arrive === 0).length;
    let seen = 0;
    // Per slot: scos, ssin, tx, ty, x, y, when it starts growing and when it starts leaving (ms).
    const motion = new Array<number>(CROWN_ROOM * 8).fill(0);
    const sprites = Array.from({ length: CROWN_ROOM }, () => Skia.XYWHRect(0, 0, 1, 1));
    const tints = Array.from({ length: CROWN_ROOM }, () => Skia.Color('white'));
    for (let slot = 0; slot < CROWN_ROOM; slot++) motion[slot * 8 + 6] = NONE;
    pieces.forEach(({ placement: p, arrive, leave }, slot) => {
      // The first of them at once, so the welcome's crown begins with its first pearl.
      const at =
        arrive === 0 ? (FIRST * seen++) / Math.max(1, first) : FIRST + (1 - FIRST) * arrive;
      const gone = leave === null ? NONE : (FIRST + (1 - FIRST) * leave) * BLOOM_MS;
      motion.splice(slot * 8, 8, p.scos, p.ssin, p.tx, p.ty, p.x, p.y, at * BLOOM_MS, gone);
      const [x, y, w, h] = flower.pieces[p.piece]!.rect as [number, number, number, number];
      sprites[slot] = Skia.XYWHRect(x, y, w, h);
      const [r = 1, g = 1, b = 1] = p.tint;
      tints[slot] = Skia.Color(
        `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`,
      );
    });
    return { motion, sprites, tints };
  }, [style, scale]);
  const motion = growth.motion;
  const transforms = useRSXformBuffer(CROWN_ROOM, (val, index) => {
    'worklet';
    bloom(val, index, motion, clock.get());
  });
  return (
    <Atlas
      image={image}
      sprites={growth.sprites}
      transforms={transforms}
      colors={growth.tints}
      colorBlendMode="modulate"
      sampling={SAMPLING}
    />
  );
}

/** A piece's transform at `clock` ms: grown in from its stem's end, easing out, and shrunk away. */
function bloom(val: SkRSXform, index: number, motion: readonly number[], clock: number) {
  'worklet';
  const at = index * 8;
  const grown = Math.min(1, Math.max(0, (clock - motion[at + 6]!) / PIECE_MS));
  const gone = Math.min(1, Math.max(0, (clock - motion[at + 7]!) / PIECE_MS));
  const growing = 1 - Math.pow(1 - grown, 3);
  const k = gone > 0 ? growing * (1 - gone * gone) : Math.max(UNSEEN, growing);
  const x = motion[at + 4]!;
  const y = motion[at + 5]!;
  val.set(
    motion[at]! * k,
    motion[at + 1]! * k,
    x + (motion[at + 2]! - x) * k,
    y + (motion[at + 3]! - y) * k,
  );
}
