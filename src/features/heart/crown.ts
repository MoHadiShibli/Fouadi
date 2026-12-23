// The heart's flower crowns (Damascene and Levantine, blooming as the learner memorizes): each
// style a crown of flowers painted for Fouadi (features/heart/flowers.ts) growing behind the heart
// from its upper edge, over the vessels and down the shoulders. Vines along the seams, a brass line
// version and flowers drawn in code were tried and dropped.
//
// Every crown is designed by hand, and brought in by scripts/import-crown-design.py as
// assets/heart/flowers/NAME.crown.json: each piece, the stage it appears at and the one it leaves
// at, its place in the order, its layer and its tint. The crowns composed by
// scripts/build-flower-crown.py before them are gone from the app; the composer lives on as the
// workshop's auto-fill. Here it only picks what to show for what is held, and gives each piece's
// place as a transform (Skia's RSXform), so the app and previews
// (scripts/preview-heart-ornament.ts) draw the same crown.

import { HEART_VIEWBOX } from './geometry';

/** One piece of a flower's artwork, as scripts/build-flower-atlas.py describes it. */
export interface FlowerPiece {
  /** Which piece of which sheet: the same from build to build, as the crown names it. */
  readonly id: string;
  /** A spray in flower, a sprig in bud, a leafy sprig, or a single flower. */
  readonly kind: 'spray' | 'buds' | 'leaves' | 'flower';
  /** Where it lies in the atlas: x, y, width, height, in pixels. */
  readonly rect: readonly number[];
  /** Its stem's end (a flower's centre), within its rect. */
  readonly base: readonly number[];
  /** The way it grows, from its base towards its middle, in radians. */
  readonly angle: number;
  /** How far it reaches from its base, in pixels. */
  readonly reach: number;
}

/**
 * A piece placed: which one, and Skia's RSXform for it (scale·cos, scale·sin, translation). A
 * flipped piece is drawn from its flipped copy in the atlas, as Skia's Atlas cannot flip one.
 */
export interface Placement {
  readonly piece: number;
  /** Where it grows from, in heart units: it grows in from this point. */
  readonly x: number;
  readonly y: number;
  /** Its place in the crown's growth. */
  readonly order: number;
  readonly scos: number;
  readonly ssin: number;
  readonly tx: number;
  readonly ty: number;
  /** Its tint: multipliers of red, green and blue (1 leaves it as painted). */
  readonly tint: readonly number[];
  /** Its layer: drawn in this order, back to front. */
  readonly z: number;
}

/** A piece as the crown's design places it (scripts/import-crown-design.py). */
export interface Planted {
  readonly kind: string;
  /** The piece's id; with "-m" after it, its flipped copy. */
  readonly piece: string;
  /** Where it grows from, in heart units. */
  readonly x: number;
  readonly y: number;
  /** The way it grows, in radians. */
  readonly toward: number;
  /** How far it reaches, in heart units. */
  readonly reach: number;
  /** Its tint, as the design sets it. */
  readonly tint: readonly number[];
  /** The stage it appears at: 0 before anything is held, 4 at the whole Qur'an. */
  readonly from: number;
  /** The stage it leaves at, if it does (a sprig in bud making way for its flowers). */
  readonly until: number | null;
  /** Its place in the order. */
  readonly seq: number;
  /** Its layer, back to front. */
  readonly z: number;
}

/** A flower's crown: its artwork's pieces, and where they are planted. */
export interface Flower {
  readonly pieces: readonly FlowerPiece[];
  readonly planted: readonly Planted[];
}

/** The most pieces any crown has: room enough for any style's drawing. */
export const CROWN_ROOM = 40;

/**
 * The heart's frame when it wears a crown: its own box with room above and beside it, so the sprays
 * over the vessels are not cut off (as ROOM in scripts/build-flower-crown.py).
 */
export const CROWN_VIEWBOX = {
  x: HEART_VIEWBOX.x - 85,
  y: HEART_VIEWBOX.y - 185,
  width: HEART_VIEWBOX.width + 170,
  height: HEART_VIEWBOX.height + 185,
} as const;

/**
 * Where a crowned heart is drawn: CROWN_VIEWBOX, which places and sizes it, with room round it for
 * the outermost flowers, which reach up to 40 beyond (the rose at the top).
 */
