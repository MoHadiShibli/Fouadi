// Works out where each surah's name can sit inside its region of the heart, once, from the
// geometry, so the app can set every one of the 114 names inside its own shape.
//
// For each region it rasterises the outline and, for a range of text shapes
// (aspect = width ÷ height), finds the tallest box of that shape that fits inside
// with a margin, centred as near the region's visual centre (its pole of
// inaccessibility) as possible. Long thin regions also get the same table for a
// box turned along their long axis. The app measures each name with the real
// font and picks the largest size any of these boxes allows.
//
// Usage: node scripts/build-heart-labels.mjs  (writes assets/heart/labels.json)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const geometry = JSON.parse(readFileSync(join(root, 'assets/heart/geometry.json'), 'utf8'));

/** Heart units per raster cell. */
const CELL = 1.25;
/** Clear space kept between a name's box and its region's edge, in heart units. */
const MARGIN = 2.5;
/** Text shapes tried, width ÷ height. */
const ASPECTS = [0.8, 1, 1.25, 1.5, 1.75, 2, 2.4, 2.8, 3.3, 3.9, 4.6, 5.5, 6.5, 8, 10];
/** A region this much longer than wide may set its name along its length. */
const ELONGATED = 2.2;
const CURVE_STEPS = 14;

// ---- SVG path → polygons ---------------------------------------------------

function tokenize(d) {
  const tokens = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi);
  return tokens ?? [];
}

/** Flattens a path of M/L/H/V/C/Z (absolute and relative) into closed polylines. */
export function polygonsOf(d) {
  const tokens = tokenize(d);
  const polygons = [];
  let current = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let command = '';
  let i = 0;
  const num = () => Number(tokens[i++]);
  const isCommand = (token) => /^[a-z]$/i.test(token);
  while (i < tokens.length) {
    if (isCommand(tokens[i])) command = tokens[i++];
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case 'M': {
        if (current.length > 2) polygons.push(current);
        const nx = num() + (relative ? x : 0);
        const ny = num() + (relative ? y : 0);
        x = nx;
        y = ny;
        startX = x;
        startY = y;
        current = [[x, y]];
        // Further pairs after M are line-tos.
        command = relative ? 'l' : 'L';
        break;
      }
      case 'L': {
        x = num() + (relative ? x : 0);
        y = num() + (relative ? y : 0);
        current.push([x, y]);
        break;
      }
      case 'H': {
        x = num() + (relative ? x : 0);
        current.push([x, y]);
        break;
      }
      case 'V': {
        y = num() + (relative ? y : 0);
        current.push([x, y]);
        break;
      }
      case 'C': {
        const ox = relative ? x : 0;
        const oy = relative ? y : 0;
        const x1 = num() + ox;
        const y1 = num() + oy;
        const x2 = num() + ox;
        const y2 = num() + oy;
        const x3 = num() + ox;
        const y3 = num() + oy;
        for (let s = 1; s <= CURVE_STEPS; s += 1) {
          const t = s / CURVE_STEPS;
          const u = 1 - t;
          current.push([
            u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
          ]);
        }
        x = x3;
        y = y3;
        break;
      }
      case 'Z': {
        if (current.length > 2) polygons.push(current);
        current = [];
        x = startX;
        y = startY;
        break;
      }
      default:
        throw new Error(`Unsupported path command ${command}`);
    }
  }
  if (current.length > 2) polygons.push(current);
  return polygons;
}

// ---- raster ------------------------------------------------------------------

