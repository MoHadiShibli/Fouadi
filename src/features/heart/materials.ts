// How each region state is painted: flat colours for the bands, hatching for what is memorized and
// never reviewed, and a visible tile for what is not memorized, so pearl never vanishes on a light
// ground. The tile, the hatching and the seams come from the theme (ui/tokens). A pearl surah is
// nacre as on a Damascene cabinet door (scripts/patterns/door.py): each its own colouring and
// grain, turned its own way and kept so, with two or three broad, faint sheen streaks along it
// (cream, not silver, and no regular waves); and a light passes over the pearls once when the heart
// appears.

import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

import { bands, type Palette } from '@/ui/tokens';

import type { Box } from './geometry';

/** Diagonal hatching, in heart viewBox units. */
const HATCH = /* glsl */ `
uniform float3 u_base;
uniform float3 u_line;
uniform float u_spacing;
half4 main(float2 xy) {
  float d = fract((xy.x + xy.y) / u_spacing);
  float line = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.18, 0.26, d));
  return half4(half3(mix(u_base, u_line, line * 0.85)), 1.0);
}
`;

const hatchEffect: SkRuntimeEffect | null = Skia.RuntimeEffect.Make(HATCH);
if (!hatchEffect) throw new Error('Hatch shader failed to compile');
export const HATCH_SHADER: SkRuntimeEffect = hatchEffect;

/**
 * Nacre, in heart viewBox units: five colours along the grain (from `u_from` to `u_to`), and two
 * or three broad, faint streaks across it, gently bent, as the door's pieces have; and fine,
 * uneven growth lines, as real shell has.
 */
const NACRE = /* glsl */ `
uniform float3 u_c0;
uniform float3 u_c1;
uniform float3 u_c2;
uniform float3 u_c3;
uniform float3 u_c4;
uniform float2 u_from;
uniform float2 u_to;
uniform float u_seed;
uniform float u_band;
float hash(float2 p) {
  return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  float2 k = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), k.x),
             mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), k.x), k.y);
}
half4 main(float2 xy) {
  float2 d = u_to - u_from;
  float s = clamp(dot(xy - u_from, d) / dot(d, d), 0.0, 1.0) * 4.0;
  float3 c = mix(u_c0, u_c1, clamp(s, 0.0, 1.0));
  c = mix(c, u_c2, clamp(s - 1.0, 0.0, 1.0));
  c = mix(c, u_c3, clamp(s - 2.0, 0.0, 1.0));
  c = mix(c, u_c4, clamp(s - 3.0, 0.0, 1.0));
  float2 along = normalize(d);
  float2 across = float2(-along.y, along.x);
  float u = dot(xy, along) / u_band;
  float v = dot(xy, across) / u_band;
  float w = u + 0.12 * sin(v * 2.1 + u_seed) + u_seed;
  float band = sin(w * 6.2831853);
  c = mix(c, float3(1.0), smoothstep(0.2, 1.0, band) * 0.10);
  c = mix(c, float3(0.42, 0.45, 0.44), smoothstep(0.6, 1.0, -band) * 0.04);
  // Small imperfections: uneven growth lines across the grain, never regular.
  float2 q = float2(u * 4.0, v * 0.6) + u_seed * 7.0;
  float grain = noise(q) * 0.65 + noise(q * 2.3 + 11.0) * 0.35;
  c += (grain - 0.5) * 0.06;
  return half4(half3(c), 1.0);
}
`;

const nacreEffect: SkRuntimeEffect | null = Skia.RuntimeEffect.Make(NACRE);
if (!nacreEffect) throw new Error('Nacre shader failed to compile');
export const NACRE_SHADER: SkRuntimeEffect = nacreEffect;

/**
 * The light passing over the pearls: a broad soft band across the heart's diagonal at `u_light`
 * (0 at its top left, 1 at its bottom right), transparent elsewhere.
 */
const SHEEN = /* glsl */ `
uniform float4 u_heart;
uniform float u_light;
half4 main(float2 xy) {
  float p = ((xy.x - u_heart.x) + (xy.y - u_heart.y)) / (u_heart.z + u_heart.w);
  float k = (p - u_light) / 0.07;
  float g = exp(-k * k) * 0.42;
  return half4(g, g, g, g);
}
`;

