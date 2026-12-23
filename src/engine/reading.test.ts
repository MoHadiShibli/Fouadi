// Mushaf reading sittings are events: they travel in backups and later sync, an older build keeps
// them untouched, and they never reach memory or the schedule.

import { describe, expect, it } from 'vitest';

import { EventError, isFutureEvent, validateEvent } from './events';
import { at, review } from './fixtures';
import { readingEvent, readingsOf, unrecorded, type Reading } from './reading';
import { replay } from './replay';
import { DEFAULT_MODEL } from './params';

const sitting = (startedAt: number, spans = [{ from: 7, to: 12 }]): Reading => ({
  startedAt,
  endedAt: startedAt + 15 * 60_000,
  spans,
  minutes: 15,
});

describe('reading events', () => {
  it('validates a sitting read in the Mushaf, and refuses a malformed one', () => {
    const event = readingEvent(sitting(1_700_000_000_000), at(0));
    expect(validateEvent(event)).toEqual(event);
    expect(isFutureEvent(event)).toBe(false);
    for (const bad of [
      { spans: [] },
      { spans: [{ from: 12, to: 7 }] },
      { spans: [{ from: 0, to: 6236 }] },
      { minutes: -1 },
      { endedAt: 1_600_000_000_000 },
      { startedAt: '1700000000000' },
    ]) {
      expect(() => validateEvent({ ...event, ...bad })).toThrow(EventError);
    }
  });

  it('is named by when the sitting started, so recording it twice keeps it once', () => {
    expect(readingEvent(sitting(1_700_000_000_000), at(0)).id).toBe('reading:1700000000000');
    expect(readingEvent(sitting(1_700_000_000_000), at(3)).id).toBe(
      readingEvent(sitting(1_700_000_000_000), at(0)).id,
    );
  });

  it('gives back the sittings it was made from, in time order', () => {
    const sittings = [sitting(3_000_000), sitting(1_000_000, [{ from: 0, to: 6 }])];
    const events = sittings.map((one) => readingEvent(one, at(0)));
    expect(readingsOf(events)).toEqual([sittings[1], sittings[0]]);
  });

  it('records the sittings the log lacks, so copying them in twice changes nothing', () => {
    const kept = [sitting(1_000_000), sitting(2_000_000)];
    const first = unrecorded(kept, [], at(0));
    expect(first.map((event) => event.startedAt)).toEqual([1_000_000, 2_000_000]);
    expect(unrecorded(kept, first, at(1))).toEqual([]);
    expect(unrecorded([...kept, sitting(3_000_000)], first, at(1)).map((e) => e.id)).toEqual([
      'reading:3000000',
    ]);
  });

  it('leaves out a sitting that cannot be recorded, so the others still go in', () => {
    // A clock set back during the sitting: it ends before it starts.
    const backwards = { ...sitting(5_000_000), endedAt: 4_000_000 };
    expect(unrecorded([sitting(1_000_000), backwards], [], at(0)).map((e) => e.id)).toEqual([
      'reading:1000000',
    ]);
  });

  it('never changes memory or the schedule', () => {
    const history = [review({ day: 0, range: { start: '1:1', end: '1:7' } })];
    const withReading = [...history, readingEvent(sitting(1_000_000), at(1))];
    expect(replay(withReading, DEFAULT_MODEL)).toEqual(replay(history, DEFAULT_MODEL));
  });
});