/** Even-odd fill of the polygons on a grid covering their bounds. */
function rasterise(polygons) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const polygon of polygons) {
    for (const [px, py] of polygon) {
      x0 = Math.min(x0, px);
      y0 = Math.min(y0, py);
      x1 = Math.max(x1, px);
      y1 = Math.max(y1, py);
    }
  }
  const cols = Math.ceil((x1 - x0) / CELL) + 1;
  const rows = Math.ceil((y1 - y0) / CELL) + 1;
  const inside = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r += 1) {
    const cy = y0 + (r + 0.5) * CELL;
    const crossings = [];
    for (const polygon of polygons) {
      for (let k = 0; k < polygon.length; k += 1) {
        const [ax, ay] = polygon[k];
        const [bx, by] = polygon[(k + 1) % polygon.length];
        if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) {
          crossings.push(ax + ((cy - ay) / (by - ay)) * (bx - ax));
        }
      }
    }
    crossings.sort((a, b) => a - b);
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const from = Math.max(0, Math.ceil((crossings[k] - x0) / CELL - 0.5));
      const to = Math.min(cols - 1, Math.floor((crossings[k + 1] - x0) / CELL - 0.5));
      for (let c = from; c <= to; c += 1) inside[r * cols + c] = 1;
    }
  }
  return { inside, cols, rows, x0, y0 };
}

/** Distance (in cells, chessboard) from each inside cell to the nearest outside cell. */
function distances({ inside, cols, rows }) {
  const far = cols + rows;
  const dist = new Float64Array(cols * rows);
  for (let k = 0; k < dist.length; k += 1) dist[k] = inside[k] ? far : 0;
  const at = (r, c) => (r < 0 || c < 0 || r >= rows || c >= cols ? 0 : dist[r * cols + c]);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = r * cols + c;
      if (!dist[k]) continue;
      dist[k] = Math.min(
        dist[k],
        at(r - 1, c) + 1,
        at(r, c - 1) + 1,
        at(r - 1, c - 1) + 1,
        at(r - 1, c + 1) + 1,
      );
    }
  }
  for (let r = rows - 1; r >= 0; r -= 1) {
    for (let c = cols - 1; c >= 0; c -= 1) {
      const k = r * cols + c;
      if (!dist[k]) continue;
      dist[k] = Math.min(
        dist[k],
        at(r + 1, c) + 1,
        at(r, c + 1) + 1,
        at(r + 1, c + 1) + 1,
        at(r + 1, c - 1) + 1,
      );
    }
  }
  return dist;
}

function prefixSums({ inside, cols, rows }) {
  const sums = new Int32Array((cols + 1) * (rows + 1));
  for (let r = 0; r < rows; r += 1) {
    let row = 0;
    for (let c = 0; c < cols; c += 1) {
      row += inside[r * cols + c];
      sums[(r + 1) * (cols + 1) + (c + 1)] = sums[r * (cols + 1) + (c + 1)] + row;
    }
  }
  return sums;
}

/**
 * The box of `w × h` cells that fits entirely inside, centred nearest `pole`; null if none.
 */
function placeBox(raster, sums, w, h, pole) {
  const { cols, rows } = raster;
  const stride = cols + 1;
  let best = null;
  let bestDistance = Infinity;
  for (let r = 0; r + h <= rows; r += 1) {
    for (let c = 0; c + w <= cols; c += 1) {
      const total =
        sums[(r + h) * stride + (c + w)] -
        sums[r * stride + (c + w)] -
        sums[(r + h) * stride + c] +
        sums[r * stride + c];
      if (total !== w * h) continue;
      const cx = c + w / 2;
      const cy = r + h / 2;
      const distance = (cx - pole.c) ** 2 + (cy - pole.r) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { cx, cy };
      }
    }
  }
  return best;
}

/** For each aspect, the tallest fitting box (heart units) and its centre (raster cells). */
function fitTable(raster) {
  const sums = prefixSums(raster);
  const dist = distances(raster);
  let pole = { r: 0, c: 0, d: 0 };
  for (let r = 0; r < raster.rows; r += 1) {
    for (let c = 0; c < raster.cols; c += 1) {
      const d = dist[r * raster.cols + c];
      if (d > pole.d) pole = { r: r + 0.5, c: c + 0.5, d };
    }
  }
  const margin = Math.ceil(MARGIN / CELL);
  const fits = [];
  for (const aspect of ASPECTS) {
    let low = 0;
    let high = Math.min(raster.rows, raster.cols / aspect);
    let found = null;
    for (let step = 0; step < 16 && high - low > 0.25; step += 1) {
      const mid = (low + high) / 2;
      const h = Math.ceil(mid) + 2 * margin;
      const w = Math.ceil(mid * aspect) + 2 * margin;
      const place =
        h <= raster.rows && w <= raster.cols ? placeBox(raster, sums, w, h, pole) : null;
      if (place) {
        low = mid;
        found = place;
      } else {
        high = mid;
      }
    }
    if (found) fits.push({ aspect, height: low * CELL, cx: found.cx, cy: found.cy });
  }
  return { fits, pole };
}

