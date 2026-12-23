// A Mushaf page's camera while zooming (pageZoom): how far in, and where. Pure, for the gesture
// worklets and the taps carried back to the page.

/** As far as a page zooms: five times, as the heart. */
export const MAX_PAGE_ZOOM = 5;
/** Past this, the page counts as zoomed: its swipe to the next page is off. */
export const ZOOMED = 1.02;

export interface PageCamera {
  readonly zoom: number;
  readonly x: number;
  readonly y: number;
}

/** Keeps the page covering its frame: no gap at any edge, at any zoom. */
export function clampCamera(camera: PageCamera, width: number, height: number): PageCamera {
  'worklet';
  const zoom = Math.min(MAX_PAGE_ZOOM, Math.max(1, camera.zoom));
  return {
    zoom,
    x: Math.min(0, Math.max(width * (1 - zoom), camera.x)),
    y: Math.min(0, Math.max(height * (1 - zoom), camera.y)),
  };
}

/**
 * The camera a pinch makes: `from` scaled by `factor` so the page point first under the fingers
 * (`startX`, `startY`) stays under them as they move to (`focalX`, `focalY`). A little give past
 * the zoom's limits; the spring brings it back on release.
 */
export function pinchCamera(
  from: PageCamera,
  factor: number,
  startX: number,
  startY: number,
  focalX: number,
  focalY: number,
): PageCamera {
  'worklet';
  const wanted = from.zoom * factor;
  const bounded = Math.min(MAX_PAGE_ZOOM, Math.max(1, wanted));
  const zoom = bounded + (wanted - bounded) * 0.25;
  const pageX = (startX - from.x) / from.zoom;
  const pageY = (startY - from.y) / from.zoom;
  return { zoom, x: focalX - pageX * zoom, y: focalY - pageY * zoom };
}

/**
 * Where a pinch springs back to on release: the zoom back within its limits about where the fingers
 * last were, so what lay under them stays there, then moved within the edges, as the heart's
 * settleAt. Clamping the zoom alone shrank the page toward its corner, so a pinch let go past the
 * most jumped.
 */
export function settleAt(
  camera: PageCamera,
  focalX: number,
  focalY: number,
  width: number,
  height: number,
): PageCamera {
  'worklet';
  const zoom = Math.min(MAX_PAGE_ZOOM, Math.max(1, camera.zoom));
  const k = zoom / camera.zoom;
  return clampCamera(
    { zoom, x: focalX - (focalX - camera.x) * k, y: focalY - (focalY - camera.y) * k },
    width,
    height,
  );
}

/** Where a touch on the page's frame lands on the page itself, through the camera. */
export function onPage(camera: PageCamera, x: number, y: number): { x: number; y: number } {
  return { x: (x - camera.x) / camera.zoom, y: (y - camera.y) / camera.zoom };
}
