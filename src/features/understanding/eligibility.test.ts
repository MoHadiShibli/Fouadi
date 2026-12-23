import { describe, expect, it } from 'vitest';

import { renewalSoon, understandingState } from './eligibility';

const pearl = { surah: 112, passedAt: 0, validUntil: 1 };

describe('the understanding test row of a surah', () => {
  it('opens once the whole surah is held', () => {
    expect(understandingState({ held: false, strength: 95, pearl: null })).toBe('locked');
    expect(understandingState({ held: true, strength: null, pearl: null })).toBe('open');
  });

  it('waits for an index of 90 before an earned pearl shows', () => {
    expect(understandingState({ held: true, strength: 89.6, pearl })).toBe('waiting');
    expect(understandingState({ held: true, strength: null, pearl })).toBe('waiting');
    expect(understandingState({ held: true, strength: 90, pearl })).toBe('shown');
  });

  it('keeps an earned pearl waiting while the surah is held only in part', () => {
    expect(understandingState({ held: false, strength: 95, pearl })).toBe('waiting');
  });
});

describe('renewing a pearl before Ramadan', () => {
  const DAY = 86_400_000;
  const until = 100 * DAY;
  const held = { surah: 112, passedAt: 0, validUntil: until };

  it('is invited in the month before the pearl lapses', () => {
    expect(renewalSoon(held, until - 31 * DAY)).toBe(false);
    expect(renewalSoon(held, until - 30 * DAY)).toBe(true);
    expect(renewalSoon(held, until - 1)).toBe(true);
  });

  it('is not invited without a pearl', () => {
    expect(renewalSoon(null, until - DAY)).toBe(false);
  });
});