// ---- per region ----------------------------------------------------------------

const round = (value) => Math.round(value * 100) / 100;

function rotate(points, angle, ox, oy) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return points.map(([x, y]) => [
    ox + (x - ox) * cos - (y - oy) * sin,
    oy + (x - ox) * sin + (y - oy) * cos,
  ]);
}

/** Principal axis of the filled cells: its angle (radians, in (−π/2, π/2]) and how elongated. */
function principalAxis(raster) {
  let n = 0;
  let mx = 0;
  let my = 0;
  for (let r = 0; r < raster.rows; r += 1) {
    for (let c = 0; c < raster.cols; c += 1) {
      if (!raster.inside[r * raster.cols + c]) continue;
      n += 1;
      mx += c;
      my += r;
    }
  }
  mx /= n;
  my /= n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let r = 0; r < raster.rows; r += 1) {
    for (let c = 0; c < raster.cols; c += 1) {
      if (!raster.inside[r * raster.cols + c]) continue;
      sxx += (c - mx) ** 2;
      syy += (r - my) ** 2;
      sxy += (c - mx) * (r - my);
    }
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const common = Math.sqrt(((sxx - syy) / 2) ** 2 + sxy ** 2);
  const l1 = (sxx + syy) / 2 + common;
  const l2 = Math.max(1e-6, (sxx + syy) / 2 - common);
  return {
    angle,
    elongation: Math.sqrt(l1 / l2),
    centre: [raster.x0 + (mx + 0.5) * CELL, raster.y0 + (my + 0.5) * CELL],
  };
}

function toUnits(raster, fit) {
  return {
    a: fit.aspect,
    h: round(fit.height),
    x: round(raster.x0 + fit.cx * CELL),
    y: round(raster.y0 + fit.cy * CELL),
  };
}

function layoutRegion(region) {
  const polygons = region.paths.flatMap((path) => polygonsOf(path.d));
  const raster = rasterise(polygons);
  const flat = fitTable(raster);
  const entry = {
    surahId: region.surahId,
    pole: {
      x: round(raster.x0 + flat.pole.c * CELL),
      y: round(raster.y0 + flat.pole.r * CELL),
      r: round(flat.pole.d * CELL),
    },
    flat: flat.fits.map((fit) => toUnits(raster, fit)),
  };
  const axis = principalAxis(raster);
  // Horizontal-ish regions read best with level text; only clearly slanted, long shapes turn.
  if (axis.elongation >= ELONGATED && Math.abs(axis.angle) > 0.2) {
    const [ox, oy] = axis.centre;
    const level = polygons.map((polygon) => rotate(polygon, -axis.angle, ox, oy));
    const turnedRaster = rasterise(level);
    const turned = fitTable(turnedRaster);
    entry.turned = {
      angle: round(axis.angle),
      fits: turned.fits.map((fit) => {
        const unit = toUnits(turnedRaster, fit);
        const [[x, y]] = rotate([[unit.x, unit.y]], axis.angle, ox, oy);
        return { ...unit, x: round(x), y: round(y) };
      }),
    };
  }
  return entry;
}

const started = Date.now();
const regions = geometry.regions.map(layoutRegion);
const output = {
  schemaVersion: 1,
  source: geometry.id,
  margin: MARGIN,
  note: 'Generated by scripts/build-heart-labels.mjs from geometry.json. Do not edit by hand.',
  regions,
};
writeFileSync(join(root, 'assets/heart/labels.json'), `${JSON.stringify(output)}\n`);
const turned = regions.filter((region) => region.turned).length;
console.log(
  `assets/heart/labels.json: ${regions.length} regions, ${turned} may turn, ${Date.now() - started} ms`,
);
