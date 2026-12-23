// The heart's camera, as plain numbers: where the drawing sits on screen and how
// large. A screen point is (heart point − viewBox origin) × scale + (x, y). The
// whole heart fits the view at its overview scale; the view can zoom to a few times
// that. These functions run on the UI thread inside gestures ('worklet') and in
// tests. Pure.

import type { Box, ViewBox } from './geometry';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Camera {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

/** How far past the overview the view may zoom. */
export const MAX_ZOOM = 5;
/** Space kept around a focused zone, in heart units. */
const FOCUS_PAD = 18;
/**
 * Room kept clear round a focused zone, in screen points: at the top and bottom for the zoomed
 * map's fading edges and the button that brings the whole heart back, at the sides a margin.
 */
const FOCUS_EDGE = 56;
const FOCUS_SIDE = 12;

/** The scale at which the whole heart fits the view. */
export function overviewScale(view: Size, vb: ViewBox): number {
  'worklet';
  return Math.min(view.width / vb.width, view.height / vb.height);
}

/** The whole heart, centred. */
export function overview(view: Size, vb: ViewBox): Camera {
  'worklet';
  const scale = overviewScale(view, vb);
  return {
    scale,
    x: (view.width - vb.width * scale) / 2,
    y: (view.height - vb.height * scale) / 2,
  };
}

// Worklet functions become constants when compiled, so each is defined before any that calls it.

/** The camera moved back within its edges at its own scale (see clampCamera). */
function clampOffset(camera: Camera, view: Size, vb: ViewBox): Camera {
  'worklet';
  const clampAxis = (offset: number, content: number, room: number) => {
    if (content <= room) return (room - content) / 2;
    return Math.min(0, Math.max(room - content, offset));
  };
  return {
    scale: camera.scale,
    x: clampAxis(camera.x, vb.width * camera.scale, view.width),
    y: clampAxis(camera.y, vb.height * camera.scale, view.height),
  };
}

/**
 * Keeps the camera sensible: scale between the overview and MAX_ZOOM times it; along each
 * axis the drawing either covers the view (no empty margin can be dragged in) or, when
 * smaller than the view, sits centred.
 */
export function clampCamera(camera: Camera, view: Size, vb: ViewBox): Camera {
  'worklet';
  const min = overviewScale(view, vb);
  const scale = Math.min(min * MAX_ZOOM, Math.max(min, camera.scale));
  return clampOffset({ ...camera, scale }, view, vb);
}

/** Zooms by `factor` about a screen point, which stays under the finger. */
export function zoomAbout(camera: Camera, factor: number, fx: number, fy: number): Camera {
  'worklet';
  return {
    scale: camera.scale * factor,
    x: fx - (fx - camera.x) * factor,
    y: fy - (fy - camera.y) * factor,
  };
}

/**
 * The camera that shows `box` (heart units) whole, as large as fits the view within its edges,
 * centred on it, and never smaller than the whole heart (magnified at least 2.1 times, a zone's
 * surahs were not all in view: a phone is too narrow for that).
 */
export function focusOn(box: Box, view: Size, vb: ViewBox): Camera {
  'worklet';
  const base = overviewScale(view, vb);
  const width = box.x1 - box.x0 + 2 * FOCUS_PAD;
  const height = box.y1 - box.y0 + 2 * FOCUS_PAD;
  const fit = Math.min(
    (view.width - 2 * FOCUS_SIDE) / width,
    (view.height - 2 * FOCUS_EDGE) / height,
  );
  const scale = Math.min(base * MAX_ZOOM, Math.max(base, fit));
  const cx = (box.x0 + box.x1) / 2 - vb.x;
  const cy = (box.y0 + box.y1) / 2 - vb.y;
  return clampCamera(
    { scale, x: view.width / 2 - cx * scale, y: view.height / 2 - cy * scale },
    view,
    vb,
  );
}

/**
 * A pinch: zoomed by `factor` about where the fingers began, and carried with the fingers
 * as they move, so the point first touched stays under them throughout.
 */
export function pinchFrom(
  start: Camera,
  factor: number,
  startX: number,
  startY: number,
  nowX: number,
  nowY: number,
): Camera {
  'worklet';
  return {
    scale: start.scale * factor,
    x: nowX - (startX - start.x) * factor,
    y: nowY - (startY - start.y) * factor,
  };
}

/** How much of a drag past the edges still shows, until the spring back on release. */
const GIVE = 0.35;
/**
 * Past the zoom limits a pinch shows only this power of the extra scale, so it resists, more the
 * further it goes, rather than running on.
 */
const SCALE_GIVE = 0.25;

/**
 * The camera during a pinch: pinchFrom, kept within the limits with a little give. Past the zoom
 * limits the scale gives only a little, and the position follows the scale actually shown, so at
 * full zoom the point under the fingers stays put instead of the map drifting.
 */
export function pinching(
  start: Camera,
  factor: number,
  startX: number,
  startY: number,
  nowX: number,
  nowY: number,
  view: Size,
  vb: ViewBox,
): Camera {
  'worklet';
  const min = overviewScale(view, vb);
  const wanted = start.scale * factor;
  const bounded = Math.min(min * MAX_ZOOM, Math.max(min, wanted));
  const shown = bounded * Math.pow(wanted / bounded, SCALE_GIVE);
  const next = pinchFrom(start, shown / start.scale, startX, startY, nowX, nowY);
  const limited = clampOffset(next, view, vb);
  return {
    scale: shown,
    x: limited.x + (next.x - limited.x) * GIVE,
    y: limited.y + (next.y - limited.y) * GIVE,
  };
}

/**
 * Where a pinch springs back to on release: the scale back within its limits, zoomed about where
 * the fingers last were so what lay under them stays there, then moved within the edges. Clamping
 * the scale alone shrank the map toward its corner, and it slid away as it settled.
 */
export function settleAt(camera: Camera, fx: number, fy: number, view: Size, vb: ViewBox): Camera {
  'worklet';
  const min = overviewScale(view, vb);
  const scale = Math.min(min * MAX_ZOOM, Math.max(min, camera.scale));
  return clampCamera(zoomAbout(camera, scale / camera.scale, fx, fy), view, vb);
}

/** The heart point under a screen point. */
export function toHeart(
  camera: Camera,
  vb: ViewBox,
  sx: number,
  sy: number,
): { x: number; y: number } {
  'worklet';
  return { x: (sx - camera.x) / camera.scale + vb.x, y: (sy - camera.y) / camera.scale + vb.y };
}
