// The look's pattern as faint lines (docs/patterns.md): one lattice cell repeated over a box. Each
// place has a lattice of its own: the hero, a sheet and the tab bar their own; an empty page the
// page corner's, so its lines line up with the corner. Sizes are in dp.

import { PAGE_LATTICE, PATTERN_CELLS, type PatternName } from './patternCells';

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Lattice {
  /** One unit of the pattern, in dp. */
  readonly unit: number;
  /** A lattice point, in the box's own dp. */
  readonly origin: Point;
}

const DOOR_UNIT = 56; // the decagon's apothem, in dp
const FIELD_REPEAT = 82.13; // the field's repeat near which a hero or sheet fits it, in dp

/** The field's unit for a repeat of `repeat` dp. */
const fieldUnit = (repeat: number) => repeat / Math.hypot(...PATTERN_CELLS.field.a);

/**
 * The hero's lines: the door with a rosette 30% across and 70% down; the field from the centre,
 * fitted across.
 */
export function heroLattice(name: PatternName, width: number, height: number): Lattice {
  if (name === 'door') return { unit: DOOR_UNIT, origin: { x: width * 0.3, y: height * 0.7 } };
  const repeat = width / Math.max(1, Math.round(width / FIELD_REPEAT));
  return { unit: fieldUnit(repeat), origin: { x: width / 2, y: height / 2 } };
}

/** A sheet's lines: a lattice point 70% across and 37 dp down. */
export function sheetLattice(name: PatternName, width: number): Lattice {
  return {
    unit: name === 'door' ? DOOR_UNIT : fieldUnit(FIELD_REPEAT),
    origin: { x: width * 0.7, y: 37.33 },
  };
}

/** The tab bar's glow: a lattice point at the top of the chosen tab. */
export function tabLattice(centre: number): Lattice {
  return { unit: 31.73, origin: { x: centre, y: 0 } };
}

/** The page lattice's origin in a box whose top-left corner sits at (x, y) on a page `page` dp wide. */
export function latticeOrigin(name: PatternName, page: number, x: number, y: number): Point {
  const { right, top } = PAGE_LATTICE[name];
  return { x: page - right - x, y: top - y };
}

/**
 * The pattern's lines over a box `width` × `height` dp, as an SVG path, a lattice point at
 * `origin`, `unit` dp to the unit (the page corner's, unless given); every line touches the box.
 */
export function linesPath(
  name: PatternName,
  width: number,
  height: number,
  origin: Point,
  unit: number = PAGE_LATTICE[name].unit,
): string {
  if (width <= 0 || height <= 0) return '';
  const { a, b, reach, segments } = PATTERN_CELLS[name];
  const { x: ox, y: oy } = origin;
  // The box in units, grown by a cell's reach: any cell whose lines can touch it starts in here.
  const left = -ox / unit - reach;
  const right = (width - ox) / unit + reach;
  const top = -oy / unit - reach;
  const bottom = (height - oy) / unit + reach;
  const det = a[0] * b[1] - a[1] * b[0];
  const cells = [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
  ].map(([x, y]) => [(b[1] * x! - b[0] * y!) / det, (-a[1] * x! + a[0] * y!) / det] as const);
  const is = cells.map(([i]) => i);
  const js = cells.map(([, j]) => j);
  let d = '';
  for (let i = Math.floor(Math.min(...is)); i <= Math.ceil(Math.max(...is)); i++) {
    for (let j = Math.floor(Math.min(...js)); j <= Math.ceil(Math.max(...js)); j++) {
      const cx = i * a[0] + j * b[0];
      const cy = i * a[1] + j * b[1];
      if (cx < left || cx > right || cy < top || cy > bottom) continue;
      for (let k = 0; k < segments.length; k += 4) {
        const x1 = ox + (cx + segments[k]!) * unit;
        const y1 = oy + (cy + segments[k + 1]!) * unit;
        const x2 = ox + (cx + segments[k + 2]!) * unit;
        const y2 = oy + (cy + segments[k + 3]!) * unit;
        if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > width) continue;
        if (Math.max(y1, y2) < 0 || Math.min(y1, y2) > height) continue;
        d += `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
      }
    }
  }
  return d;
}
