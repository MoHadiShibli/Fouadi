// Draws the heart tab's icon from the heart itself. The 114 regions are widened a little so the
// seams between them close, merged into one shape, and only its outer edge is
// kept, simplified, and fitted to the icons' 24-unit grid.
//
// Usage: npm run icons:heart (writes src/ui/heartOutline.ts, which is committed)

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js');
const wasmDir = dirname(require.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'));
const CK = await CanvasKitInit({ locateFile: (file) => join(wasmDir, file) });

const geometry = JSON.parse(readFileSync(join(root, 'assets/heart/geometry.json'), 'utf8'));

/** How far each region grows before merging, in heart units: enough to close the seams. */
const SEAM = 6;
/** The icon's box on the 24-unit grid; the rest is the icons' shared margin. */
const BOX = { top: 2.5, bottom: 21.5 };

let shape = null;
for (const region of geometry.regions) {
  for (const { d } of region.paths) {
    const path = CK.Path.MakeFromSVGString(d);
    const stroked = path.makeStroked({ width: SEAM, join: CK.StrokeJoin.Round });
    const grown = CK.Path.MakeFromOp(stroked, path, CK.PathOp.Union);
    const merged = shape === null ? grown : CK.Path.MakeFromOp(shape, grown, CK.PathOp.Union);
    for (const done of [path, stroked, shape === null ? null : grown, shape]) done?.delete();
    shape = merged;
  }
}
const simple = shape;

// Only the outer edge: the contour with the largest bounds. The seams that
// survive the merge are holes inside it. Each contour is walked in small steps.
const STEP = 1;
const contours = [];
const iter = new CK.ContourMeasureIter(simple, true, 1);
for (let contour = iter.next(); contour; contour = iter.next()) {
  const length = contour.length();
  const walked = [];
  for (let at = 0; at < length; at += STEP) {
    const [x, y] = contour.getPosTan(at);
    walked.push([x, y]);
  }
  contours.push(walked);
  contour.delete();
}
iter.delete();
simple.delete();
const boundsOf = (list) => {
  const xs = list.map(([x]) => x);
  const ys = list.map(([, y]) => y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};
const area = (list) => {
  const [l, t, r, b] = boundsOf(list);
  return (r - l) * (b - t);
};
contours.sort((a, b) => area(b) - area(a));
const outer = contours[0];

// Fit: the heart's height fills the box, centred across the grid.
const [l, t, r, b] = boundsOf(outer);
const scale = (BOX.bottom - BOX.top) / (b - t);
const dx = 12 - ((l + r) / 2) * scale;
const dy = BOX.top - t * scale;
const round = (value) => Number(value.toFixed(2));

/**
 * Evens out wobbles the icon cannot show: each point becomes the average of its
 * neighbours within `reach` heart units along the closed edge.
 */
function smooth(list, reach) {
  const n = list.length;
  return list.map((_, i) => {
    let [sx, sy] = [0, 0];
    for (let k = -reach; k <= reach; k += 1) {
      const [x, y] = list[(i + k + n) % n];
      sx += x;
      sy += y;
    }
    return [sx / (2 * reach + 1), sy / (2 * reach + 1)];
  });
}
// Compared at 28, 50, 80, 110 and 140: 110 keeps the vessels and the right-hand notch while the
// edge stays clean at tab size.
const REACH = Number(process.env.HEART_REACH ?? 110);
const points = smooth(outer, REACH).map(([x, y]) => [x * scale + dx, y * scale + dy]);

/** Ramer–Douglas–Peucker: keeps a point only if it bends the line by more than `tolerance`. */
function reduce(list, tolerance) {
  if (list.length < 3) return list;
  const [ax, ay] = list[0];
  const [bx, by] = list[list.length - 1];
  const length = Math.hypot(bx - ax, by - ay) || 1;
  let worst = 0;
  let index = 0;
  for (let i = 1; i < list.length - 1; i += 1) {
    const [px, py] = list[i];
    const distance = Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / length;
    if (distance > worst) [worst, index] = [distance, i];
  }
  if (worst <= tolerance) return [list[0], list[list.length - 1]];
  return [
    ...reduce(list.slice(0, index + 1), tolerance).slice(0, -1),
    ...reduce(list.slice(index), tolerance),
  ];
}
const kept = reduce(points, Number(process.env.HEART_TOLERANCE ?? 0.12));
// Through the kept points with a closed Catmull-Rom curve, so the edge stays round at any size.
const at = (i) => kept[(i + kept.length) % kept.length];
const pair = ([x, y]) => `${round(x)} ${round(y)}`;
let d = `M${pair(kept[0])}`;
for (let i = 0; i < kept.length; i += 1) {
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
  const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
  d += `C${pair(c1)} ${pair(c2)} ${pair(p2)}`;
}
d += 'Z';

const out = `// Generated by scripts/build-heart-icon.mjs from assets/heart/geometry.json: the outer
// edge of the 114-region heart on the icons' 24-unit grid. Do not edit; run npm run icons:heart.

export const HEART_OUTLINE =
  '${d}';
`;
writeFileSync(join(root, 'src/ui/heartOutline.ts'), out);
console.log(`heart outline: ${kept.length} points (from ${points.length}), ${d.length} characters`);
