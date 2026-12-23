import { describe, expect, it } from 'vitest';

import { spanOf, spanWords } from '@/quran/ranges';
import { parseKey, REFERENCE_BUNDLE_ID, type AyahKey } from '@/quran/reference';

import {
  SESSION_INPUT_VERSION,
  validateEvent,
  type RecitedPassage,
  type SessionReviewLogged,
} from './events';
import { at, content, coverage, edit, remove, review, T0 } from './fixtures';
import { quality } from './model';
import { DEFAULT_MODEL } from './params';
import { replay } from './replay';
import { DAY_MS } from './time';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const words = (start: AyahKey, end: AyahKey) => spanWords(spanOf({ start, end }));

function session(options: {
  id: string;
  day: number;
  recordedDay?: number;
  passages?: readonly RecitedPassage[];
  mistakes?: number | Readonly<Record<number, number>>;
}): SessionReviewLogged {
  const passages = options.passages ?? [{ ...FATIHAH, recitations: 1 }];
  return {
    type: 'review.logged',
    id: options.id,
    v: 1,
    recordedAt: at(options.recordedDay ?? options.day),
    recitedAt: at(options.day),
    ...content(passages, options.mistakes),
    passages,
    referenceBundleId: REFERENCE_BUNDLE_ID,
    inputVersion: SESSION_INPUT_VERSION,
    prediction: { modelVersion: 'session-test', bySurah: [{ surah: 1, strength: null }] },
  };
}

