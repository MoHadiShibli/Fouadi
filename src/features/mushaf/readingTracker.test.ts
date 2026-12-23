import { describe, expect, it } from 'vitest';

import {
  COUNTS_AFTER_MS,
  EMPTY,
  IDLE_MS,
  checked,
  dismissed,
  finishedBy,
  hidden,
  readSpans,
  restored,
  sanitizeSittings,
  sanitizeTracker,
  shown,
  stillOffered,
  type Tracker,
  withSitting,
} from './readingTracker';

const S = 1_000;
const MIN = 60 * S;
const T0 = Date.UTC(2026, 10, 16, 8);

const p2 = { from: 8, to: 12 };
const p3 = { from: 13, to: 17 };
const p4 = { from: 18, to: 24 };
const p9 = { from: 60, to: 70 };

/** Shows each page in turn for its given time, from T0; returns the tracker and the clock. */
function read(steps: readonly [{ from: number; to: number }, number][], start = T0) {
  let tracker: Tracker = EMPTY;
  let now = start;
  for (const [page, ms] of steps) {
    tracker = shown(tracker, page, now);
    now += ms;
  }
  return { tracker, now };
}

describe('reading tracker', () => {
  it('counts a page only after twenty seconds on it', () => {
    const { tracker, now } = read([
      [p2, COUNTS_AFTER_MS - 1],
      [p3, COUNTS_AFTER_MS],
    ]);
    expect(readSpans(tracker.current!, now)).toEqual([p3]);
  });

  it('merges consecutive pages and keeps a jump apart', () => {
    const { tracker, now } = read([
      [p2, 30 * S],
      [p3, 30 * S],
      [p4, 30 * S],
      [p9, 30 * S],
    ]);
    expect(readSpans(tracker.current!, now)).toEqual([{ from: 8, to: 24 }, p9]);
  });

  it('adds up the visits to one page', () => {
    const { tracker, now } = read([
      [p2, 12 * S],
      [p3, 5 * S],
      [p2, 9 * S],
      [p3, 1 * S],
    ]);
    expect(readSpans(tracker.current!, now)).toEqual([p2]);
  });

  it('does not count time while the Mushaf is hidden', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + 10 * S);
    tracker = shown(tracker, p2, T0 + 5 * MIN);
    expect(readSpans(tracker.current!, T0 + 5 * MIN + 5 * S)).toEqual([]);
    expect(readSpans(tracker.current!, T0 + 5 * MIN + 10 * S)).toEqual([p2]);
  });

  it('never ends a sitting while a page stays open, however long', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = checked(tracker, T0 + 3 * IDLE_MS);
    expect(tracker.pending).toBeNull();
    expect(tracker.current).not.toBeNull();
  });

  it('ends the sitting ten minutes after the Mushaf was left, and offers what was read', () => {
    let { tracker, now } = read([
      [p2, 2 * MIN],
      [p3, 3 * MIN],
    ]);
    tracker = hidden(tracker, now);
    expect(checked(tracker, now + IDLE_MS - 1).pending).toBeNull();
    tracker = checked(tracker, now + IDLE_MS);
    expect(tracker.current).toBeNull();
    expect(tracker.pending).toEqual({
      startedAt: T0,
      endedAt: now,
      spans: [{ from: 8, to: 17 }],
      minutes: 5,
    });
  });

  it('continues the sitting when the reader comes back within ten minutes', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    tracker = shown(tracker, p3, T0 + MIN + IDLE_MS - 1);
    tracker = hidden(tracker, T0 + 2 * MIN + IDLE_MS);
    tracker = checked(tracker, T0 + 2 * MIN + 2 * IDLE_MS);
    expect(tracker.pending?.spans).toEqual([{ from: 8, to: 17 }]);
    expect(tracker.pending?.startedAt).toBe(T0);
    expect(tracker.pending?.minutes).toBe(2);
  });

  it('starts a new sitting on a return after ten minutes, keeping the first one offered', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    const back = T0 + MIN + IDLE_MS;
    tracker = shown(tracker, p9, back);
    expect(tracker.pending?.spans).toEqual([p2]);
    expect(tracker.current?.startedAt).toBe(back);
    expect(readSpans(tracker.current!, back + MIN)).toEqual([p9]);
  });

  it('offers nothing when no page was open long enough', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + 10 * S);
    tracker = checked(tracker, T0 + 10 * S + IDLE_MS);
    expect(tracker).toEqual(EMPTY);
  });

  it('lets a later sitting replace one the reader left unanswered', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    tracker = shown(tracker, p9, T0 + MIN + IDLE_MS);
    tracker = hidden(tracker, T0 + 2 * MIN + IDLE_MS);
    tracker = checked(tracker, T0 + 2 * MIN + 2 * IDLE_MS);
    expect(tracker.pending?.spans).toEqual([p9]);
  });

  it('forgets a dismissed offer', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    tracker = dismissed(checked(tracker, T0 + MIN + IDLE_MS));
    expect(tracker).toEqual(EMPTY);
  });

  it('counts at least a minute for a short sitting', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + 25 * S);
    tracker = checked(tracker, T0 + 25 * S + IDLE_MS);
    expect(tracker.pending?.minutes).toBe(1);
  });

  it('counts at most ten minutes for one visit to a page left open', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + 2 * 60 * MIN);
    tracker = checked(tracker, T0 + 2 * 60 * MIN + IDLE_MS);
    expect(tracker.pending?.minutes).toBe(10);
  });

  it('keeps the pending offer while the reader keeps reading', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    tracker = shown(tracker, p9, T0 + MIN + IDLE_MS);
    tracker = shown(tracker, p2, T0 + 2 * MIN + IDLE_MS);
    expect(tracker.pending?.spans).toEqual([p2]);
  });

  it('withdraws the offer once a reading covering it is logged', () => {
    const pending = { startedAt: T0, endedAt: T0 + MIN, spans: [p2], minutes: 1 };
    const logged = (recordedAt: number, passages = [{ from: 10, to: 30 }]) => ({
      mode: 'reading' as const,
      recordedAt,
      passages,
    });
    expect(stillOffered(pending, [])).toBe(true);
    expect(stillOffered(pending, [logged(T0 - 1)])).toBe(true);
    expect(stillOffered(pending, [logged(T0 + 2 * MIN, [p9])])).toBe(true);
    expect(stillOffered(pending, [{ ...logged(T0 + 2 * MIN), mode: 'session' as const }])).toBe(
      true,
    );
    expect(stillOffered(pending, [logged(T0 + 2 * MIN)])).toBe(false);
  });

  it('treats a page left open when the app was closed as left when it was opened', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = shown(tracker, p3, T0 + MIN);
    const back = restored(tracker);
    expect(back.current?.open).toBeNull();
    expect(back.current?.hiddenAt).toBe(T0 + MIN);
    expect(checked(back, T0 + MIN + IDLE_MS).pending).toEqual({
      startedAt: T0,
      endedAt: T0 + MIN,
      spans: [p2],
      minutes: 1,
    });
    expect(restored(EMPTY)).toBe(EMPTY);
  });

  it('reads back only a well-formed tracker', () => {
    const { tracker } = read([[p2, MIN]]);
    expect(sanitizeTracker(JSON.parse(JSON.stringify(tracker)))).toEqual(tracker);
    expect(sanitizeTracker(null)).toEqual(EMPTY);
    expect(sanitizeTracker({ current: { startedAt: 'x' }, pending: 4 })).toEqual(EMPTY);
    expect(
      sanitizeTracker({
        current: null,
        pending: { startedAt: T0, endedAt: T0, spans: [{ from: 9, to: 2 }], minutes: 1 },
      }),
    ).toEqual(EMPTY);
  });
});

