// How much of the heart each surah's region covers, from its outline's SVG path data, and from that
// the welcome's pace: its pearls are laid at an even rate of the heart's area, so the crown,
// growing on the same clock, keeps step with them. Pure.

/** Points sampled along each curve: plenty to measure an area, for regions this size. */
const SAMPLES = 8;

type Point = readonly [number, number];

function shoelace(points: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[(i + 1) % points.length]!;
    twice += x0 * y1 - x1 * y0;
  }
  return Math.abs(twice) / 2;
}

/**
 * The area inside SVG path data, each outline counted once whichever way it runs. Reads the
 * commands the heart's data uses (M L H V C Z, absolute and relative); any other throws, so new
 * data that needs more is caught by the tests.
 */
export function svgPathArea(d: string): number {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? [];
  let index = 0;
  const number = () => Number(tokens[index++]);
  const outlines: Point[][] = [];
  let outline: Point[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let command = '';
  const close = () => {
    if (outline.length > 2) outlines.push(outline);
    outline = [];
  };
  while (index < tokens.length) {
    const token = tokens[index]!;
    if (/[a-zA-Z]/.test(token)) {
      command = token;
      index += 1;
      if (command === 'Z' || command === 'z') {
        close();
        x = startX;
        y = startY;
        continue;
      }
    }
    const relative = command === command.toLowerCase();
    const dx = relative ? x : 0;
    const dy = relative ? y : 0;
    switch (command.toUpperCase()) {
      case 'M': {
        close();
        x = dx + number();
        y = dy + number();
        startX = x;
        startY = y;
        outline.push([x, y]);
        // Pairs after a move are lines (SVG).
        command = relative ? 'l' : 'L';
        break;
      }
      case 'L':
        x = dx + number();
        y = dy + number();
        outline.push([x, y]);
        break;
      case 'H':
        x = dx + number();
        outline.push([x, y]);
        break;
      case 'V':
        y = dy + number();
        outline.push([x, y]);
        break;
      case 'C': {
        if (outline.length === 0) outline.push([x, y]);
        const x1 = dx + number();
        const y1 = dy + number();
        const x2 = dx + number();
        const y2 = dy + number();
        const x3 = dx + number();
        const y3 = dy + number();
        for (let s = 1; s <= SAMPLES; s++) {
          const t = s / SAMPLES;
          const u = 1 - t;
          outline.push([
            u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
          ]);
        }
        x = x3;
        y = y3;
        break;
      }
      default:
        throw new Error(`Unsupported path command "${command}"`);
    }
  }
  close();
  return outlines.reduce((sum, points) => sum + shoelace(points), 0);
}

/**
 * Where in the welcome's fill (0 to 1) each surah's pearl begins to be laid, from an-Nas at the
 * heart's foot up to al-Fatihah: at the share of the heart's area laid before it. Each pearl takes
 * `laying` of the fill to settle, so the starts run to 1 − `laying` and the last pearl settles as
 * the fill ends.
 */
export function fillStarts(
  regions: readonly { readonly surahId: number; readonly d: string }[],
  laying: number,
): Map<number, number> {
  const upward = [...regions].sort((a, b) => b.surahId - a.surahId);
  const areas = upward.map((region) => svgPathArea(region.d));
  const total = areas.reduce((sum, area) => sum + area, 0);
  const starts = new Map<number, number>();
  let before = 0;
  upward.forEach((region, index) => {
    starts.set(region.surahId, (before / total) * (1 - laying));
    before += areas[index]!;
  });
  return starts;
}
