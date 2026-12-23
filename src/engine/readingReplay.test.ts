// Reading reviews in the event log and the replay: logged and replayed, never reaching memory (v5).

import { describe, expect, it } from 'vitest';

import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import { calibrate } from './calibration';
import { EventError, isFutureEvent, READING_INPUT_VERSION, validateEvent } from './events';
import { at, coverage, edit, reading, recital, remove, review, T0 } from './fixtures';
import { strengthAt } from './model';
import { DEFAULT_MODEL, DEFAULT_SCHEDULE, MODEL_VERSION } from './params';
import { replay } from './replay';
import { buildSchedule } from './scheduler';
import { summarize } from './summary';
import { DAY_MS, HOUR_MS } from './time';

const MULK = { start: '67:1', end: '67:30' } as const;
const MULK_SPAN = { from: 5241, to: 5270 } as const;

describe('a reading in the log', () => {
  it('is a review logged by reading: passages with read counts, no mistakes, no prediction', () => {
    const event = reading({ day: 0, range: MULK, reads: 2 });
    expect(event.inputVersion).toBe(READING_INPUT_VERSION);
    expect(validateEvent(JSON.parse(JSON.stringify(event)))).toEqual(event);
    expect(isFutureEvent(event)).toBe(false);
  });

  it('refuses what a reading cannot carry', () => {
    const event = reading({ day: 0, range: MULK });
    for (const bad of [
      { ...event, mistakes: [{ surah: 67, count: 1 }] },
      { ...event, mode: 'assessment' },
      { ...event, prediction: { modelVersion: MODEL_VERSION, bySurah: [] } },
      { ...event, passages: [MULK] },
      { ...event, passages: [{ ...MULK, recitations: 0 }] },
      { ...event, referenceBundleId: 'other' },
    ]) {
      expect(() => validateEvent(bad)).toThrow(EventError);
    }
  });

  it('is edited by edits marked as reading ones, which carry no mistakes', () => {
    const target = reading({ id: 'read-1', day: 0, range: MULK });
    const fix = {
      ...edit(target.id, 1, { recitedAt: at(0.5), durationMinutes: 20 }),
      inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
    };
    expect(validateEvent(fix)).toEqual(fix);
    const passages = {
      ...edit(target.id, 1, { passages: [{ ...MULK, recitations: 3 }] } as never),
      inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
    };
    expect(validateEvent(passages)).toEqual(passages);
    expect(() =>
      validateEvent({
        ...edit(target.id, 1, {
          passages: [{ ...MULK, recitations: 3 }],
          mistakes: [{ surah: 67, count: 0 }],
        } as never),
        inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
      }),
    ).toThrow(EventError);
    expect(() =>
      validateEvent({
        ...edit(target.id, 1, { mode: 'practice' }),
        inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
      }),
    ).toThrow(EventError);
  });
});

