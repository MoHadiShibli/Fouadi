// Sets every surah's name inside its own region (all 114 names on the whole heart, each fitting its
// shape). For each region the build script (scripts/build-heart-labels.mjs →
// assets/heart/labels.json) has found,
// for a range of box shapes, the tallest box that fits inside with a margin. Here
// each name, measured with the real font, takes the largest size any of its
// options allows: one line level, two lines level (names with a space), or one
// line along a long, slanted region. Then every name is held to one shared size (a big region must
// not shout), and only the names that cannot reach it step down, in a few even steps.
// Names sit in boxes inside disjoint regions, so they can never overlap. Pure.

/** One fitted box shape for a region, from the build script. Heart units. */
export interface FitEntry {
  /** Box width ÷ height. */
  readonly a: number;
  /** Height of the tallest box of that shape that fits. */
  readonly h: number;
  /** The box's centre. */
  readonly x: number;
  readonly y: number;
}

export interface RegionFits {
  readonly surahId: number;
  readonly flat: readonly FitEntry[];
  /** Present for long, slanted regions: the same table for boxes turned by `angle` (radians). */
  readonly turned?: { readonly angle: number; readonly fits: readonly FitEntry[] };
}

/** A name's width in em at one line, and, when it can break, the wider of its two lines. */
export interface NameMetrics {
  readonly oneLine: number;
  readonly twoLines: number | null;
}

export interface PlacedName {
  readonly surahId: number;
  /** Centre of the name, heart units. */
  readonly x: number;
  readonly y: number;
  /** Font size, heart units. */
  readonly size: number;
  readonly lines: 1 | 2;
  /** Rotation about the centre, radians (0 for level text). */
  readonly angle: number;
}

/** Height of one line of a name, in em: the face's ascent and descent with room for marks. */
export const LINE_EM = 1.25;
/** A level name is preferred unless turning it makes it this much larger. */
const TURN_GAIN = 1.15;
/** A second line costs a little readability; it must make the name this much larger. */
const BREAK_GAIN = 1.05;
/** The shared size is the size this share of names can reach. */
const SHARED_QUANTILE = 0.45;
/** Below the shared size, names step down by these fractions of it. */
const STEPS = [1, 0.85, 0.72, 0.6] as const;

/**
 * The tallest box of aspect `aspect` that fits, from a table of fitted shapes, taking the
 * next wider tabulated shape (never a taller box than was proven to fit). Beyond the
 * widest shape, a box is width-limited, so its height shrinks in proportion.
 */
export function fitFor(entries: readonly FitEntry[], aspect: number): FitEntry | null {
  if (entries.length === 0) return null;
  for (const entry of entries) {
    if (entry.a >= aspect) return entry;
  }
  const widest = entries[entries.length - 1]!;
  return { ...widest, h: (widest.h * widest.a) / aspect };
}

interface Option {
  readonly size: number;
  readonly lines: 1 | 2;
  readonly entry: FitEntry;
  readonly angle: number;
}

function option(
  entries: readonly FitEntry[],
  width: number,
  lines: 1 | 2,
  angle: number,
): Option | null {
  const height = lines * LINE_EM;
  const entry = fitFor(entries, width / height);
  return entry === null ? null : { size: entry.h / height, lines, entry, angle };
}

/**
 * The largest size a name can take in its region, and how it is set. With `cap`, a
 * name that already reaches the cap on one level line stays that way: breaking or
 * turning is only for names that need it to grow.
 */
export function fitName(metrics: NameMetrics, region: RegionFits, cap = Infinity): PlacedName {
  const level = option(region.flat, metrics.oneLine, 1, 0);
  let best = level;
  const reaches = (candidate: Option | null) => candidate !== null && candidate.size >= cap;
  if (!reaches(best) && metrics.twoLines !== null) {
    const broken = option(region.flat, metrics.twoLines, 2, 0);
    if (broken && (!best || broken.size > best.size * BREAK_GAIN)) best = broken;
  }
  if (!reaches(best) && region.turned) {
    const turned = option(region.turned.fits, metrics.oneLine, 1, region.turned.angle);
    if (turned && (!best || turned.size > best.size * TURN_GAIN)) best = turned;
  }
  if (!best) throw new Error(`No label fit for surah ${region.surahId}`);
  return {
    surahId: region.surahId,
    x: best.entry.x,
    y: best.entry.y,
    size: best.size,
    lines: best.lines,
    angle: best.angle,
  };
}

/** The size most names share: what a little under half of them can reach. */
export function sharedSize(sizes: readonly number[]): number {
  const sorted = [...sizes].sort((a, b) => a - b);
  return sorted[Math.floor(SHARED_QUANTILE * (sorted.length - 1))] ?? 0;
}

/**
 * A name's size under the shared size: the shared size itself if it fits, else the
 * largest step below it that fits, else exactly what fits (it must still fit).
 */
export function stepDown(fit: number, shared: number): number {
  for (const step of STEPS) if (fit >= shared * step) return shared * step;
  return fit;
}

/** Every name placed at one shared size where it can be. `metrics` is keyed by surah number. */
export function layoutNames(
  regions: readonly RegionFits[],
  metrics: ReadonlyMap<number, NameMetrics>,
): PlacedName[] {
  const measure = (region: RegionFits) => {
    const name = metrics.get(region.surahId);
    if (!name) throw new Error(`No measurement for surah ${region.surahId}`);
    return name;
  };
  const shared = sharedSize(regions.map((region) => fitName(measure(region), region).size));
  return regions.map((region) => {
    const name = fitName(measure(region), region, shared);
    return { ...name, size: stepDown(name.size, shared) };
  });
}
