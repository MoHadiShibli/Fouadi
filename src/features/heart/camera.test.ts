import { describe, expect, it } from 'vitest';

import {
  clampCamera,
  focusOn,
  MAX_ZOOM,
  overview,
  overviewScale,
  toHeart,
  pinchFrom,
  pinching,
  settleAt,
  zoomAbout,
} from './camera';

const vb = { x: 100, y: 400, width: 800, height: 1000 };
const view = { width: 400, height: 600 };

describe('the heart camera', () => {
  it('fits the whole heart and centres it', () => {
    const camera = overview(view, vb);
    expect(camera.scale).toBeCloseTo(0.5);
    expect(camera.x).toBeCloseTo(0);
    expect(camera.y).toBeCloseTo(50);
  });

  it('maps a screen point back to the heart point under it', () => {
    const camera = overview(view, vb);
    const centre = toHeart(camera, vb, 200, 300);
    expect(centre.x).toBeCloseTo(500);
    expect(centre.y).toBeCloseTo(900);
  });

  it('keeps the point under the fingers still while zooming', () => {
    const camera = overview(view, vb);
    const before = toHeart(camera, vb, 120, 210);
    const after = toHeart(zoomAbout(camera, 2.5, 120, 210), vb, 120, 210);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('carries the pinched point with the fingers as they move', () => {
    const camera = overview(view, vb);
    const touched = toHeart(camera, vb, 100, 200);
    const moved = pinchFrom(camera, 2, 100, 200, 160, 260);
    const under = toHeart(moved, vb, 160, 260);
    expect(under.x).toBeCloseTo(touched.x);
    expect(under.y).toBeCloseTo(touched.y);
  });

  it('keeps the pinched point still when pinching past full zoom', () => {
    const home = overview(view, vb);
    const full = clampCamera({ ...home, scale: home.scale * MAX_ZOOM }, view, vb);
    const touched = toHeart(full, vb, 150, 250);
    const pinched = pinching(full, 2, 150, 250, 150, 250, view, vb);
    expect(pinched.scale).toBeGreaterThan(full.scale);
    expect(pinched.scale).toBeLessThan(full.scale * 2);
    const under = toHeart(pinched, vb, 150, 250);
    expect(under.x).toBeCloseTo(touched.x);
    expect(under.y).toBeCloseTo(touched.y);
  });

  it('resists more the further a pinch goes past full zoom', () => {
    const home = overview(view, vb);
    const full = clampCamera({ ...home, scale: home.scale * MAX_ZOOM }, view, vb);
    const a = pinching(full, 2, 150, 250, 150, 250, view, vb).scale / full.scale;
    const b = pinching(full, 4, 150, 250, 150, 250, view, vb).scale / full.scale;
    expect(a).toBeLessThan(1.25);
    // Each extra unit of pinch shows less than the one before.
    expect((b - a) / 2).toBeLessThan(a - 1);
  });

  it('springs back to full zoom about the fingers, not toward a corner', () => {
    const home = overview(view, vb);
    const full = clampCamera({ ...home, scale: home.scale * MAX_ZOOM }, view, vb);
    const over = pinching(full, 2, 150, 250, 150, 250, view, vb);
    const settled = settleAt(over, 150, 250, view, vb);
    expect(settled.scale).toBeCloseTo(full.scale);
    const before = toHeart(over, vb, 150, 250);
    const after = toHeart(settled, vb, 150, 250);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('never zooms out past the overview or in past the limit', () => {
    const base = overviewScale(view, vb);
    expect(clampCamera({ scale: base / 3, x: 0, y: 0 }, view, vb).scale).toBeCloseTo(base);
    expect(clampCamera({ scale: base * 50, x: 0, y: 0 }, view, vb).scale).toBeCloseTo(
      base * MAX_ZOOM,
    );
  });

  it('never lets an empty margin be dragged into view once zoomed', () => {
    const camera = clampCamera({ scale: 1, x: 300, y: 300 }, view, vb);
    expect(camera.x).toBe(0);
    expect(camera.y).toBe(0);
    const far = clampCamera({ scale: 1, x: -5000, y: -5000 }, view, vb);
    expect(far.x).toBe(view.width - vb.width);
    expect(far.y).toBe(view.height - vb.height);
  });

  // Once a zone is chosen, all its surahs are on screen.
  const inView = (
    camera: ReturnType<typeof focusOn>,
    box: { x0: number; y0: number; x1: number; y1: number },
  ) => {
    const corner = (x: number, y: number) => ({
      x: camera.x + (x - vb.x) * camera.scale,
      y: camera.y + (y - vb.y) * camera.scale,
    });
    for (const point of [corner(box.x0, box.y0), corner(box.x1, box.y1)]) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(view.width);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(view.height);
    }
  };

  it('shows a zone as wide as the heart whole', () => {
    const wide = { x0: 120, y0: 900, x1: 880, y1: 1100 };
    const camera = focusOn(wide, view, vb);
    expect(camera.scale).toBeGreaterThanOrEqual(overviewScale(view, vb) - 1e-9);
    inView(camera, wide);
  });

  it('brings a small zone closer, whole and centred', () => {
    const small = { x0: 400, y0: 900, x1: 600, y1: 1000 };
    const camera = focusOn(small, view, vb);
    expect(camera.scale).toBeGreaterThan(overviewScale(view, vb) * 1.5);
    inView(camera, small);
    const centre = toHeart(camera, vb, view.width / 2, view.height / 2);
    expect(centre.x).toBeCloseTo(500);
    expect(centre.y).toBeCloseTo(950);
  });
});
