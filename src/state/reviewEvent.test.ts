import { describe, expect, it } from 'vitest';

import { INPUT_VERSION, READING_INPUT_VERSION } from '@/engine/events';
import { at, content, review } from '@/engine/fixtures';
import { quality } from '@/engine/model';
import { DEFAULT_MODEL, MODEL_VERSION } from '@/engine/params';
import { replay } from '@/engine/replay';
import { spanOf, spanWords } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID } from '@/quran/reference';

import {
  createReviewDeleteEvent,
  createReviewEditEvent,
  createReadingReviewEvent,
  createReviewEvent,
  createSessionReviewEvent,
  type ReviewDraft,
  type SessionReviewDraft,
} from './reviewEvent';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const emptyHistory = () => replay([], DEFAULT_MODEL);
const draft = (changes: Partial<ReviewDraft> = {}): ReviewDraft => ({
  id: 'new-review',
  recordedAt: at(3),
  recitedAt: at(3),
  ...content(FATIHAH),
  mode: 'assessment',
  ...changes,
});

describe('new review events', () => {
  it('records versions and an unknown prediction for a first assessment', () => {
    const event = createReviewEvent(draft(), emptyHistory());
    expect(event).toMatchObject({
      type: 'review.logged',
      id: 'new-review',
      v: 1,
      recordedAt: at(3),
      recitedAt: at(3),
      referenceBundleId: REFERENCE_BUNDLE_ID,
      inputVersion: INPUT_VERSION,
      prediction: {
        modelVersion: MODEL_VERSION,
        bySurah: [{ surah: 1, strength: null }],
      },
    });
  });

  it('captures the decayed pre-save strength at recitation time', () => {
    const history = replay([review({ day: 0, range: FATIHAH })], DEFAULT_MODEL);
    const event = createReviewEvent(draft({ recordedAt: at(5) }), history);
    // Three days is the initial half-life. Recording later cannot change the prediction.
    expect(event.prediction!.bySurah[0]!.strength).toBeCloseTo(47.5);
    expect(history.reviews).toHaveLength(1);
    expect(history.states[0]!.assessments).toBe(1);
    expect(history.states[0]!.score).toBe(95);
  });

  it('weights assessed words across disjoint spans and counts overlaps once', () => {
    const first = { start: '2:1', end: '2:2' } as const;
    const second = { start: '2:10', end: '2:11' } as const;
    const unassessed = { start: '2:20', end: '2:20' } as const;
    const passages = [second, first, { start: '2:2', end: '2:2' }, unassessed] as const;
    const history = replay(
      [review({ day: 0, range: first }), review({ day: 0, range: second, mistakes: 2 })],
      DEFAULT_MODEL,
    );
    const event = createReviewEvent(draft({ ...content(passages, 3) }), history);
    const firstWords = spanWords(spanOf(first));
    const secondWords = spanWords(spanOf(second));
    const secondQuality = quality(2, secondWords, DEFAULT_MODEL);
    const expected =
      (47.5 * firstWords + 47.5 * secondQuality * secondWords) / (firstWords + secondWords);

    expect(event.prediction!.bySurah).toHaveLength(1);
    expect(event.prediction!.bySurah[0]!.strength).toBeCloseTo(expected);
    expect(event.passages).toEqual(passages);
    expect(event.mistakes).toEqual([{ surah: 2, count: 3 }]);
  });

  it('keeps one prediction per touched surah in mushaf order', () => {
    const crossing = { start: '2:286', end: '3:2' } as const;
    const history = replay(
      [review({ day: 0, range: { start: '2:286', end: '2:286' } })],
      DEFAULT_MODEL,
    );
    const event = createReviewEvent(draft({ ...content(crossing, { 2: 1, 3: 4 }) }), history);
    expect(event.prediction!.bySurah).toEqual([
      { surah: 2, strength: 47.5 },
      { surah: 3, strength: null },
    ]);
    expect(event.mistakes).toEqual([
      { surah: 2, count: 1 },
      { surah: 3, count: 4 },
    ]);
  });

  it('records practice without a prediction or new assessment evidence', () => {
    const previous = review({ day: 0, range: FATIHAH });
    const history = replay([previous], DEFAULT_MODEL);
    const event = createReviewEvent(draft({ mode: 'practice' }), history);
    expect(event.prediction).toBeNull();
    const after = replay([previous, event], DEFAULT_MODEL);
    expect(after.states).toEqual(history.states);
    expect(after.reviews).toHaveLength(2);
    expect(after.lastRecitedAt[0]).toBe(Date.parse(at(3)));
  });

  it('detaches saved content from the caller draft', () => {
    const passages = [{ start: '1:1', end: '1:7' }] as ReviewDraft['passages'][number][];
    const mistakes = [{ surah: 1, count: 0 }];
    const event = createReviewEvent(draft({ passages, mistakes }), emptyHistory());
    passages[0] = { start: '1:1', end: '1:2' };
    mistakes[0]!.count = 5;
    expect(event.passages).toEqual([FATIHAH]);
    expect(event.mistakes).toEqual([{ surah: 1, count: 0 }]);
  });

  it('rejects invalid content and event metadata before it can be persisted', () => {
    const invalidDrafts: Partial<ReviewDraft>[] = [
      { passages: [] },
      { passages: [{ start: '1:7', end: '1:1' }] },
      { mistakes: [{ surah: 2, count: 0 }] },
      { mistakes: [{ surah: 1, count: -1 }] },
      { id: '' },
      { recitedAt: at(4) },
      { recordedAt: 'not a timestamp' },
    ];
    for (const changes of invalidDrafts) {
      expect(() => createReviewEvent(draft(changes), emptyHistory())).toThrow();
    }
  });
});

