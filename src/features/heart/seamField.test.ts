import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import geometry from '../../../assets/heart/geometry.json';
import labels from '../../../assets/heart/labels.json';
import field from '../../../assets/heart/seams.json';
import { HEART_REGIONS, HEART_VIEWBOX } from './geometry';

/** The field's channels, decoded as the build script wrote them (RGB, each row filtered "up"). */
function decode(): Uint8Array {
  const file = readFileSync(join(__dirname, '../../../assets/heart/seams.png'));
  expect(file.readUInt32BE(16)).toBe(field.cols);
  expect(file.readUInt32BE(20)).toBe(field.rows);
  const chunks: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    if (file.toString('ascii', at + 4, at + 8) === 'IDAT')
      chunks.push(file.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = field.cols * 3;
  const out = new Uint8Array(stride * field.rows);
  for (let r = 0; r < field.rows; r += 1) {
    expect(raw[r * (stride + 1)]).toBe(2);
    for (let k = 0; k < stride; k += 1) {
      const above = r > 0 ? out[(r - 1) * stride + k]! : 0;
      out[r * stride + k] = (raw[r * (stride + 1) + 1 + k]! + above) & 0xff;
    }
  }
  return out;
}

/** The distance to the nearest seam at a heart point, read between cells as the GPU reads it. */
function distanceAt(pixels: Uint8Array, x: number, y: number): number {
  const u = (x - field.x) / field.texel - 0.5;
  const v = (y - field.y) / field.texel - 0.5;
  const c = Math.floor(u);
  const r = Math.floor(v);
  const fu = u - c;
  const fv = v - r;
  let nearest = Infinity;
  for (let channel = 0; channel < 3; channel += 1) {
    const at = (cc: number, rr: number) => pixels[(rr * field.cols + cc) * 3 + channel]! / 255;
    const value =
      (1 - fv) * ((1 - fu) * at(c, r) + fu * at(c + 1, r)) +
      fv * ((1 - fu) * at(c, r + 1) + fu * at(c + 1, r + 1));
    nearest = Math.min(nearest, Math.abs(value * 2 - 1) * field.reach);
  }
  return nearest;
}

describe('the seams field', () => {
  it('is made from this heart, and covers it with room for its reach', () => {
    expect(field.source).toBe(geometry.id);
    expect(field.x).toBeLessThanOrEqual(HEART_VIEWBOX.x - field.reach);
    expect(field.y).toBeLessThanOrEqual(HEART_VIEWBOX.y - field.reach);
    expect(field.x + field.cols * field.texel).toBeGreaterThanOrEqual(
      HEART_VIEWBOX.x + HEART_VIEWBOX.width + field.reach,
    );
    expect(field.y + field.rows * field.texel).toBeGreaterThanOrEqual(
      HEART_VIEWBOX.y + HEART_VIEWBOX.height + field.reach,
    );
  });

  it('reads nought on every region outline, and far in the middle of each region', () => {
    const pixels = decode();
    for (const region of HEART_REGIONS) {
      // Where the outline starts (the numbers after its first M), often a sharp corner: there the
      // blend between cells rounds the seam's tip by up to about half a heart unit, where along the
      // rest of an outline it reads within a few hundredths.
      const [x, y] = region.d.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)!.map(Number) as [
        number,
        number,
      ];
      expect(distanceAt(pixels, x, y)).toBeLessThan(0.5);
    }
    // Each region's middle (its pole: more than the field's reach from every edge) reads as far.
    for (const { pole } of labels.regions) {
      expect(distanceAt(pixels, pole.x, pole.y)).toBeCloseTo(field.reach, 1);
    }
  });
});
