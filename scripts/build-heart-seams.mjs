// Works out the heart's seams as a distance field, once, from the geometry, so the app can draw
// them at one width on screen at any zoom for the cost of one picture. Stroked as a path, the seams
// were the dearest part of each frame of a zoom (timed on a Galaxy S24: 44 ms a frame with them, 19 ms
// without), and baked into the still heart's image they thickened with the zoom.
//
// Each cell of the field holds, in each of its three channels, the distance from the cell's centre
// to the nearest seam, signed by one bit of a colour given to the region the centre lies in (the
// heart's outside is a region too). Neighbouring regions differ in at least one bit, so across every
// seam at least one channel passes through zero, and the GPU's linear blend between cells finds the
// seam there exactly; elsewhere a channel only reads too far. The nearest of the three is the
// distance to the seam, at any zoom, from cells a heart unit apart.
//
// Usage: node scripts/build-heart-seams.mjs  (writes assets/heart/seams.png and seams.json)

import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const geometry = JSON.parse(readFileSync(join(root, 'assets/heart/geometry.json'), 'utf8'));

/** Heart units per cell. */
const TEXEL = 1;
/** The farthest distance held, in heart units: the widest a seam is drawn, half of it, and more. */
const REACH = 4;
/** How far a curve may stray from the straight pieces it is cut into, in heart units. */
const FLATNESS = 0.01;
/** Colours for the regions: one bit a channel. */
const COLOURS = 8;

// ---- SVG path → polylines ---------------------------------------------------

function tokenize(d) {
  return d.match(/[MmLlHhVvCcZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
}

/** A cubic cut into straight pieces until each strays no more than FLATNESS from the curve. */
function flattenCubic(out, x0, y0, x1, y1, x2, y2, x3, y3, depth = 0) {
  const dx = x3 - x0;
  const dy = y3 - y0;
  const length = Math.hypot(dx, dy) || 1;
  const far = Math.max(
    Math.abs((x1 - x0) * dy - (y1 - y0) * dx) / length,
    Math.abs((x2 - x0) * dy - (y2 - y0) * dx) / length,
  );
  if (far <= FLATNESS || depth > 16) {
    out.push([x3, y3]);
    return;
  }
  const ax = (x0 + x1) / 2;
  const ay = (y0 + y1) / 2;
  const bx = (x1 + x2) / 2;
  const by = (y1 + y2) / 2;
  const cx = (x2 + x3) / 2;
  const cy = (y2 + y3) / 2;
  const abx = (ax + bx) / 2;
  const aby = (ay + by) / 2;
  const bcx = (bx + cx) / 2;
  const bcy = (by + cy) / 2;
  const mx = (abx + bcx) / 2;
  const my = (aby + bcy) / 2;
  flattenCubic(out, x0, y0, ax, ay, abx, aby, mx, my, depth + 1);
  flattenCubic(out, mx, my, bcx, bcy, cx, cy, x3, y3, depth + 1);
}

/** The closed outlines of a path of M/L/H/V/C/Z, absolute and relative, as polylines. */
function outlinesOf(d) {
  const tokens = tokenize(d);
  const outlines = [];
  let current = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let command = '';
  let i = 0;
  const num = () => Number(tokens[i++]);
  const close = () => {
    if (current.length > 2) outlines.push(current);
    current = [];
  };
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case 'M': {
        close();
        x = num() + (relative ? x : 0);
        y = num() + (relative ? y : 0);
        startX = x;
        startY = y;
        current = [[x, y]];
        command = relative ? 'l' : 'L';
        break;
      }
      case 'L':
        x = num() + (relative ? x : 0);
        y = num() + (relative ? y : 0);
        current.push([x, y]);
        break;
      case 'H':
        x = num() + (relative ? x : 0);
        current.push([x, y]);
        break;
      case 'V':
        y = num() + (relative ? y : 0);
        current.push([x, y]);
        break;
      case 'C': {
        const ox = relative ? x : 0;
        const oy = relative ? y : 0;
        const x1 = num() + ox;
        const y1 = num() + oy;
        const x2 = num() + ox;
        const y2 = num() + oy;
        const x3 = num() + ox;
        const y3 = num() + oy;
        flattenCubic(current, x, y, x1, y1, x2, y2, x3, y3);
        x = x3;
        y = y3;
        break;
      }
      case 'Z':
        close();
        x = startX;
        y = startY;
        break;
      default:
        throw new Error(`Unsupported path command ${command}`);
    }
  }
  close();
  return outlines;
}

