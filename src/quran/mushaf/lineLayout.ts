// Where each unit of a mushaf line sits across the page. Units run right to left;
// the caller measures them with the mushaf's font and draws them where this says.
// Pure.

export interface Box {
  /** The unit's left edge, from the line's left edge. */
  readonly x: number;
  readonly width: number;
}

/**
 * - packed: units touch, and the run is centred. Page fonts work this way: each
 *   glyph carries its own spacing, and a full line fills the width by design.
 * - spread: words are separated by equal gaps that fill the line. A line that would
 *   need gaps wider than `maxGap` (a surah's short last line) is centred at its
 *   natural `gap` instead.
 */
export type LineMode =
  | { readonly mode: 'packed' }
  | { readonly mode: 'spread'; readonly gap: number; readonly maxGap: number };

export interface PlacedLine {
  readonly boxes: Box[];
  /** Below 1 when the line is wider than the page and has been squeezed to fit. */
  readonly scale: number;
}

export function placeLine(widths: readonly number[], width: number, mode: LineMode): PlacedLine {
  if (widths.length === 0) return { scale: 1, boxes: [] };
  const total = widths.reduce((sum, unit) => sum + unit, 0);
  const gaps = widths.length - 1;
  let gap = mode.mode === 'spread' ? mode.gap : 0;
  let scale = 1;
  const natural = total + gaps * gap;
  if (natural > width) {
    scale = width / natural;
  } else if (mode.mode === 'spread' && gaps > 0) {
    const stretched = (width - total) / gaps;
    if (stretched <= mode.maxGap) gap = stretched;
  }

  const run = (total + gaps * gap) * scale;
  let right = width - (width - run) / 2;
  const boxes = widths.map((unit) => {
    const scaled = unit * scale;
    const box = { x: right - scaled, width: scaled };
    right -= scaled + gap * scale;
    return box;
  });
  return { scale, boxes };
}

/**
 * The unit under a touch at `x`: the box that holds it, or else the nearest box
 * within `reach`.
 */
export function boxAt(boxes: readonly Box[], x: number, reach = Infinity): number | null {
  let nearest: number | null = null;
  let distance = Infinity;
  for (const [index, box] of boxes.entries()) {
    const away = x < box.x ? box.x - x : x > box.x + box.width ? x - (box.x + box.width) : 0;
    if (away < distance) {
      distance = away;
      nearest = index;
    }
  }
  return distance <= reach ? nearest : null;
}
