import { describe, expect, it } from 'vitest';

import { TAJWEED_RULES, tajweedColor } from '@/quran/mushaf/tajweed';

import { bands, mixColor, stone, wood, type Palette, type Scheme } from './tokens';

/** Every look the app can wear: Wood, the dark one, and Stone, the light one. */
const LOOKS: readonly (readonly [string, Scheme, Palette])[] = [
  ['wood', 'dark', wood],
  ['stone', 'light', stone],
];

/** The light ground before themes. */
const BONE_BEFORE_THEMES = '#F3ECE0';

/** Rules the tajweed sources draw in grey: the letter is written but not pronounced. */
const SILENT = new Set<string>([
  'ham_wasl',
  'laam_shamsiyah',
  'slnt',
  'idgham_mutajanisayn',
  'idgham_mutaqaribayn',
]);

/** WCAG relative luminance of #RRGGBB. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** CIE76 distance in Lab between two #RRGGBB colours. */
function distance(a: string, b: string): number {
  const lab = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const x = (0.4124 * r! + 0.3576 * g! + 0.1805 * b!) / 0.95047;
    const y = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    const z = (0.0193 * r! + 0.1192 * g! + 0.9505 * b!) / 1.08883;
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  };
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
}

describe('themes', () => {
  for (const [name, scheme, colors] of LOOKS) {
    const label = `${name}, ${scheme}`;

    it(`${label}: every role but the hairline is #RRGGBB, so an alpha can be appended`, () => {
      for (const [role, value] of Object.entries(colors)) {
        if (role === 'hairline') expect(value).toMatch(/^rgba\(/);
        else expect(value, role).toMatch(/^#[0-9A-F]{6}$/);
      }
    });

    it(`${label}: text reads on every surface it sits on`, () => {
      for (const ink of [colors.ink, colors.ink2, colors.ink3]) {
        for (const surface of [colors.ground, colors.surface, colors.raised]) {
          expect(contrast(ink, surface), `${ink} on ${surface}`).toBeGreaterThanOrEqual(4.5);
        }
      }
      for (const ink of [colors.ink, colors.ink2]) {
        expect(contrast(ink, colors.control), `${ink} on control`).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`${label}: text on the accent and on a selection reads`, () => {
      expect(contrast(colors.onBrass, colors.brass)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.onSelected, colors.selected)).toBeGreaterThanOrEqual(4.5);
      // The accent is also used as text (links, values): it reads on the ground.
      expect(contrast(colors.brass, colors.ground)).toBeGreaterThanOrEqual(4.5);
    });

    it(`${label}: every tajweed colour reads on the ground (Qur'an text is large)`, () => {
      for (const rule of TAJWEED_RULES) {
        const color = tajweedColor(rule, scheme);
        const onGround = contrast(color, colors.ground);
        if (scheme === 'light') {
          // The light colours are the source's own, drawn for white paper (some reach only
          // 2:1 even there), and any cream paper costs a little. A theme's paper may cost
          // no more than a few percent beyond the bone the app used before themes.
          expect(onGround, `${rule} ${color}`).toBeGreaterThanOrEqual(
            0.95 * contrast(color, BONE_BEFORE_THEMES),
          );
        } else {
          // Letters not pronounced are greyed by the source's convention: faint, but seen.
          const floor = SILENT.has(rule) ? 1.8 : 3;
          expect(onGround, `${rule} ${color}`).toBeGreaterThanOrEqual(floor);
        }
      }
    });

    it(`${label}: the heart's empty tiles stand apart from the ground`, () => {
      expect(contrast(colors.tile, colors.ground)).toBeGreaterThanOrEqual(1.25);
    });

    it(`${label}: "needs review" is not the accent's colour`, () => {
      expect(distance(bands.review, colors.brass)).toBeGreaterThanOrEqual(12);
    });
  }

  it('the band ink reads on every band', () => {
    for (const band of [bands.strong, bands.stable, bands.review, bands.weak]) {
      expect(contrast(bands.ink, band), band).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('mixColor', () => {
  it('goes from one colour to the other, clamped', () => {
    expect(mixColor('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mixColor('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mixColor('#102030', '#305070', 0.5)).toBe('#203850');
    expect(mixColor('#102030', '#305070', 2)).toBe('#305070');
  });
});