describe('session replay', () => {
  it('counts one flawless entry as one observation regardless of recitations', () => {
    const once = replay([session({ id: 'once', day: 0 })], DEFAULT_MODEL);
    const ten = replay(
      [session({ id: 'ten', day: 0, passages: [{ ...FATIHAH, recitations: 10 }] })],
      DEFAULT_MODEL,
    );
    expect(ten.states).toEqual(once.states);
    expect(ten.memorized).toEqual(once.memorized);
    expect(ten.states[0]!.assessments).toBe(1);
    expect(ten.states[0]!.evidence).toBe(0);
    expect(ten.reviews[0]!.recitations).toEqual([10]);
    expect(ten.reviews[0]!.mode).toBe('session');
  });

  it('normalizes total corrections by all recited words without multiplying evidence', () => {
    const once = replay([session({ id: 'once', day: 0, mistakes: 2 })], DEFAULT_MODEL);
    const ten = replay(
      [
        session({
          id: 'ten',
          day: 0,
          passages: [{ ...FATIHAH, recitations: 10 }],
          mistakes: 20,
        }),
      ],
      DEFAULT_MODEL,
    );
    const fewerCorrections = replay(
      [
        session({
          id: 'fewer',
          day: 0,
          passages: [{ ...FATIHAH, recitations: 10 }],
          mistakes: 2,
        }),
      ],
      DEFAULT_MODEL,
    );
    expect(ten.states).toEqual(once.states);
    expect(ten.reviews[0]!.parts[0]!.attemptedWords).toBe(words('1:1', '1:7') * 10);
    expect(fewerCorrections.states[0]!.score).toBeGreaterThan(once.states[0]!.score);
    expect(fewerCorrections.states[0]!.assessments).toBe(1);
    expect(fewerCorrections.states[0]!.evidence).toBe(0);
  });

  it('sums passage exposures across surahs, gaps and overlaps while covering each ayah once', () => {
    const logged = session({
      id: 'mixed-passages',
      day: 0,
      passages: [
        { start: '1:6', end: '2:2', recitations: 2 },
        { start: '2:10', end: '2:12', recitations: 3 },
        { start: '2:2', end: '2:4', recitations: 4 },
      ],
      mistakes: { 1: 1, 2: 6 },
    });
    const result = replay([logged], DEFAULT_MODEL);
    const [fatihah, baqarah] = result.reviews[0]!.parts;
    const attemptedFatihah = 2 * words('1:6', '1:7');
    const attemptedBaqarah =
      2 * words('2:1', '2:2') + 3 * words('2:10', '2:12') + 4 * words('2:2', '2:4');
    expect(fatihah!.attemptedWords).toBe(attemptedFatihah);
    expect(baqarah!.attemptedWords).toBe(attemptedBaqarah);
    expect(baqarah!.words).toBe(words('2:1', '2:4') + words('2:10', '2:12'));
    expect(fatihah!.quality).toBeCloseTo(quality(1, attemptedFatihah, DEFAULT_MODEL));
    expect(baqarah!.quality).toBeCloseTo(quality(6, attemptedBaqarah, DEFAULT_MODEL));
    expect(result.memorized.reduce((sum, value) => sum + value, 0)).toBe(9);
    expect(result.states[parseKey('2:2')]!.assessments).toBe(1);
    expect(result.states[parseKey('2:3')]!.assessments).toBe(1);
    expect(result.states[parseKey('2:6')]).toBeUndefined();
    expect(result.memorized[parseKey('2:6')]).toBe(0);
    expect(result.states[parseKey('1:6')]!.lastQuality).not.toBe(
      result.states[parseKey('2:2')]!.lastQuality,
    );
  });

  it('uses each ayah own history when a session mixes recent and never-recited material', () => {
    const first = session({
      id: 'partial',
      day: 0,
      passages: [{ start: '1:1', end: '1:3', recitations: 1 }],
      mistakes: 4,
    });
    const together = session({ id: 'together', day: 1 / 24 });
    const result = replay([first, together], DEFAULT_MODEL);
    const recent = result.states[parseKey('1:2')]!;
    const fresh = result.states[parseKey('1:5')]!;
    expect(recent.assessments).toBe(2);
    expect(fresh.assessments).toBe(1);
    expect(fresh.score).toBe(95);
    expect(recent.score).toBeLessThan(fresh.score);
    expect(recent.evidence).toBeGreaterThan(0);
    expect(fresh.evidence).toBe(0);
    expect(fresh.assessedAt).toBe(T0 + DAY_MS / 24);
    expect(recent.assessedAt).toBeLessThan(fresh.assessedAt);
    expect(recent.lastSessionAt).toBe(fresh.lastSessionAt);
  });

  it('retains the declared-memorization baseline without treating repetitions as spaced evidence', () => {
    const declaration = coverage('added', 0, FATIHAH);
    const once = replay([declaration, session({ id: 'once', day: 3 })], DEFAULT_MODEL);
    const ten = replay(
      [declaration, session({ id: 'ten', day: 3, passages: [{ ...FATIHAH, recitations: 10 }] })],
      DEFAULT_MODEL,
    );
    expect(ten.states).toEqual(once.states);
    expect(ten.states[0]!.halfLife).toBeGreaterThan(DEFAULT_MODEL.initialHalfLife);
    expect(ten.states[0]!.lastSessionAt).toBe(T0 + 3 * DAY_MS);
    expect(ten.states[0]!.assessments).toBe(1);
  });

  it('applies session edits with their counts and preserves the original input interpretation', () => {
    const logged = session({ id: 'original', day: 0 });
    const replacement = {
      passages: [{ ...FATIHAH, recitations: 4 }],
      mistakes: [{ surah: 1, count: 8 }],
    };
    const edited = replay([logged, edit(logged.id, 1, replacement)], DEFAULT_MODEL);
    const equivalent = replay([{ ...logged, ...replacement }], DEFAULT_MODEL);
    expect(edited.states).toEqual(equivalent.states);
    expect(edited.reviews[0]).toMatchObject({ mode: 'session', recitations: [4], edited: true });
    expect(logged.inputVersion).toBe(SESSION_INPUT_VERSION);
    expect(logged.passages[0]!.recitations).toBe(1);
  });

  it.each(['legacy', 'session'] as const)(
    'allows a later correction to move a %s recitation beyond its original recording time',
    (kind) => {
      const logged =
        kind === 'legacy'
          ? review({ id: 'original', day: 0, range: FATIHAH })
          : session({ id: 'original', day: 0 });
      const moved = edit(logged.id, 2, { recitedAt: at(1) });
      expect(validateEvent(moved)).toBe(moved);

      const result = replay([logged, moved], DEFAULT_MODEL);
      expect(result.reviews[0]!.recitedAt).toBe(T0 + DAY_MS);
      expect(result.reviews[0]!.recordedAt).toBe(T0);
      expect(result.states[0]!.assessedAt).toBe(T0 + DAY_MS);
    },
  );

  it.each(['legacy', 'session'] as const)(
    'preserves the %s recording time and equal-recitation ordering across subsequent edits',
    (kind) => {
      const logged =
        kind === 'legacy'
          ? review({ id: 'original', day: 0, range: FATIHAH })
          : session({ id: 'original', day: 0 });
      const peer = session({ id: 'peer', day: 1 });
      const moved = edit(logged.id, 2, { recitedAt: at(1) });
      const corrected = edit(
        logged.id,
        3,
        kind === 'legacy'
          ? content(FATIHAH, 2)
          : {
              passages: [{ ...FATIHAH, recitations: 2 }],
              mistakes: [{ surah: 1, count: 2 }],
            },
      );

      const result = replay([peer, corrected, logged, moved], DEFAULT_MODEL);
      expect(result.reviews.map((entry) => entry.id)).toEqual(['original', 'peer']);
      expect(result.reviews[0]).toMatchObject({
        recordedAt: T0,
        recitedAt: T0 + DAY_MS,
        edited: true,
      });
      expect(result.reviews[0]!.parts[0]!.mistakes).toBe(2);
      expect(result.reviews[0]!.recitations).toEqual([kind === 'legacy' ? 1 : 2]);
      expect(result).toEqual(replay([moved, logged, corrected, peer], DEFAULT_MODEL));
    },
  );

  it.each(['legacy', 'session'] as const)(
    'accepts an older content-only edit without invalidating a later %s recitation timestamp',
    (kind) => {
      const logged =
        kind === 'legacy'
          ? review({ id: 'original', day: 2, range: FATIHAH })
          : session({ id: 'original', day: 2 });
      const corrected = edit(
        logged.id,
        1,
        kind === 'legacy'
          ? content(FATIHAH, 2)
          : {
              passages: [{ ...FATIHAH, recitations: 2 }],
              mistakes: [{ surah: 1, count: 2 }],
            },
      );
      expect(validateEvent(corrected)).toBe(corrected);

      const result = replay([corrected, logged], DEFAULT_MODEL);
      expect(result.reviews[0]).toMatchObject({
        recordedAt: T0 + 2 * DAY_MS,
        recitedAt: T0 + 2 * DAY_MS,
        edited: true,
      });
      expect(result.reviews[0]!.parts[0]!.mistakes).toBe(2);
    },
  );

  it('rejects target-incompatible edits that pass isolated event validation', () => {
    const logged = session({ id: 'session', day: 0 });
    const legacy = review({ id: 'legacy', day: 0, range: FATIHAH });
    const missingCounts = edit(logged.id, 1, content(FATIHAH, 2));
    const modeChange = edit(logged.id, 1, { mode: 'practice' });
    const sessionOnLegacy = edit(legacy.id, 1, {
      passages: [{ ...FATIHAH, recitations: 2 }],
      mistakes: [{ surah: 1, count: 2 }],
    });
    for (const event of [missingCounts, modeChange, sessionOnLegacy]) {
      expect(validateEvent(event)).toBe(event);
    }
    expect(() => replay([logged, missingCounts], DEFAULT_MODEL)).toThrow(/recitation count/);
    expect(() => replay([logged, modeChange], DEFAULT_MODEL)).toThrow(/cannot have a mode/);
    expect(() => replay([legacy, sessionOnLegacy], DEFAULT_MODEL)).toThrow(/Legacy passages/);
  });

  it('replays shuffled backdated edits and deletions deterministically', () => {
    const first = session({ id: 'first', day: 0 });
    const backdated = session({ id: 'backdated', day: 3, recordedDay: 8, mistakes: 2 });
    const latest = session({ id: 'latest', day: 8 });
    const moved = edit(backdated.id, 9, { recitedAt: at(2) });
    const deleted = remove(latest.id, 10);
    const events = [first, backdated, latest, moved, deleted];
    const result = replay(events, DEFAULT_MODEL);
    expect(replay([...events].reverse(), DEFAULT_MODEL)).toEqual(result);
    expect(result.reviews.map((entry) => entry.id)).toEqual(['first', 'backdated']);
    expect(result.reviews[1]!.recitedAt).toBe(T0 + 2 * DAY_MS);
    expect(result.states[0]!.assessments).toBe(2);
    expect(result.lastRecitedAt[0]).toBe(T0 + 2 * DAY_MS);
    expect(replay([first, backdated, remove(first.id, 10)], DEFAULT_MODEL)).toEqual(
      replay([backdated], DEFAULT_MODEL),
    );
  });

  it('lets an edit set, change and clear a session’s timing', () => {
    const logged = session({ id: 'timed', day: 0 });
    const read = (...events: Parameters<typeof replay>[0]) =>
      replay([logged, ...events], DEFAULT_MODEL).reviews[0]!;
    expect(read()).toMatchObject({ timePrecision: 'exact', durationMinutes: null });
    const set = edit(logged.id, 1, { durationMinutes: 20, timePrecision: 'hour' });
    expect(read(set)).toMatchObject({ timePrecision: 'hour', durationMinutes: 20 });
    const changed = edit(logged.id, 2, { durationMinutes: 35 });
    expect(read(set, changed)).toMatchObject({ timePrecision: 'hour', durationMinutes: 35 });
    const cleared = edit(logged.id, 3, { durationMinutes: null, timePrecision: null });
    expect(read(set, changed, cleared)).toMatchObject({
      timePrecision: 'exact',
      durationMinutes: null,
    });
    // Back to how it was logged, apart from remembering that it was edited.
    expect({ ...read(set, changed, cleared), edited: false }).toEqual(read());
  });

  it('rejects malformed timing edits and timing on a legacy review', () => {
    for (const changes of [
      { durationMinutes: 0 },
      { durationMinutes: 1441 },
      { durationMinutes: 2.5 },
      { durationMinutes: '20' },
      { timePrecision: 'minute' },
    ]) {
      expect(() => validateEvent(edit('x', 1, changes as never))).toThrow(/duration|precision/);
    }
    const legacy = review({ id: 'legacy', day: 0, range: FATIHAH });
    expect(() =>
      replay([legacy, edit(legacy.id, 1, { durationMinutes: 10 })], DEFAULT_MODEL),
    ).toThrow(/Legacy reviews have no session timing/);
  });

  it('measures each part just before and after the session', () => {
    const [first, second] = replay(
      [session({ id: 'first', day: 0 }), session({ id: 'second', day: 3 })],
      DEFAULT_MODEL,
    ).reviews;
    expect(first!.parts[0]!.before).toBeNull();
    expect(first!.parts[0]!.after).toBeCloseTo(95);
    // Three days is one initial half-life: 95 has fallen to 47.5 when the next sitting starts.
    expect(second!.parts[0]!.before).toBeCloseTo(47.5);
    expect(second!.parts[0]!.after!).toBeGreaterThan(second!.parts[0]!.before!);
  });

  it('measures only the ayat already assessed, and nothing after a legacy practice', () => {
    const [partial, wider, practice] = replay(
      [
        session({
          id: 'partial',
          day: 0,
          passages: [{ start: '1:1', end: '1:3', recitations: 1 }],
        }),
        session({ id: 'wider', day: 3 }),
        review({ id: 'practice', day: 4, range: FATIHAH, mode: 'practice' }),
      ],
      DEFAULT_MODEL,
    ).reviews;
    expect(partial!.parts[0]!.after).toBeCloseTo(95);
    // The wider sitting starts from the three ayat known, not the four new ones.
    expect(wider!.parts[0]!.before).toBeCloseTo(47.5);
    expect(practice!.parts[0]!.before).not.toBeNull();
    expect(practice!.parts[0]!.after).toBeNull();
  });

  it('keeps old practice coverage-only and old assessments unchanged in a mixed history', () => {
    const practice = review({ id: 'old-practice', day: 0, range: FATIHAH, mode: 'practice' });
    const assessment = review({ id: 'old-assessment', day: 1, range: FATIHAH, mistakes: 2 });
    const later = session({ id: 'new-session', day: 2 });
    const afterPractice = review({
      id: 'last-practice',
      day: 3,
      range: FATIHAH,
      mode: 'practice',
      mistakes: 10,
    });
    const oldOnly = replay([practice, assessment], DEFAULT_MODEL);
    expect(oldOnly.states).toEqual(replay([assessment], DEFAULT_MODEL).states);
    const mixed = replay([practice, assessment, later, afterPractice], DEFAULT_MODEL);
    const withoutPractice = replay([assessment, later], DEFAULT_MODEL);
    expect(mixed.states).toEqual(withoutPractice.states);
    expect(mixed.states[0]!.assessments).toBe(2);
    expect(mixed.reviews.map((entry) => entry.mode)).toEqual([
      'practice',
      'assessment',
      'session',
      'practice',
    ]);
    expect(mixed.reviews[0]!.parts[0]!.quality).toBeNull();
    expect(mixed.lastRecitedAt[0]).toBe(T0 + 3 * DAY_MS);
  });
});
