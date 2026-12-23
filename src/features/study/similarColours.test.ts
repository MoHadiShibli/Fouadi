import { describe, expect, it } from 'vitest';

import { similarColour } from './similarColours';

describe('similarColour', () => {
  it('sets plain runs in ink and grey ones in the muted ink', () => {
    expect(similarColour('black', 'light', '#111', '#666')).toBe('#111');
    expect(similarColour('dimgray', 'dark', '#eee', '#999')).toBe('#999');
  });

  it('gives each named colour a shade for paper and one for walnut', () => {
    const light = similarColour('red', 'light', '#111', '#666');
    const dark = similarColour('red', 'dark', '#eee', '#999');
    expect(light).not.toBe(dark);
    expect(light).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('falls back to ink for a colour the source adds later', () => {
    expect(similarColour('chartreuse', 'light', '#111', '#666')).toBe('#111');
  });
});