describe('replaying readings', () => {
  const recited = review({ id: 'recited', day: 0, range: MULK });

  it('never adds coverage and never creates a state', () => {
    const result = replay([reading({ day: 1, range: MULK })], DEFAULT_MODEL);
    expect(result.memorized[MULK_SPAN.from]).toBe(0);
    expect(result.states[MULK_SPAN.from]).toBeUndefined();
    expect(result.reviews[0]!.mode).toBe('reading');
    expect(result.lastRecitedAt[MULK_SPAN.from]).toBe(0);
  });

  it('leaves declared memorization not yet assessed', () => {
    const result = replay(
      [coverage('added', 0, MULK), reading({ day: 1, range: MULK })],
      DEFAULT_MODEL,
    );
    expect(result.memorized[MULK_SPAN.from]).toBe(1);
    expect(result.states[MULK_SPAN.from]).toBeUndefined();
  });

  it('leaves what was assessed exactly as it was, and records no quality or strength', () => {
    const read = reading({ day: 4, range: MULK });
    const result = replay([recited, read], DEFAULT_MODEL);
    const part = result.reviews[1]!.parts[0]!;
    expect(part.quality).toBeNull();
    expect(part.mistakes).toBe(0);
    expect(part.before).toBeNull();
    expect(part.after).toBeNull();
    const without = replay([recited], DEFAULT_MODEL);
    expect(result.states).toEqual(without.states);
    const now = T0 + 6 * DAY_MS;
    expect(strengthAt(result.states[MULK_SPAN.from]!, now)).toBe(
      strengthAt(without.states[MULK_SPAN.from]!, now),
    );
    expect(result.lastRecitedAt[MULK_SPAN.from]).toBe(Date.parse(at(0)));
  });

  it('counts the words read, for each time through', () => {
    const result = replay([recited, reading({ day: 4, range: MULK, reads: 3 })], DEFAULT_MODEL);
    const part = result.reviews[1]!.parts[0]!;
    expect(part.attemptedWords).toBe(3 * part.words);
  });

  it('comes back out cleanly: deleting a reading restores the earlier picture', () => {
    const read = reading({ id: 'read', day: 4, range: MULK });
    const before = replay([recited], DEFAULT_MODEL);
    const after = replay([recited, read, remove(read.id, 5)], DEFAULT_MODEL);
    expect(after.states).toEqual(before.states);
    expect(after.reviews).toEqual(before.reviews);
  });

  it('gives the same picture whatever order the events arrive in', () => {
    const events = [
      recited,
      reading({ day: 3, range: MULK }),
      review({ day: 6, range: MULK, mistakes: 1 }),
      reading({ day: 7, range: MULK, reads: 2 }),
    ];
    const forward = replay(events, DEFAULT_MODEL);
    const backward = replay([...events].reverse(), DEFAULT_MODEL);
    expect(backward.states).toEqual(forward.states);
  });

  it('applies reading edits only to readings, and other edits only to the rest', () => {
    const read = reading({ id: 'read', day: 2, range: MULK });
    const longer = {
      ...edit(read.id, 3, { durationMinutes: 15 }),
      inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
    };
    expect(replay([recited, read, longer], DEFAULT_MODEL).reviews[1]!.durationMinutes).toBe(15);
    const wrong = edit(read.id, 3, { durationMinutes: 15 });
    expect(() => replay([recited, read, wrong], DEFAULT_MODEL)).toThrow();
    const misplaced = {
      ...edit(recited.id, 3, { recitedAt: at(0) }),
      inputVersion: READING_INPUT_VERSION as typeof READING_INPUT_VERSION,
    };
    expect(() => replay([recited, read, misplaced], DEFAULT_MODEL)).toThrow();
  });

  it('counts a recitation made straight after reading like any other', () => {
    const recitals = [recital({ day: 0, range: MULK }), recital({ day: 8 + 1 / 24, range: MULK })];
    const result = replay([...recitals, reading({ day: 8, range: MULK })], DEFAULT_MODEL);
    const without = replay(recitals, DEFAULT_MODEL);
    expect(result.states).toEqual(without.states);
    expect(calibrate(result.reviews)).toEqual(calibrate(without.reviews));
  });

  it('never moves when a passage is due, nor what is suggested', () => {
    const now = T0 + 20 * DAY_MS + 2 * HOUR_MS;
    const read = replay([recited, reading({ day: 20, range: MULK })], DEFAULT_MODEL);
    const without = replay([recited], DEFAULT_MODEL);
    expect(summarize(read, MULK_SPAN, now, DEFAULT_SCHEDULE).nextDueAt).toBe(
      summarize(without, MULK_SPAN, now, DEFAULT_SCHEDULE).nextDueAt,
    );
    expect(buildSchedule(read, now, { pages: 10 }, DEFAULT_SCHEDULE)).toEqual(
      buildSchedule(without, now, { pages: 10 }, DEFAULT_SCHEDULE),
    );
  });
});

describe('a history without readings', () => {
  it('replays to states with nothing reading-shaped in them', () => {
    const result = replay(
      [review({ day: 0, range: MULK }), review({ day: 5, range: MULK, mistakes: 2 })],
      DEFAULT_MODEL,
    );
    const state = result.states[MULK_SPAN.from]!;
    expect(state).not.toHaveProperty('recalledAt');
    expect(state).not.toHaveProperty('lastReadAt');
    expect(REFERENCE_BUNDLE_ID).toBeTruthy();
  });
});
