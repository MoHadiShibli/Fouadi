import { describe, expect, it } from 'vitest';

import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import {
  EventError,
  INPUT_VERSION,
  SESSION_INPUT_VERSION,
  isFutureEvent,
  validateEvent,
  validateReviewContent,
  validateSessionReviewContent,
  type SessionReviewContent,
} from './events';
import { at, content, edit, review } from './fixtures';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const BAQARAH = { start: '2:1', end: '2:5' } as const;
const SESSION_CONTENT: SessionReviewContent = {
  passages: [
    { ...FATIHAH, recitations: 3 },
    { ...BAQARAH, recitations: 1 },
  ],
  mistakes: [
    { surah: 1, count: 5 },
    { surah: 2, count: 0 },
  ],
};

function session(overrides: Record<string, unknown> = {}) {
  return {
    type: 'review.logged',
    id: 'session-1',
    v: 1,
    recordedAt: at(1),
    recitedAt: at(1),
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: SESSION_INPUT_VERSION,
    prediction: {
      modelVersion: 'test-model',
      bySurah: [
        { surah: 1, strength: null },
        { surah: 2, strength: 75 },
      ],
    },
    ...SESSION_CONTENT,
    ...overrides,
  };
}

describe('review input versions', () => {
  it.each(['assessment', 'practice'] as const)(
    'keeps saved episodes-v1 %s reviews and their first-attempt content',
    (mode) => {
      const legacy = review({ day: 0, range: FATIHAH, mistakes: 2, mode });
      expect(legacy.inputVersion).toBe(INPUT_VERSION);
      expect(validateEvent(JSON.parse(JSON.stringify(legacy)))).toEqual(legacy);
      expect(validateReviewContent(content(FATIHAH, 2))).toEqual(content(FATIHAH, 2));
    },
  );

  it('rejects legacy content mislabeled with session recitation counts', () => {
    const legacy = review({ day: 0, range: FATIHAH });
    expect(() => validateEvent({ ...legacy, passages: [{ ...FATIHAH, recitations: 2 }] })).toThrow(
      /Legacy passages/,
    );
    expect(() => validateReviewContent(SESSION_CONTENT)).toThrow(/Legacy passages/);
  });

  it('still requires a valid legacy mode', () => {
    const legacy = review({ day: 0, range: FATIHAH });
    expect(() => validateEvent({ ...legacy, mode: undefined })).toThrow(/mode/);
    expect(() => validateEvent({ ...legacy, mode: 'session' })).toThrow(/mode/);
  });

  it('retains independent per-passage counts and total per-surah mistakes', () => {
    const logged = session();
    expect(validateEvent(logged)).toBe(logged);
    expect(validateSessionReviewContent(SESSION_CONTENT)).toBe(SESSION_CONTENT);
    expect(validateEvent(JSON.parse(JSON.stringify(logged)))).toEqual(logged);
  });

  it('allows overlapping passages with independent recitations and one surah total', () => {
    const overlapping: SessionReviewContent = {
      passages: [
        { start: '1:1', end: '1:5', recitations: 2 },
        { start: '1:4', end: '1:7', recitations: 5 },
      ],
      mistakes: [{ surah: 1, count: 3 }],
    };
    expect(validateSessionReviewContent(overlapping)).toBe(overlapping);
  });

  it.each([1, 9999])('accepts the recitation-count boundary %i', (recitations) => {
    const logged = session({
      passages: [{ ...FATIHAH, recitations }],
      mistakes: [{ surah: 1, count: 0 }],
    });
    expect(validateEvent(logged)).toBe(logged);
  });

  it.each([0, -1, 1.5, 10000, Number.NaN, Number.POSITIVE_INFINITY, '3', null, undefined])(
    'rejects malformed session recitation count %s',
    (recitations) => {
      expect(() =>
        validateEvent(
          session({
            passages: [{ ...FATIHAH, recitations }],
            mistakes: [{ surah: 1, count: 0 }],
          }),
        ),
      ).toThrow(/recitation count/);
    },
  );

  it('requires a count on every session passage, including the single-recitation default', () => {
    expect(() =>
      validateEvent(session({ passages: [{ ...FATIHAH, recitations: 3 }, BAQARAH] })),
    ).toThrow(/recitation count/);
    expect(() => validateEvent(session({ passages: [FATIHAH, BAQARAH] }))).toThrow(
      /recitation count/,
    );
  });

  it.each(['assessment', 'practice', undefined])('rejects a session mode property %s', (mode) => {
    expect(() => validateEvent(session({ mode }))).toThrow(/cannot have a mode/);
  });

  it('requires session prediction data while preserving unknown strengths', () => {
    expect(() => validateEvent(session({ prediction: null }))).toThrow(/prediction/);
    expect(() => validateEvent(session({ prediction: undefined }))).toThrow(/prediction/);
    expect(() =>
      validateEvent(
        session({
          prediction: { modelVersion: 'test-model', bySurah: [{ surah: 1, strength: 101 }] },
        }),
      ),
    ).toThrow(/prediction/);
    expect(validateEvent(session())).toMatchObject({
      prediction: {
        bySurah: [
          { surah: 1, strength: null },
          { surah: 2, strength: 75 },
        ],
      },
    });
  });

  it('keeps mistakes constrained to exactly the touched surahs in order', () => {
    for (const mistakes of [
      [{ surah: 1, count: 2 }],
      [
        { surah: 1, count: 2 },
        { surah: 1, count: 3 },
      ],
      [
        { surah: 2, count: 2 },
        { surah: 1, count: 3 },
      ],
      [
        { surah: 1, count: -1 },
        { surah: 2, count: 0 },
      ],
    ]) {
      expect(() => validateEvent(session({ mistakes }))).toThrow(EventError);
    }
  });

  it('still checks the reference, event envelope, time and input version', () => {
    for (const overrides of [
      { referenceBundleId: 'other-reference' },
      { v: 2 },
      { recitedAt: at(2) },
      { inputVersion: 'session-episodes-v3' },
    ]) {
      expect(() => validateEvent(session(overrides))).toThrow(EventError);
    }
  });

  it('keeps optional session timing: an hour-precise time and a length in minutes', () => {
    const timed = session({ timePrecision: 'hour', durationMinutes: 20 });
    expect(validateEvent(JSON.parse(JSON.stringify(timed)))).toEqual(timed);
    for (const durationMinutes of [1, 1440]) {
      expect(validateEvent(session({ durationMinutes }))).toMatchObject({ durationMinutes });
    }
  });

  it.each([0, -5, 2.5, 1441, '20', null, undefined])(
    'rejects malformed session length %s',
    (durationMinutes) => {
      expect(() => validateEvent(session({ durationMinutes }))).toThrow(/duration/);
    },
  );

  it.each(['minute', 'day', null, undefined])('rejects time precision %s', (timePrecision) => {
    expect(() => validateEvent(session({ timePrecision }))).toThrow(/time precision/);
  });
});

