// Where the heart's surah names can be drawn. Each region has a place for its
// name, but at the whole-heart scale (and with English names, which run wider
// than Arabic) neighbouring names would sit on one another. The largest region's
// name wins; a smaller one that would overlap it is left for the zoomed view.
// Pure.

/** An average glyph is about this wide, in em, for the width a name needs. */
const GLYPH_EM = 0.55;
/** Names may touch a little: the measure is an average, not the real width. */
const SLACK = 0.92;

export interface NamePlace {
  readonly id: number;
  readonly name: string;
  /** Font size in points. */
  readonly size: number;
  /** Centre of the name, in points. */
  readonly x: number;
  readonly y: number;
}

/** How wide a name is likely to be at a size, in points. */
export function nameWidth(name: string, size: number): number {
  return name.length * size * GLYPH_EM;
}

function overlaps(a: NamePlace, b: NamePlace): boolean {
  const across = ((nameWidth(a.name, a.size) + nameWidth(b.name, b.size)) / 2) * SLACK;
  const down = (a.size + b.size) / 2;
  return Math.abs(a.x - b.x) < across && Math.abs(a.y - b.y) < down;
}

/** The names that can all be drawn together, largest first; the rest are dropped. */
export function declutter<T extends NamePlace>(places: readonly T[]): T[] {
  const kept: T[] = [];
  for (const place of [...places].sort((a, b) => b.size - a.size || a.id - b.id)) {
    if (kept.every((other) => !overlaps(place, other))) kept.push(place);
  }
  return kept;
}
