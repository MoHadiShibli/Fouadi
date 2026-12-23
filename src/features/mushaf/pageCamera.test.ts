import { describe, expect, it } from 'vitest';

import { clampCamera, MAX_PAGE_ZOOM, onPage, pinchCamera, settleAt } from './pageCamera';

const whole = { zoom: 1, x: 0, y: 0 };

describe('zooming a Mushaf page', () => {
  it('keeps the page covering its frame, between 1x and the most', () => {
    expect(clampCamera({ zoom: 0.5, x: 30, y: 30 }, 400, 600)).toEqual(whole);
    expect(clampCamera({ zoom: 2, x: 10, y: -900 }, 400, 600)).toEqual({ zoom: 2, x: 0, y: -600 });
    expect(clampCamera({ zoom: 9, x: -100, y: -100 }, 400, 600).zoom).toBe(MAX_PAGE_ZOOM);
  });

  it('keeps the point under the fingers under them as they pinch', () => {
    const camera = pinchCamera(whole, 2, 100, 200, 100, 200);
    expect(camera.zoom).toBe(2);
    // The page point (100, 200) is still at (100, 200) on screen.
    expect(onPage(camera, 100, 200)).toEqual({ x: 100, y: 200 });
    // Fingers that move carry it with them.
    const moved = pinchCamera(whole, 2, 100, 200, 140, 260);
    expect(onPage(moved, 140, 260)).toEqual({ x: 100, y: 200 });
  });

  it('gives a little past the limits, to spring back', () => {
    expect(pinchCamera(whole, 0.5, 0, 0, 0, 0).zoom).toBeCloseTo(0.875);
    expect(pinchCamera({ zoom: 5, x: 0, y: 0 }, 2, 0, 0, 0, 0).zoom).toBeCloseTo(6.25);
  });

  it('springs back from past the most about the fingers, so the page does not jump', () => {
    // Pinched past the most (6x shown) with the fingers at (100, 200) on a 400 by 600 frame.
    const over = pinchCamera({ zoom: 5, x: -400, y: -800 }, 1.8, 100, 200, 100, 200);
    expect(over.zoom).toBeCloseTo(6);
    const under = onPage(over, 100, 200);
    const settled = settleAt(over, 100, 200, 400, 600);
    expect(settled.zoom).toBe(MAX_PAGE_ZOOM);
    // What lay under the fingers is still under them once settled.
    expect(onPage(settled, 100, 200).x).toBeCloseTo(under.x);
    expect(onPage(settled, 100, 200).y).toBeCloseTo(under.y);
  });

  it('settles within the edges and whole below 1x', () => {
    expect(settleAt({ zoom: 0.8, x: 20, y: 20 }, 50, 50, 400, 600)).toEqual(whole);
    const edge = settleAt({ zoom: 6, x: 0, y: 0 }, 390, 590, 400, 600);
    expect(edge).toEqual(clampCamera(edge, 400, 600));
  });

  it('carries a tap back to the page', () => {
    expect(onPage({ zoom: 2, x: -100, y: -50 }, 100, 150)).toEqual({ x: 100, y: 100 });
    expect(onPage(whole, 12, 34)).toEqual({ x: 12, y: 34 });
  });
});