// ---- the field --------------------------------------------------------------

const vb = geometry.viewBox;
const pad = REACH + TEXEL;
const x0 = vb.x - pad;
const y0 = vb.y - pad;
const cols = Math.ceil((vb.width + 2 * pad) / TEXEL);
const rows = Math.ceil((vb.height + 2 * pad) / TEXEL);
const centreX = (c) => x0 + (c + 0.5) * TEXEL;
const centreY = (r) => y0 + (r + 0.5) * TEXEL;

// Region 0 is the heart's outside; region k is surah k's, as the app draws them, later over earlier.
const regions = geometry.regions.map((region) =>
  outlinesOf(region.paths.map((p) => p.d).join(' ')),
);
const owner = new Uint8Array(cols * rows);
regions.forEach((outlines, index) => {
  // Non-zero winding, as Skia fills a path by default.
  for (let r = 0; r < rows; r += 1) {
    const cy = centreY(r);
    const crossings = [];
    for (const outline of outlines) {
      for (let k = 0; k < outline.length; k += 1) {
        const [ax, ay] = outline[k];
        const [bx, by] = outline[(k + 1) % outline.length];
        if (ay <= cy && by > cy) crossings.push([ax + ((cy - ay) / (by - ay)) * (bx - ax), 1]);
        else if (by <= cy && ay > cy)
          crossings.push([ax + ((cy - ay) / (by - ay)) * (bx - ax), -1]);
      }
    }
    crossings.sort((a, b) => a[0] - b[0]);
    let winding = 0;
    for (let k = 0; k + 1 < crossings.length; k += 1) {
      winding += crossings[k][1];
      if (winding === 0) continue;
      const from = Math.max(0, Math.ceil((crossings[k][0] - x0) / TEXEL - 0.5));
      const to = Math.min(cols - 1, Math.floor((crossings[k + 1][0] - x0) / TEXEL - 0.5));
      for (let c = from; c <= to; c += 1) owner[r * cols + c] = index + 1;
    }
  }
});

// The distance from each centre to the nearest seam, and whose outline that seam is.
const distance = new Float32Array(cols * rows).fill(REACH);
const nearest = new Uint8Array(cols * rows);
let pieces = 0;
regions.forEach((outlines, index) => {
  for (const outline of outlines) {
    for (let k = 0; k < outline.length; k += 1) {
      const [ax, ay] = outline[k];
      const [bx, by] = outline[(k + 1) % outline.length];
      pieces += 1;
      const ex = bx - ax;
      const ey = by - ay;
      const squared = ex * ex + ey * ey;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - REACH - x0) / TEXEL));
      const c1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + REACH - x0) / TEXEL));
      const r0 = Math.max(0, Math.floor((Math.min(ay, by) - REACH - y0) / TEXEL));
      const r1 = Math.min(rows - 1, Math.ceil((Math.max(ay, by) + REACH - y0) / TEXEL));
      for (let r = r0; r <= r1; r += 1) {
        const py = centreY(r);
        for (let c = c0; c <= c1; c += 1) {
          const px = centreX(c);
          const t =
            squared === 0
              ? 0
              : Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / squared));
          const dist = Math.hypot(px - (ax + t * ex), py - (ay + t * ey));
          const at = r * cols + c;
          if (dist < distance[at]) {
            distance[at] = dist;
            nearest[at] = index + 1;
          }
        }
      }
    }
  }
});

