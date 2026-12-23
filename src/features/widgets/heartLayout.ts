// The heart widget's geometry. The heart is fitted to the widget by what is drawn of it (heart and
// crown as grown, heartPicture's contentBox) and painted as sharp as the phone's screen at any
// size; every surah is a tap area that opens its panel on the Heart tab (links.ts): the largest box
// its name may fill, which always lies inside its region (assets/heart/labels.json), so neighbours'
// areas never overlap.

import type { ViewBox } from '@/features/heart/geometry';
import type { RegionFits } from '@/features/heart/labelLayout';

import labelData from '../../../assets/heart/labels.json';

/** Where a window of the heart starts (heart units at its top-left corner) and its dp per unit. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SurahTap extends Box {
  readonly surahId: number;
}

/** Tap areas grow to at least this, in dp, around their middle. */
export const TAP_MIN = 14;

/** The heart's picture is painted at most this many pixels on its longest side (a tablet's page). */
const LONGEST_PX = 2600;

/**
 * Pixels per dp to paint a widget `width` × `height` dp: the screen's own `density`, so the
 * launcher never stretches the picture, unless that passes LONGEST_PX. The library saves the
 * widget's picture to a file for the launcher, so Android's limit on pictures sent with a widget
 * does not bind it.
 */
export function heartPxPerDp(width: number, height: number, density: number): number {
  return Math.min(density, LONGEST_PX / Math.max(width, height));
}

interface Fit {
  readonly a: number;
  readonly h: number;
  readonly x: number;
  readonly y: number;
}

/** Each surah's tap area in heart units: of its name's boxes (any shape), the largest. */
export const SURAH_BOXES: readonly SurahTap[] = (labelData.regions as RegionFits[]).map(
  (region) => {
    const best = (region.flat as readonly Fit[]).reduce((a, b) =>
      b.a * b.h * b.h > a.a * a.h * a.h ? b : a,
    );
    const width = best.a * best.h;
    return {
      surahId: region.surahId,
      x: best.x - width / 2,
      y: best.y - best.h / 2,
      width,
      height: best.h,
    };
  },
);

/** The box `content` (heart units) fitted into a widget `width` × `height` dp, centred. */
export function wholeFrame(content: ViewBox, width: number, height: number): Frame {
  const scale = Math.min(width / content.width, height / content.height);
  return {
    scale,
    x: content.x - (width / scale - content.width) / 2,
    y: content.y - (height / scale - content.height) / 2,
  };
}

/** The surahs' tap areas in a window `width` × `height` dp, cut to it; none for a sliver. */
export function tapsIn(frame: Frame, width: number, height: number): SurahTap[] {
  return SURAH_BOXES.flatMap((box) => {
    // Grown to a finger's size about its middle when small, then cut to the window.
    const w = Math.max(TAP_MIN, box.width * frame.scale);
    const h = Math.max(TAP_MIN, box.height * frame.scale);
    const cx = (box.x + box.width / 2 - frame.x) * frame.scale;
    const cy = (box.y + box.height / 2 - frame.y) * frame.scale;
    const x0 = Math.max(0, cx - w / 2);
    const y0 = Math.max(0, cy - h / 2);
    const x1 = Math.min(width, cx + w / 2);
    const y1 = Math.min(height, cy + h / 2);
    if (x1 - x0 < TAP_MIN / 2 || y1 - y0 < TAP_MIN / 2) return [];
    return [{ surahId: box.surahId, x: x0, y: y0, width: x1 - x0, height: y1 - y0 }];
  });
}
