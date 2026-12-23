// Where the Mushaf underlines المتشابهات: the words الحفظ الميسر highlights in each ayah that has
// similar ayat, one band per run of words on a line; an ayah whose words the build could not place
// gets its number marked instead. Pure.

import type { Marks } from '@/storage/content/contentStore';

import type { Rect, Target } from './targets';

export interface SimilarBand {
  readonly ordinal: number;
  readonly rect: Rect;
}

const inMarks = (marks: Marks, position: number) =>
  marks.findIndex(([from, to]) => position >= from && position <= to);

export function similarBands(
  targets: readonly Target[],
  marks: ReadonlyMap<number, Marks | null>,
): SimilarBand[] {
  const bands: SimilarBand[] = [];
  const words = targets
    .filter((target) => target.kind === 'word' && marks.has(target.ordinal))
    .sort((a, b) =>
      a.kind === 'word' && b.kind === 'word' ? a.ordinal - b.ordinal || a.position - b.position : 0,
    );
  let run: { ordinal: number; mark: number; rect: Rect } | null = null;
  for (const target of words) {
    if (target.kind !== 'word') continue;
    const marked = marks.get(target.ordinal);
    const mark = marked ? inMarks(marked, target.position) : -1;
    const { rect } = target;
    if (
      mark >= 0 &&
      run &&
      run.ordinal === target.ordinal &&
      run.mark === mark &&
      run.rect.y === rect.y
    ) {
      const open: { ordinal: number; mark: number; rect: Rect } = run;
      const left = Math.min(open.rect.x, rect.x);
      const right = Math.max(open.rect.x + open.rect.width, rect.x + rect.width);
      run = {
        ordinal: open.ordinal,
        mark,
        rect: { x: left, y: rect.y, width: right - left, height: rect.height },
      };
      continue;
    }
    if (run) bands.push({ ordinal: run.ordinal, rect: run.rect });
    run = mark >= 0 ? { ordinal: target.ordinal, mark, rect } : null;
  }
  if (run) bands.push({ ordinal: run.ordinal, rect: run.rect });
  for (const target of targets) {
    if (target.kind === 'end' && marks.has(target.ordinal) && marks.get(target.ordinal) === null) {
      bands.push({ ordinal: target.ordinal, rect: target.rect });
    }
  }
  return bands;
}
