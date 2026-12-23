// How the compact wird widget fills its box. Its rows: the parts beside the ring, the brass line,
// then the streak beside «سجّل وِردك». At its size it holds tight; made bigger, its text and ring
// grow to fill (up to GROW times), so no empty band shows above or below; made smaller, the line
// goes first, then the bottom row.

/** The widget's padding and the gap between its rows, in dp. */
export const PAD = 12;
export const GAP = 10;
/** How much bigger than the phone's text size the widget's text may grow to fill its box. */
export const GROW = 1.35;
/**
 * How much of its box the rows grow to fill: the rest is room for the text's own padding, which
 * Android adds above and below each line (a fit to the last dp cut the bottom row off).
 */
export const FILL = 0.9;
/** The ring's smallest and largest, in dp. */
export const RING_MIN = 72;
export const RING_MAX = 140;
/** Between two parts, in dp at text size 1. */
const PART_GAP = 4;
/** Line heights at text size 1 (ui/Text's Arabic roles): a part's name, its amount line. */
const NAME_LINE = 22;
const AMOUNT_LINE = 28;
/** The bottom row at text size 1: the button (a label line and its padding) or the count. */
const BOTTOM = 34;

export interface WirdFit {
  /** The text size the widget draws with: the phone's, grown to fill. */
  readonly scale: number;
  readonly ring: number;
  /** Whether the streak and the button show, and the brass line above them. */
  readonly bottom: boolean;
  readonly rule: boolean;
}

/** The fit for a widget `width` × `height` dp with `parts` parts, at the phone's text size. */
export function wirdFit(width: number, height: number, parts: number, fontScale: number): WirdFit {
  const partsAt = (scale: number) =>
    (parts * (NAME_LINE + AMOUNT_LINE) + (parts - 1) * PART_GAP) * scale;
  const rowAt = (scale: number) => Math.max(partsAt(scale), RING_MIN);
  const ringAt = (scale: number) =>
    Math.min(RING_MAX, Math.max(RING_MIN, Math.min(rowAt(scale), (width - 2 * PAD) * 0.34)));
  const ruled = GAP + 1;
  const fits = (scale: number, rule: boolean) =>
    2 * PAD + rowAt(scale) + GAP + BOTTOM * scale + (rule ? ruled : 0) <= height;

  if (fits(fontScale, true)) {
    // Grow until the rows fill FILL of the box, or GROW: only the text and the lines it sets grow;
    // the padding and the gaps stay.
    const room = height * FILL - 2 * PAD - GAP - ruled;
    const perScale = parts * (NAME_LINE + AMOUNT_LINE) + (parts - 1) * PART_GAP + BOTTOM;
    const scale = Math.min(fontScale * GROW, Math.max(fontScale, room / perScale));
    return { scale, ring: ringAt(scale), bottom: true, rule: true };
  }
  if (fits(fontScale, false)) {
    return { scale: fontScale, ring: ringAt(fontScale), bottom: true, rule: false };
  }
  return { scale: fontScale, ring: ringAt(fontScale), bottom: false, rule: false };
}
