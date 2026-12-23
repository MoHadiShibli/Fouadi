import { describe, expect, it } from 'vitest';

import { withPalette } from './fontPalette';

/** A font holding only a CPAL table: `palettes` lists each palette's colours as [r, g, b]. */
function fontWith(palettes: [number, number, number][][]): Uint8Array {
  const entries = palettes[0]!.length;
  const records = palettes.flat();
  const cpalLength = 12 + 2 * palettes.length + 4 * records.length;
  const cpalOffset = 12 + 16;
  const bytes = new Uint8Array(cpalOffset + cpalLength);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, 1);
  bytes.set(
    [...'CPAL'].map((c) => c.charCodeAt(0)),
    12,
  );
  view.setUint32(12 + 8, cpalOffset);
  view.setUint32(12 + 12, cpalLength);
  view.setUint16(cpalOffset + 2, entries);
  view.setUint16(cpalOffset + 4, palettes.length);
  view.setUint16(cpalOffset + 6, records.length);
  const recordsAt = 12 + 2 * palettes.length;
  view.setUint32(cpalOffset + 8, recordsAt);
  palettes.forEach((_, index) => view.setUint16(cpalOffset + 12 + 2 * index, index * entries));
  records.forEach(([r, g, b], index) => {
    bytes.set([b, g, r, 255], cpalOffset + recordsAt + 4 * index);
  });
  return bytes;
}

/** The first palette's colours, as a font would draw them by default. */
function defaultPalette(bytes: Uint8Array): [number, number, number][] {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const cpal = 12 + 16;
  const entries = view.getUint16(cpal + 2);
  const first = view.getUint16(cpal + 12);
  const recordsAt = cpal + view.getUint32(cpal + 8);
  return Array.from({ length: entries }, (_, entry) => {
    const at = recordsAt + 4 * (first + entry);
    return [bytes[at + 2]!, bytes[at + 1]!, bytes[at]!];
  });
}

function defaultAlpha(bytes: Uint8Array, entry: number): number {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const cpal = 12 + 16;
  const first = view.getUint16(cpal + 12);
  return view.getUint8(cpal + view.getUint32(cpal + 8) + 4 * (first + entry) + 3);
}

describe('choosing a colour font’s palette', () => {
  const light: [number, number, number][] = [
    [0, 0, 0],
    [255, 0, 0],
  ];
  const dark: [number, number, number][] = [
    [255, 255, 255],
    [255, 120, 120],
  ];

  it('makes another palette the default, with its text colour set to the ink', () => {
    const patched = withPalette(fontWith([light, dark]), 1, [237, 227, 211]);
    expect(defaultPalette(patched)).toEqual([
      [237, 227, 211],
      [255, 120, 120],
    ]);
  });

  it('can keep the first palette and only change its text colour', () => {
    expect(defaultPalette(withPalette(fontWith([light, dark]), 0, [40, 30, 20]))).toEqual([
      [40, 30, 20],
      [255, 0, 0],
    ]);
  });

  it('leaves the original bytes alone', () => {
    const font = fontWith([light, dark]);
    const before = font.slice();
    withPalette(font, 1, [1, 2, 3]);
    expect(font).toEqual(before);
  });

  // Entry 14 also contains real nonrectangular contours on other pages.
  it('keeps all foreground entries opaque while preserving rules and ornaments', () => {
    const colours: [number, number, number][] = Array.from({ length: 16 }, (_, entry) => [
      entry,
      entry + 20,
      entry + 40,
    ]);
    const patched = withPalette(fontWith([colours]), 0, [40, 30, 20]);
    const actual = defaultPalette(patched);
    expect(actual[0]).toEqual([40, 30, 20]);
    expect(actual[13]).toEqual([40, 30, 20]);
    expect(actual[14]).toEqual([40, 30, 20]);
    expect(actual[5]).toEqual(colours[5]);
    expect(actual.slice(10, 13)).toEqual(colours.slice(10, 13));
    expect(defaultAlpha(patched, 14)).toBe(255);
    expect(defaultAlpha(patched, 5)).toBe(255);
  });

  it.each([3, 4])('uses the page ink for every rule in plain palette %i', (palette) => {
    const coloured: [number, number, number][] = Array.from({ length: 16 }, () => [255, 0, 0]);
    const plain: [number, number, number][] = Array.from({ length: 16 }, () => [0, 0, 0]);
    const font = fontWith([coloured, coloured, coloured, plain, plain]);
    const patched = withPalette(font, palette, [237, 227, 211]);
    const actual = defaultPalette(patched);
    for (const entry of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 14, 15])
      expect(actual[entry]).toEqual([237, 227, 211]);
    expect(actual.slice(10, 13)).toEqual(plain.slice(10, 13));
    expect(defaultAlpha(patched, 14)).toBe(255);
  });

  it('draws the entries it is given in the colours it is given, and the ink over them', () => {
    const patched = withPalette(fontWith([light, dark]), 1, [237, 227, 211], {
      0: '#123456',
      1: '#C38A08',
    });
    expect(defaultPalette(patched)).toEqual([
      [237, 227, 211],
      [0xc3, 0x8a, 0x08],
    ]);
  });

  it('refuses a font without colour palettes, or a palette it does not have', () => {
    expect(() => withPalette(new Uint8Array(12), 0, [0, 0, 0])).toThrow();
    expect(() => withPalette(fontWith([light]), 2, [0, 0, 0])).toThrow();
    expect(() => withPalette(fontWith([light]), 0.5, [0, 0, 0])).toThrow();
  });
});
