// The tajweed page fonts (KFGQPC V4) are colour fonts with several palettes: light
// text, dark text, and plainer ones. Skia here draws a colour font with its first
// palette and cannot be told to use another, so the font's bytes are edited before
// it is loaded: the chosen palette becomes the first, and its text becomes the
// page's ink. Entry 14 includes real ink as well as unwanted rectangle contours;
// it must remain opaque. Any rectangle cleanup has to operate on outlines. Pure.

const TABLE_RECORDS = 12;
const TABLE_RECORD_SIZE = 16;
const INK_ENTRIES = new Set([0, 13, 14]);
const ORNAMENT_ENTRIES = new Set([10, 11, 12]);
/** The KFGQPC V4 font's last three palettes turn off the tajweed rules. */
const FIRST_PLAIN_PALETTE = 3;

function findTable(view: DataView, tag: string): number | null {
  if (view.byteLength < TABLE_RECORDS) return null;
  const count = view.getUint16(4);
  for (let index = 0; index < count; index += 1) {
    const record = TABLE_RECORDS + index * TABLE_RECORD_SIZE;
    if (record + TABLE_RECORD_SIZE > view.byteLength) return null;
    const name = String.fromCharCode(
      view.getUint8(record),
      view.getUint8(record + 1),
      view.getUint8(record + 2),
      view.getUint8(record + 3),
    );
    if (name === tag) return view.getUint32(record + 8);
  }
  return null;
}

/**
 * A copy of the KFGQPC V4 font that draws with `palette` by default, its text
 * set to `ink` ([r, g, b]). A plain palette
 * draws the rules in the same ink too; ornamental colours stay as published.
 * `colours` ('#RRGGBB' by entry) replaces the palette's own colour for those
 * entries, so every print draws a rule in the one scheme; the ink wins over it.
 */
export function withPalette(
  font: Uint8Array,
  palette: number,
  ink: readonly [number, number, number],
  colours: Readonly<Record<number, string>> = {},
): Uint8Array {
  const bytes = font.slice();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const cpal = findTable(view, 'CPAL');
  if (cpal === null) throw new Error('Not a colour font: no CPAL table');
  const palettes = view.getUint16(cpal + 4);
  if (!Number.isInteger(palette) || palette < 0 || palette >= palettes)
    throw new RangeError(`No palette ${palette}`);
  const indices = cpal + 12;
  const first = view.getUint16(indices + 2 * palette);
  view.setUint16(indices, first);
  const records = cpal + view.getUint32(cpal + 8) + 4 * first;
  const entries = view.getUint16(cpal + 2);
  for (let entry = 0; entry < entries; entry += 1) {
    // Colour records are blue, green, red, alpha. Do not make entry 14
    // transparent: the full-font audit found thousands of real curves in it.
    const record = records + 4 * entry;
    const colour = colours[entry];
    const rgb =
      INK_ENTRIES.has(entry) || (palette >= FIRST_PLAIN_PALETTE && !ORNAMENT_ENTRIES.has(entry))
        ? ink
        : colour !== undefined
          ? rgbOf(colour)
          : null;
    if (rgb) {
      view.setUint8(record, rgb[2]);
      view.setUint8(record + 1, rgb[1]);
      view.setUint8(record + 2, rgb[0]);
      view.setUint8(record + 3, 255);
    }
  }
  return bytes;
}

/** '#RRGGBB' as [r, g, b]. */
export function rgbOf(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.replace('#', '').slice(0, 6), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