// Which regions meet: side by side in the grid, or a cell of one nearest another's outline.
const count = regions.length + 1;
const meets = Array.from({ length: count }, () => new Set());
const meet = (a, b) => {
  if (a === b) return;
  meets[a].add(b);
  meets[b].add(a);
};
for (let r = 0; r < rows; r += 1) {
  for (let c = 0; c < cols; c += 1) {
    const at = r * cols + c;
    if (c + 1 < cols) meet(owner[at], owner[at + 1]);
    if (r + 1 < rows) {
      meet(owner[at], owner[at + cols]);
      if (c + 1 < cols) meet(owner[at], owner[at + cols + 1]);
      if (c > 0) meet(owner[at], owner[at + cols - 1]);
    }
    if (distance[at] < REACH / 2 && nearest[at] !== owner[at]) meet(owner[at], nearest[at]);
  }
}

// A colour for each region, unlike every region it meets (the most constrained coloured first).
const colour = new Int8Array(count).fill(-1);
for (let done = 0; done < count; done += 1) {
  let pick = -1;
  let best = [-1, -1];
  for (let node = 0; node < count; node += 1) {
    if (colour[node] >= 0) continue;
    const saturation = new Set([...meets[node]].map((n) => colour[n]).filter((v) => v >= 0)).size;
    if (saturation > best[0] || (saturation === best[0] && meets[node].size > best[1])) {
      best = [saturation, meets[node].size];
      pick = node;
    }
  }
  const taken = new Set([...meets[pick]].map((n) => colour[n]));
  const free = Array.from({ length: COLOURS }, (_, v) => v).find((v) => !taken.has(v));
  if (free === undefined) throw new Error(`No colour left for region ${pick}`);
  colour[pick] = free;
}
for (let node = 0; node < count; node += 1) {
  for (const other of meets[node]) {
    if (colour[node] === colour[other])
      throw new Error(`Regions ${node} and ${other} share a colour`);
  }
}

// Three channels, one bit each: the distance, signed by the bit, as 0–255 about the middle.
const pixels = Buffer.alloc(cols * rows * 3);
for (let at = 0; at < cols * rows; at += 1) {
  const bits = colour[owner[at]];
  for (let channel = 0; channel < 3; channel += 1) {
    const sign = (bits >> channel) & 1 ? 1 : -1;
    const value = 0.5 + (0.5 * sign * Math.min(distance[at], REACH)) / REACH;
    pixels[at * 3 + channel] = Math.max(0, Math.min(255, Math.round(value * 255)));
  }
}

// ---- PNG ----------------------------------------------------------------------

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = -1;
  for (const byte of bytes) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'ascii');
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, tail]);
}
function png(width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let r = 0; r < height; r += 1) {
    // Each row as the difference from the row above (filter "up"): the field changes slowly.
    raw[r * (stride + 1)] = 2;
    for (let k = 0; k < stride; k += 1) {
      const above = r > 0 ? rgb[(r - 1) * stride + k] : 0;
      raw[r * (stride + 1) + 1 + k] = (rgb[r * stride + k] - above) & 0xff;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const image = png(cols, rows, pixels);
writeFileSync(join(root, 'assets/heart/seams.png'), image);
const field = {
  schemaVersion: 1,
  source: geometry.id,
  note: 'Generated by scripts/build-heart-seams.mjs from geometry.json. Do not edit by hand.',
  texel: TEXEL,
  reach: REACH,
  x: x0,
  y: y0,
  cols,
  rows,
};
writeFileSync(join(root, 'assets/heart/seams.json'), `${JSON.stringify(field, null, 2)}\n`);
const used = new Set(colour).size;
console.log(
  `assets/heart/seams.png: ${cols}×${rows} cells, ${pieces} seam pieces, ${used} colours, ${Math.round(image.length / 1024)} KB`,
);