export const CROWN_MARGIN = 50;
export const CROWN_FRAME = {
  x: CROWN_VIEWBOX.x - CROWN_MARGIN,
  y: CROWN_VIEWBOX.y - CROWN_MARGIN,
  width: CROWN_VIEWBOX.width + 2 * CROWN_MARGIN,
  height: CROWN_VIEWBOX.height + 2 * CROWN_MARGIN,
} as const;

/** A piece planted with its base at (x, y), grown along `toward`, reaching `reach`. */
function plant(
  pieces: readonly FlowerPiece[],
  index: number,
  x: number,
  y: number,
  toward: number,
  reach: number,
  order: number,
  tint: readonly number[],
  z: number,
): Placement {
  const piece = pieces[index]!;
  const scale = reach / piece.reach;
  const turn = toward - piece.angle;
  const scos = Math.cos(turn) * scale;
  const ssin = Math.sin(turn) * scale;
  const bx = piece.base[0]!;
  const by = piece.base[1]!;
  return {
    piece: index,
    x,
    y,
    order,
    scos,
    ssin,
    tx: x - (scos * bx - ssin * by),
    ty: y - (ssin * bx + scos * by),
    tint,
    z,
  };
}

/**
 * How many of a crown's pieces have arrived with `share` held, whether or not some have since left
 * (it only ever grows): all of them grown and in flower, as the design has them.
 */
export function crownCounts(flower: Flower, share: number): { grown: number; open: number } {
  const t = progress(share) + 1e-9;
  const arrived = flower.planted.filter((p) => arrival(p, flower.planted) <= t).length;
  return { grown: arrived, open: arrived };
}

/**
 * How far a crown has grown with `held` of the Qur'an (0 to 1): its stages fall at 0, 1/4 … 1, more
 * early than late.
 */
export const progress = (held: number) => Math.pow(Math.min(1, Math.max(0, held)), 0.4);

/**
 * When a crown's piece arrives, in progress (0 to 1): at once if it shows before anything is held;
 * otherwise one by one through the stretch up to its stage, in the order they were placed.
 */
export function arrival(planted: Planted, all: readonly Planted[]): number {
  if (planted.from === 0) return 0;
  const same = all.filter((p) => p.from === planted.from).sort((a, b) => a.seq - b.seq);
  return (planted.from - 1) / 4 + ((same.indexOf(planted) + 1) / same.length) * 0.25;
}

/**
 * A flower's crown for how much of the Qur'an is held, `share` (0 to 1): what has arrived and not
 * left, full size, in the design's layers back to front.
 */
export function crown(flower: Flower, share: number): Placement[] {
  const { pieces, planted } = flower;
  const byId = new Map(pieces.map((piece, index) => [piece.id, index]));
  const t = progress(share) + 1e-9;
  const ranked = planted
    .map((p) => ({ p, when: arrival(p, planted) }))
    .sort((a, b) => a.when - b.when || a.p.seq - b.p.seq);
  const shown: Placement[] = [];
  ranked.forEach(({ p, when }, rank) => {
    const index = byId.get(p.piece);
    // A piece the artwork lacks is left out, never drawn wrong.
    if (when > t || (p.until !== null && p.until / 4 <= t) || index === undefined) return;
    shown.push(plant(pieces, index, p.x, p.y, p.toward, p.reach, rank, p.tint, p.z));
  });
  return shown.sort((a, b) => a.z - b.z);
}

/** A piece of a crown with when it arrives and when it leaves, in progress (0 to 1). */
export interface Growing {
  readonly placement: Placement;
  readonly arrive: number;
  /** When it leaves, or null if it stays to the end. */
  readonly leave: number | null;
}

/**
 * Every piece of a crown, those that leave too, in the design's layers back to front, with when
 * each arrives and leaves: the crown's whole growth, which a crown card in Settings plays through
 * when the crown is picked.
 */
export function growthOf(flower: Flower): Growing[] {
  const { pieces, planted } = flower;
  const byId = new Map(pieces.map((piece, index) => [piece.id, index]));
  return planted
    .map((p) => ({ p, when: arrival(p, planted) }))
    .sort((a, b) => a.when - b.when || a.p.seq - b.p.seq)
    .flatMap(({ p, when }, rank) => {
      const index = byId.get(p.piece);
      if (index === undefined) return [];
      const placement = plant(pieces, index, p.x, p.y, p.toward, p.reach, rank, p.tint, p.z);
      return [{ placement, arrive: when, leave: p.until === null ? null : p.until / 4 }];
    })
    .sort((a, b) => a.placement.z - b.placement.z);
}
