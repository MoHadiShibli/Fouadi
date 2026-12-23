import { describe, expect, it } from 'vitest';

import { validateEvent } from '@/engine/events';
import { DEFAULT_MODEL } from '@/engine/params';
import { replay } from '@/engine/replay';
import { buildReviewsView } from '@/features/reviews/reviewsView';

import { demoHistory } from './demoHistory';
import { DEFAULT_PREFERENCES } from '@/storage/preferences';

const NOW = new Date(2026, 9, 19, 14, 30).getTime();
const PREFERENCES = {
  portion: { unit: 'page', amount: 2 },
  wird: DEFAULT_PREFERENCES.wird,
  reviewCycleDays: 30,
} as const;

describe('demo history', () => {
  const events = demoHistory(NOW);

  it('is valid history', () => {
    for (const event of events)
      expect(validateEvent(JSON.parse(JSON.stringify(event)))).toEqual(event);
    expect(new Set(events.map((event) => event.id)).size).toBe(events.length);
  });

  it('gives the Reviews home every reason to list a passage', () => {
    const view = buildReviewsView(replay(events, DEFAULT_MODEL), NOW, PREFERENCES, events);
    const reasons = new Set(
      [...view.schedule.due, ...view.schedule.baseline].map((candidate) => candidate.reason),
    );
    expect(reasons).toContain('relearning');
    expect(reasons).toContain('new-followup');
    expect(reasons).toContain('baseline');
    expect(reasons.has('due') || reasons.has('overdue')).toBe(true);
    expect(view.schedule.suggested.length).toBeGreaterThan(0);
    expect('total' in view.wird && view.wird.total.done).toBeGreaterThan(0);
  });

  it('adds nothing the second time on the same day', () => {
    const again = demoHistory(NOW + 60_000, events);
    expect(again).toEqual(events);
  });
});