const sheenEffect: SkRuntimeEffect | null = Skia.RuntimeEffect.Make(SHEEN);
if (!sheenEffect) throw new Error('Sheen shader failed to compile');
export const SHEEN_SHADER: SkRuntimeEffect = sheenEffect;

type RGB = readonly [number, number, number];

/** #RRGGBB → [r, g, b] in 0–1. */
const rgb = (hex: string): RGB => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

export type Material =
  | { readonly kind: 'flat'; readonly color: string }
  | { readonly kind: 'hatch'; readonly base: RGB; readonly line: RGB }
  /** A static diagonal gradient across the region's bounds (top-left → bottom-right). */
  | {
      readonly kind: 'gradient';
      readonly colors: readonly string[];
      readonly positions: readonly number[];
      /**
       * Nacre colourings, five colours each: where a region is painted, it takes one of them, and
       * its grain, by its surah (`nacreUniforms`). Swatches show `colors`.
       */
      readonly nacre?: readonly (readonly string[])[];
    };

export type RegionVisual =
  'empty' | 'unassessed' | 'weak' | 'review' | 'stable' | 'strong' | 'pearl';

export type HeartMaterials = Readonly<Record<RegionVisual, Material>>;

/**
 * The pearl: the design's own gradient for swatches, and for the heart its nacre, in three
 * colourings of the design's cream, white with faint green and rose.
 */
const PEARL: Material = {
  kind: 'gradient',
  colors: ['#FBF6EE', '#DDE7E1', '#F1E5D6', '#CFD8D6'],
  positions: [0, 0.38, 0.66, 1],
  nacre: [
    ['#FBF6EE', '#DDE7E1', '#F1E5D6', '#CFD8D6', '#F6EEF3'],
    ['#FCF8F1', '#E6E2EE', '#F5E7DB', '#DCE4EA', '#EFF3EC'],
    ['#F7F1E8', '#E2EDE7', '#EDE1E8', '#F4EADC', '#D8E2E4'],
  ],
};

/** The grain's turns, as on the door. */
const GRAIN_DEGREES = [20, 65, 110, 155, 200, 245];
/** A streak's spacing, as a share of the region's half-diagonal: two or three across it. */
const STREAK = 0.8;

/**
 * A region's nacre uniforms, in NACRE's order: its colouring, its grain's line across its bounds
 * and its bands' phase, all from its surah, so it looks the same every time it is drawn.
 */
export function nacreUniforms(
  surahId: number,
  bounds: Box,
  sets: readonly (readonly string[])[],
): Record<string, number | readonly number[]> {
  const hash = Math.imul(surahId, 2654435761) >>> 0;
  const set = sets[hash % sets.length]!;
  const angle = (GRAIN_DEGREES[(hash >>> 3) % GRAIN_DEGREES.length]! * Math.PI) / 180;
  const cx = (bounds.x0 + bounds.x1) / 2;
  const cy = (bounds.y0 + bounds.y1) / 2;
  const reach = Math.hypot(bounds.x1 - bounds.x0, bounds.y1 - bounds.y0) / 2;
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  return {
    u_c0: rgb(set[0]!),
    u_c1: rgb(set[1]!),
    u_c2: rgb(set[2]!),
    u_c3: rgb(set[3]!),
    u_c4: rgb(set[4]!),
    u_from: [cx - dx, cy - dy],
    u_to: [cx + dx, cy + dy],
    u_seed: ((hash >>> 7) % 1000) / 159,
    u_band: reach * STREAK,
  };
}

/** `nacreUniforms` flattened, for `makeShader`. */
export const nacreUniformList = (uniforms: Record<string, number | readonly number[]>): number[] =>
  Object.values(uniforms).flatMap((value) => (typeof value === 'number' ? [value] : [...value]));

const made = new WeakMap<Palette, HeartMaterials>();

/** Every state's material in a theme's palette (one object per palette, so it can be memoized on). */
export function heartMaterials(colors: Palette): HeartMaterials {
  let materials = made.get(colors);
  if (!materials) {
    materials = {
      empty: { kind: 'flat', color: colors.tile },
      unassessed: { kind: 'hatch', base: rgb(colors.tile), line: rgb(colors.hatch) },
      weak: { kind: 'flat', color: bands.weak },
      review: { kind: 'flat', color: bands.review },
      stable: { kind: 'flat', color: bands.stable },
      strong: { kind: 'flat', color: bands.strong },
      pearl: PEARL,
    };
    made.set(colors, materials);
  }
  return materials;
}