describe('review content edits', () => {
  it('accepts both complete legacy content and complete session content edits', () => {
    const legacyEdit = edit('legacy-1', 1, { ...content(FATIHAH, 2), mode: 'practice' });
    const sessionEdit = edit('session-1', 1, SESSION_CONTENT);
    expect(validateEvent(legacyEdit)).toBe(legacyEdit);
    expect(validateEvent(sessionEdit)).toBe(sessionEdit);
  });

  it('rejects mixed or malformed passage recitation counts in edits', () => {
    for (const passages of [
      [{ ...FATIHAH, recitations: 3 }, BAQARAH],
      [
        { ...FATIHAH, recitations: 3 },
        { ...BAQARAH, recitations: 0 },
      ],
      [
        { ...FATIHAH, recitations: 3 },
        { ...BAQARAH, recitations: undefined },
      ],
    ]) {
      expect(() =>
        validateEvent({
          ...edit('session-1', 1, SESSION_CONTENT),
          changes: { ...SESSION_CONTENT, passages },
        }),
      ).toThrow(/recitation count/);
    }
  });

  it('rejects a mode when session recitation counts identify the content', () => {
    expect(() =>
      validateEvent({
        ...edit('session-1', 1, SESSION_CONTENT),
        changes: { ...SESSION_CONTENT, mode: 'assessment' },
      }),
    ).toThrow(/cannot have a mode/);
  });

  it('leaves target-aware checks for content-free edits to replay', () => {
    // This event alone cannot say whether its target is legacy or session input.
    const legacyModeEdit = edit('unknown-target', 1, { mode: 'practice' });
    const dateEdit = edit('unknown-target', 1, { recitedAt: at(0) });
    expect(validateEvent(legacyModeEdit)).toBe(legacyModeEdit);
    expect(validateEvent(dateEdit)).toBe(dateEdit);
  });

  it('requires passages and mistakes together and never changes input version', () => {
    for (const changes of [
      { passages: SESSION_CONTENT.passages },
      { mistakes: SESSION_CONTENT.mistakes },
      { inputVersion: SESSION_INPUT_VERSION },
    ]) {
      expect(() => validateEvent({ ...edit('session-1', 1, SESSION_CONTENT), changes })).toThrow(
        EventError,
      );
    }
  });
});

describe('events from a newer build', () => {
  const envelope = { id: 'later-1', v: 1, recordedAt: at(1) };

  it('keeps a kind this build does not know', () => {
    expect(isFutureEvent({ ...envelope, type: 'khatma.set', khatmaId: 'k1' })).toBe(true);
  });

  it('keeps a newer envelope version of a known kind', () => {
    expect(isFutureEvent({ ...session(), v: 2 })).toBe(true);
  });

  it.each(['review.logged', 'review.edited'])('keeps a %s with a newer input version', (type) => {
    expect(isFutureEvent({ ...session(), type, inputVersion: 'recital-v9' })).toBe(true);
  });

  it('leaves the kinds it replays to validation', () => {
    const legacy = review({ day: 0, range: FATIHAH });
    for (const event of [session(), legacy, edit(legacy.id, 1, { mode: 'practice' })]) {
      expect(isFutureEvent(event)).toBe(false);
    }
    // A known kind that is merely malformed is still an error, never quietly kept.
    const broken = session({ inputVersion: 7 });
    expect(isFutureEvent(broken)).toBe(false);
    expect(() => validateEvent(broken)).toThrow(/input version/);
  });

  it('refuses an entry whose envelope is unsound', () => {
    for (const value of [
      null,
      'goal.set',
      { ...envelope, type: 'goal.set', id: 'has spaces' },
      { ...envelope, type: 'goal.set', recordedAt: 'yesterday' },
      { ...envelope, type: 'goal.set', v: 0 },
      { ...envelope, type: 'goal.set', v: '2' },
      { ...envelope, type: 42 },
      { ...envelope, type: '' },
    ]) {
      expect(() => isFutureEvent(value)).toThrow(EventError);
    }
  });
});