describe('the device-only record of sittings read', () => {
  it('names the sitting a step finished, and nothing otherwise', () => {
    let tracker = shown(EMPTY, p2, T0);
    tracker = hidden(tracker, T0 + MIN);
    expect(finishedBy(tracker, checked(tracker, T0 + MIN))).toBeNull();
    const done = checked(tracker, T0 + MIN + IDLE_MS);
    expect(finishedBy(tracker, done)).toEqual(done.pending);
    // Logging or turning down the offer finishes nothing new.
    expect(finishedBy(done, dismissed(done))).toBeNull();
    // A later sitting replacing an unanswered offer is a new one.
    const again = hidden(shown(done, p9, T0 + 20 * MIN), T0 + 21 * MIN);
    const replaced = checked(again, T0 + 21 * MIN + IDLE_MS);
    expect(finishedBy(again, replaced)?.spans).toEqual([p9]);
  });

  it('keeps each sitting once, in time order', () => {
    const a = { startedAt: T0, endedAt: T0 + MIN, spans: [p2], minutes: 1 };
    const b = { startedAt: T0 + 60 * MIN, endedAt: T0 + 61 * MIN, spans: [p9], minutes: 1 };
    expect(withSitting(withSitting([], b), a)).toEqual([a, b]);
    expect(withSitting([a, b], a)).toEqual([a, b]);
  });

  it('reads back only well-formed sittings', () => {
    const a = { startedAt: T0, endedAt: T0 + MIN, spans: [p2], minutes: 1 };
    expect(sanitizeSittings(JSON.parse(JSON.stringify([a])))).toEqual([a]);
    expect(sanitizeSittings([a, { startedAt: 'x' }, 3])).toEqual([a]);
    expect(sanitizeSittings(null)).toEqual([]);
  });
});
