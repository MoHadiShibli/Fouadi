import { describe, expect, it } from 'vitest';

import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { localTimestamp } from '@/engine/time';
import { surahSpan } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';

import { createCoverageEvents } from './coverageEvents';

const at = localTimestamp(new Date(2026, 9, 19, 12));

describe('declaring memorization', () => {
  it('makes nothing for no change', () => {
    expect(createCoverageEvents({ id: 'x', recordedAt: at, added: [], removed: [] })).toEqual([]);
  });

  it('declares and withdraws in separate events replay applies', () => {
    const declare = createCoverageEvents({
      id: 'first',
      recordedAt: at,
      added: [surahSpan(1), surahSpan(67)],
      removed: [],
    });
    expect(declare).toHaveLength(1);
    expect(declare[0]).toMatchObject({ type: 'coverage.added', id: 'first-added' });
    const held = replay(declare, DEFAULT_MODEL).memorized;
    expect(held[surahSpan(1).from]).toBe(1);
    expect(held[surahSpan(2).from]).toBe(0);

    const change = createCoverageEvents({
      id: 'second',
      recordedAt: localTimestamp(new Date(2026, 9, 19, 13)),
      added: [surahSpan(2)],
      removed: [surahSpan(1)],
    });
    expect(change.map((event) => event.type)).toEqual(['coverage.added', 'coverage.removed']);
    const after = replay([...declare, ...change], DEFAULT_MODEL).memorized;
    expect(after[surahSpan(1).from]).toBe(0);
    expect(after[surahSpan(2).from]).toBe(1);
    expect(after[surahSpan(67).from]).toBe(1);
  });

  it('splits more ranges than one event may hold, with distinct ids', () => {
    const spans = Array.from({ length: 2500 }, (_, index) => ({
      from: (index * 2) % AYAH_COUNT,
      to: (index * 2) % AYAH_COUNT,
    }));
    const events = createCoverageEvents({ id: 'big', recordedAt: at, added: spans, removed: [] });
    expect(events.map((event) => event.id)).toEqual(['big-added', 'big-added-2']);
    expect(events[0]).toMatchObject({ ranges: expect.any(Array) });
  });
});