describe('correcting and removing a review', () => {
  const logged = createSessionReviewEvent(
    {
      id: 'target',
      recordedAt: at(3),
      recitedAt: at(3),
      passages: [{ ...FATIHAH, recitations: 1 }],
      mistakes: [{ surah: 1, count: 2 }],
    },
    [],
  );

  it('builds an edit that replay applies', () => {
    const changes = {
      passages: [{ ...FATIHAH, recitations: 3 }],
      mistakes: [{ surah: 1, count: 0 }],
      durationMinutes: 12,
    };
    const edit = createReviewEditEvent({
      id: 'edit-1',
      recordedAt: at(4),
      targetId: 'target',
      changes,
    });
    expect(edit).toMatchObject({ type: 'review.edited', targetId: 'target', changes });
    const [review] = replay([logged, edit], DEFAULT_MODEL).reviews;
    expect(review).toMatchObject({ recitations: [3], durationMinutes: 12, edited: true });
    expect(review!.parts[0]!.mistakes).toBe(0);
  });

  it('keeps the edit apart from the draft it was built from', () => {
    const changes = { durationMinutes: 12 };
    const edit = createReviewEditEvent({
      id: 'edit-2',
      recordedAt: at(4),
      targetId: 'target',
      changes,
    });
    changes.durationMinutes = 99;
    expect(edit.changes).toEqual({ durationMinutes: 12 });
  });

  it('builds a deletion that removes the review from active history', () => {
    const removal = createReviewDeleteEvent({
      id: 'delete-1',
      recordedAt: at(5),
      targetId: 'target',
    });
    expect(removal).toMatchObject({ type: 'review.deleted', targetId: 'target' });
    expect(replay([logged, removal], DEFAULT_MODEL).reviews).toEqual([]);
  });

  it('rejects an edit with nothing to change, or a bad id', () => {
    expect(() =>
      createReviewEditEvent({ id: 'edit-3', recordedAt: at(4), targetId: 'target', changes: {} }),
    ).toThrow();
    expect(() =>
      createReviewDeleteEvent({ id: '', recordedAt: at(5), targetId: 'target' }),
    ).toThrow();
  });
});

describe('new session events', () => {
  /** Recited on day 3 and logged on day 6. */
  const sessionDraft = (changes: Partial<SessionReviewDraft> = {}): SessionReviewDraft => ({
    id: 'new-session',
    recordedAt: at(6),
    recitedAt: at(3),
    passages: [{ ...FATIHAH, recitations: 2 }],
    mistakes: [{ surah: 1, count: 0 }],
    ...changes,
  });

  it('predicts a backdated session only from the sessions recited before it', () => {
    const before = review({ day: 0, range: FATIHAH });
    const after = review({ day: 5, range: FATIHAH });
    const event = createSessionReviewEvent(sessionDraft(), [before, after]);
    expect(event.prediction).toEqual(createSessionReviewEvent(sessionDraft(), [before]).prediction);
    // Three days after a flawless first assessment: one initial half-life.
    expect(event.prediction.bySurah[0]!.strength).toBeCloseTo(47.5);
  });

  it('keeps the timing it was given, and leaves out what it was not', () => {
    const timed = createSessionReviewEvent(
      sessionDraft({ timePrecision: 'hour', durationMinutes: 25 }),
      [],
    );
    const live = createSessionReviewEvent(sessionDraft(), []);
    expect(timed).toMatchObject({ timePrecision: 'hour', durationMinutes: 25 });
    expect(live).not.toHaveProperty('timePrecision');
    expect(live).not.toHaveProperty('durationMinutes');
    expect(replay([timed], DEFAULT_MODEL).reviews[0]).toMatchObject({
      timePrecision: 'hour',
      durationMinutes: 25,
    });
    expect(replay([live], DEFAULT_MODEL).reviews[0]).toMatchObject({
      timePrecision: 'exact',
      durationMinutes: null,
    });
  });
});

describe('logging a reading', () => {
  const MULK = { start: '67:1', end: '67:30' } as const;
  const sitting = {
    id: 'read-1',
    recordedAt: at(3),
    recitedAt: at(3),
    passages: [{ ...MULK, recitations: 2 }],
  };

  it('makes a reading event: what was read and how often, with nothing to predict', () => {
    const event = createReadingReviewEvent({ ...sitting, durationMinutes: 15 });
    expect(event).toMatchObject({
      type: 'review.logged',
      inputVersion: READING_INPUT_VERSION,
      prediction: null,
      durationMinutes: 15,
      passages: [{ ...MULK, recitations: 2 }],
    });
    expect(event).not.toHaveProperty('mistakes');
    expect(replay([event], DEFAULT_MODEL).reviews[0]!.mode).toBe('reading');
  });

  it('refuses a passage read no times', () => {
    expect(() =>
      createReadingReviewEvent({ ...sitting, passages: [{ ...MULK, recitations: 0 }] }),
    ).toThrow();
  });

  it('marks a correction to a reading as a reading edit', () => {
    const edit = createReviewEditEvent({
      id: 'fix-1',
      recordedAt: at(4),
      targetId: sitting.id,
      changes: { durationMinutes: 20 },
      reading: true,
    });
    expect(edit.inputVersion).toBe(READING_INPUT_VERSION);
    const event = createReadingReviewEvent(sitting);
    expect(replay([event, edit], DEFAULT_MODEL).reviews[0]!.durationMinutes).toBe(20);
  });
});
