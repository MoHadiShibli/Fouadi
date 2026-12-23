// Renders the heart wearing one of its flower crowns (src/features/heart/crown.ts) to a PNG, to look
// at it without a phone. The app draws the same placements with Skia's Atlas, and the heart's same
// soft shade over the flowers behind its edge (HeartMap's SHADE_OPACITY and SHADE_BLUR).
//
// Usage: npx tsx scripts/preview-heart-ornament.ts ATLAS [out.png] [share 0–1] [px per heart unit]
//   ATLAS is a flower in assets/heart/flowers, e.g. jasmine, rose.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { Resvg } from '@resvg/resvg-js';

import { HEART_REGIONS } from '../src/features/heart/geometry';
import {
  CROWN_VIEWBOX as VB,
  crown,
  type FlowerPiece,
  type Planted,
} from '../src/features/heart/crown';

const name = process.argv[2] ?? 'jasmine';
const out = process.argv[3] ?? `tmp/${name}-preview.png`;
const share = Number(process.argv[4] ?? '0.3');

const pieces = JSON.parse(
  readFileSync(`assets/heart/flowers/${name}.json`, 'utf8'),
) as FlowerPiece[];
const planted = (
  JSON.parse(readFileSync(`assets/heart/flowers/${name}.crown.json`, 'utf8')) as {
    placements: Planted[];
  }
).placements;
// resvg reads no WebP: the atlas goes in as PNG, converted by Pillow.
execFileSync('python', [
  '-c',
  `from PIL import Image; Image.open('assets/heart/flowers/${name}.webp').save('tmp/${name}-atlas.png')`,
]);
const atlas = readFileSync(`tmp/${name}-atlas.png`).toString('base64');

// A learner holding juz 30 and a few more: strengths of every kind.
const visuals = ['weak', 'review', 'stable', 'strong'];
const fills: Record<string, string> = {
  empty: '#2E2017',
  weak: '#C9663F',
  review: '#D18A3A',
  stable: '#8FA85C',
  strong: '#62A98A',
};
const regions = HEART_REGIONS.map((region) => {
  const id = region.surahId;
  const held = id >= 78 || id === 1 || id === 18 || id === 36 || id === 67;
  const fill = fills[held ? visuals[id % 4]! : 'empty'];
  return `<path d="${region.d}" fill="${fill}" stroke="#4A3528" stroke-width="1.2"/>`;
}).join('');

const placed = crown({ pieces, planted }, share);
// Each piece's slight tint, as the app multiplies it in.
const filters = placed
  .map(
    ({ tint: [r = 1, g = 1, b = 1] }, i) =>
      `<filter id="t${i}"><feColorMatrix type="matrix" values="${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/></filter>`,
  )
  .join('');
const sprites = placed
  .map(({ piece, scos, ssin, tx, ty }, i) => {
    const [x, y, w, h] = pieces[piece]!.rect as [number, number, number, number];
    return `<g transform="matrix(${scos} ${ssin} ${-ssin} ${scos} ${tx} ${ty})" filter="url(#t${i})"><svg width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" overflow="hidden"><use href="#atlas"/></svg></g>`;
  })
  .join('');

const scale = Number(process.argv[5] ?? '1.3');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${VB.x} ${VB.y} ${VB.width} ${VB.height}" width="${Math.round(VB.width * scale)}" height="${Math.round(VB.height * scale)}">
<defs><image id="atlas" href="data:image/png;base64,${atlas}"/>${filters}<filter id="shade"><feGaussianBlur stdDeviation="12"/></filter></defs>
<rect x="${VB.x}" y="${VB.y}" width="${VB.width}" height="${VB.height}" fill="#1A110B"/>
${sprites}
<g filter="url(#shade)" opacity="0.45">${HEART_REGIONS.map((region) => `<path d="${region.d}" fill="black"/>`).join('')}</g>
${HEART_REGIONS.map((region) => `<path d="${region.d}" fill="#1A110B" stroke="#1A110B" stroke-width="7"/>`).join('')}
${regions}
</svg>`;
writeFileSync(out, new Resvg(svg).render().asPng());
console.log(`written to ${out}`);
