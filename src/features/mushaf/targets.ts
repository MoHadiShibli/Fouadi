// What a touch on a drawn page can land on: a word, an ayah's number (its end
// marker), or a surah's header. One list of rectangles per page, in the canvas's
// own points, built from what the drawing reports; the Mushaf asks it which target
// is under a finger and which bands to tint for a held ayah. Pure.

import type { PlacedUnit } from '@/quran/mushaf/units';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type Target =
  | {
      readonly kind: 'word';
      readonly ordinal: number;
      readonly position: number;
      readonly rect: Rect;
    }
  | { readonly kind: 'end'; readonly ordinal: number; readonly rect: Rect }
  | { readonly kind: 'header'; readonly surah: number; readonly rect: Rect };

/** A drawn line: its band and where each of its units landed. */
export interface TargetLine {
  readonly top: number;
  readonly bottom: number;
  readonly boxes: readonly { readonly x: number; readonly width: number }[];
  readonly units: readonly PlacedUnit[];
}

export interface HeaderBox {
  readonly surah: number;
  readonly rect: Rect;
}

/** A unit's target: its number when it ends an ayah, else its word. */
export function unitTarget(unit: PlacedUnit, rect: Rect): Target {
  return unit.end
    ? { kind: 'end', ordinal: unit.ordinal, rect }
    : { kind: 'word', ordinal: unit.ordinal, position: unit.position, rect };
}

export function pageTargets(lines: readonly TargetLine[], headers: readonly HeaderBox[]): Target[] {
  const targets: Target[] = [];
  for (const line of lines) {
    for (const [index, unit] of line.units.entries()) {
      const box = line.boxes[index];
      if (!box) continue;
      const rect = { x: box.x, y: line.top, width: box.width, height: line.bottom - line.top };
      targets.push(unitTarget(unit, rect));
    }
  }
  for (const header of headers) targets.push({ kind: 'header', ...header });
  return targets;
}

const holds = (rect: Rect, x: number, y: number) =>
  x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

/**
 * The target under a touch; else the nearest one on the same line (the band the
 * touch is in) within `reach` points. Never one on another line.
 */
export function targetAt(
  targets: readonly Target[],
  x: number,
  y: number,
  reach: number,
): Target | null {
  let nearest: Target | null = null;
  let distance = Infinity;
  for (const target of targets) {
    const { rect } = target;
    if (holds(rect, x, y)) return target;
    if (y < rect.y || y >= rect.y + rect.height) continue;
    const away = x < rect.x ? rect.x - x : x - (rect.x + rect.width);
    if (away < distance) {
      distance = away;
      nearest = target;
    }
  }
  return distance <= reach ? nearest : null;
}

/** The bands to tint for an ayah: one per line it is on, from its first word to its number. */
export function ayahBands(targets: readonly Target[], ordinal: number): Rect[] {
  const rows = new Map<number, { y: number; height: number; left: number; right: number }>();
  for (const target of targets) {
    if (target.kind === 'header' || target.ordinal !== ordinal) continue;
    const { rect } = target;
    const row = rows.get(rect.y);
    if (row) {
      row.left = Math.min(row.left, rect.x);
      row.right = Math.max(row.right, rect.x + rect.width);
    } else {
      rows.set(rect.y, {
        y: rect.y,
        height: rect.height,
        left: rect.x,
        right: rect.x + rect.width,
      });
    }
  }
  return [...rows.values()]
    .sort((a, b) => a.y - b.y)
    .map((row) => ({ x: row.left, y: row.y, width: row.right - row.left, height: row.height }));
}

/**
 * One box for each ayah, for a screen reader to land on: the lines that are the ayah's alone, else
 * its widest piece of a line it shares. No two overlap, so a finger never lands on one ayah and
 * hears another.
 */
export function ayahBoxes(targets: readonly Target[]): { ordinal: number; rect: Rect }[] {
  const lines = new Map<number, Set<number>>();
  for (const target of targets) {
    if (target.kind === 'header') continue;
    const line = lines.get(target.rect.y) ?? new Set<number>();
    lines.set(target.rect.y, line.add(target.ordinal));
  }
  const ordinals = new Set([...lines.values()].flatMap((line) => [...line]));
  return [...ordinals]
    .sort((a, b) => a - b)
    .map((ordinal) => {
      const bands = ayahBands(targets, ordinal);
      const alone = bands.filter((band) => lines.get(band.y)!.size === 1);
      const first = alone[0];
      const last = alone.at(-1);
      if (!first || !last) {
        return { ordinal, rect: bands.reduce((a, b) => (b.width > a.width ? b : a)) };
      }
      const x = Math.min(...alone.map((band) => band.x));
      const right = Math.max(...alone.map((band) => band.x + band.width));
      const height = last.y + last.height - first.y;
      return { ordinal, rect: { x, y: first.y, width: right - x, height } };
    });
}

/** A word's own box, to tint while its meaning shows. */
export function wordBand(
  targets: readonly Target[],
  ordinal: number,
  position: number,
): Rect | null {
  const found = targets.find(
    (target) =>
      target.kind === 'word' && target.ordinal === ordinal && target.position === position,
  );
  return found?.rect ?? null;
}
