import { describe, expect, it } from 'vitest';

import { HEART_REGIONS } from './geometry';
import { fillStarts, svgPathArea } from './regionArea';

describe('svgPathArea', () => {
  it('measures a square, absolute or relative, either way round', () => {
    expect(svgPathArea('M0,0 L10,0 L10,10 L0,10 Z')).toBeCloseTo(100);
    expect(svgPathArea('M 0,0 l 10,0 v 10 l -10,0 z')).toBeCloseTo(100);
    expect(svgPathArea('M0,0 L0,10 L10,10 L10,0 Z')).toBeCloseTo(100);
    expect(svgPathArea('M0 0H10V10H0Z')).toBeCloseTo(100);
  });

  it('follows curves closely enough', () => {
    // A circle of radius 10 from four cubic quarters.
    const k = 10 * 0.5522847;
    const circle =
      `M10,0 C10,${k} ${k},10 0,10 C${-k},10 -10,${k} -10,0 ` +
      `C-10,${-k} ${-k},-10 0,-10 C${k},-10 10,${-k} 10,0 Z`;
    const near = (area: number) => Math.abs(area - Math.PI * 100) / (Math.PI * 100);
    expect(near(svgPathArea(circle))).toBeLessThan(0.01);
    // The same with relative curves and an exponent in a number.
    const relative = `m10,0 c0,${k} ${k - 10},10 -10,10 c-${k},0 -10,${k - 10} -10,-10 c0,-${k} ${10 - k},-10 10,-10 c${k},0 1e1,${10 - k} 10,10 z`;
    expect(near(svgPathArea(relative))).toBeLessThan(0.01);
  });

  it('adds separate outlines', () => {
    expect(svgPathArea('M0,0 L10,0 L10,10 L0,10 Z M20,0 L25,0 L25,4 L20,4 Z')).toBeCloseTo(120);
  });

  it('refuses a command it cannot read', () => {
    expect(() => svgPathArea('M0,0 Q5,5 10,0 Z')).toThrow(/Unsupported/);
  });

  it('reads every region of the heart', () => {
    for (const region of HEART_REGIONS) expect(svgPathArea(region.d)).toBeGreaterThan(0);
  });
});

describe('fillStarts', () => {
  const laying = 0.075;
  const starts = fillStarts(HEART_REGIONS, laying);

  it('lays an-Nas first and al-Fatihah last, each surah after the one below it', () => {
    expect(starts.get(114)).toBe(0);
    for (let surah = 113; surah >= 1; surah--) {
      expect(starts.get(surah)!).toBeGreaterThan(starts.get(surah + 1)!);
    }
  });

  it('keeps every pearl inside the fill, the last settling as it ends', () => {
    const last = starts.get(1)!;
    expect(last + laying).toBeLessThanOrEqual(1);
    expect(last + laying).toBeGreaterThan(0.98);
  });

  it('paces by area: half the fill covers half the heart', () => {
    // The foot's many small surahs take less of the fill than their count would.
    const juzAmma = starts.get(77)!;
    expect(juzAmma).toBeLessThan(37 / 114);
  });
});
