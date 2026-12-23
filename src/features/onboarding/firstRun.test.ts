import { describe, expect, it } from 'vitest';

import { needsOnboarding } from './firstRun';

describe('first run', () => {
  it('begins with the welcome when nothing has been done yet', () => {
    expect(needsOnboarding(false, 0)).toBe(true);
  });

  it('does not repeat it once it has been seen', () => {
    expect(needsOnboarding(true, 0)).toBe(false);
    expect(needsOnboarding(true, 12)).toBe(false);
  });

  it('skips it for someone who already has history', () => {
    expect(needsOnboarding(false, 1)).toBe(false);
  });
});
