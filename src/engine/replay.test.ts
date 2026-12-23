import { describe, expect, it } from 'vitest';

import { spanOf, spanWords, surahSpan } from '@/quran/ranges';
import { parseKey } from '@/quran/reference';

import { EventError, validateEvent } from './events';
import { content, coverage, edit, remove, review, T0 } from './fixtures';
import { quality } from './model';
import { DEFAULT_MODEL, DEFAULT_SCHEDULE } from './params';
import { replay } from './replay';
import { predict, summarize } from './summary';
import { DAY_MS } from './time';

const FATIHAH = { start: '1:1', end: '1:7' } as const;
const memorizedCount = (mask: Uint8Array) => mask.reduce((sum, value) => sum + value, 0);

describe('replay', () => {
  it('starts empty: nothing memorized, nothing assessed', () => {
    const result = replay([], DEFAULT_MODEL);
    expect(memorizedCount(result.memorized)).toBe(0);
    expect(result.states.every((state) => state === undefined)).toBe(true);
  });

  it('treats a recited passage as memorized and assessed', () => {
    const result = replay([review({ day: 0, range: FATIHAH })], DEFAULT_MODEL);
    expect(memorizedCount(result.memorized)).toBe(7);
    expect(result.states[parseKey('1:7')]?.score).toBeCloseTo(95);
  });

  it('records practice as coverage without assessment evidence', () => {
    const result = replay([review({ day: 0, range: FATIHAH, mode: 'practice' })], DEFAULT_MODEL);
    expect(memorizedCount(result.memorized)).toBe(7);
    expect(result.states[0]).toBeUndefined();
    expect(result.lastRecitedAt[0]).toBe(T0);
  });

  it('keeps declared coverage unassessed: unknown, not zero', () => {
    const result = replay([coverage('added', 0, { start: '2:1', end: '2:5' })], DEFAULT_MODEL);
    const summary = summarize(result, surahSpan(2), T0, DEFAULT_SCHEDULE);
    expect(summary.memorizedAyahs).toBe(5);
    expect(summary.strength).toBeNull();
    expect(summary.band).toBeNull();
  });

  it('gives declared memorization a long-gap first assessment', () => {
    const declared = replay(
      [coverage('added', 0, FATIHAH), review({ day: 3, range: FATIHAH })],
      DEFAULT_MODEL,
    );
    expect(declared.states[0]!.halfLife).toBeCloseTo(
      DEFAULT_MODEL.initialHalfLife * Math.exp(DEFAULT_MODEL.growth),
    );
    const fresh = replay([review({ day: 3, range: FATIHAH })], DEFAULT_MODEL);
    expect(fresh.states[0]!.halfLife).toBe(DEFAULT_MODEL.initialHalfLife);
    // Declared only after the passage was already being logged: not old memorization.
    const later = replay(
      [review({ day: 3, range: FATIHAH }), coverage('added', 4, FATIHAH)],
      DEFAULT_MODEL,
    );
    expect(later.states[0]!.halfLife).toBe(DEFAULT_MODEL.initialHalfLife);
  });

  it('never lets decay erase coverage', () => {
    const result = replay([review({ day: 0, range: FATIHAH })], DEFAULT_MODEL);
    const later = summarize(result, surahSpan(1), T0 + 365 * DAY_MS, DEFAULT_SCHEDULE);
    expect(later.memorizedAyahs).toBe(7);
    expect(later.strength).toBeLessThan(1);
    expect(later.band).toBe('weak');
  });

  it('does not double-count overlapping reviews in coverage', () => {
    const result = replay(
      [
        review({ day: 0, range: { start: '2:1', end: '2:10' } }),
        review({ day: 1, range: { start: '2:5', end: '2:15' } }),
      ],
      DEFAULT_MODEL,
    );
    expect(memorizedCount(result.memorized)).toBe(15);
    expect(result.states[parseKey('2:7')]?.assessments).toBe(2);
    expect(result.states[parseKey('2:2')]?.assessments).toBe(1);
  });

  it('applies edits and removes deleted reviews', () => {
    const logged = review({ day: 0, range: FATIHAH, mistakes: 0 });
    const edited = replay([logged, edit(logged.id, 0, content(FATIHAH, 3))], DEFAULT_MODEL);
    expect(edited.states[0]!.score).toBeLessThan(95);
    expect(edited.reviews[0]!.edited).toBe(true);

    const deleted = replay([logged, remove(logged.id, 1)], DEFAULT_MODEL);
    expect(deleted.reviews).toHaveLength(0);
    expect(memorizedCount(deleted.memorized)).toBe(0);
  });

  it('keeps explicitly declared coverage when a review is deleted', () => {
    const logged = review({ day: 1, range: FATIHAH });
    const result = replay(
      [coverage('added', 0, FATIHAH), logged, remove(logged.id, 2)],
      DEFAULT_MODEL,
    );
    expect(memorizedCount(result.memorized)).toBe(7);
  });

  it('lets the latest coverage action win', () => {
    const logged = review({ day: 0, range: FATIHAH });
    const removed = replay([logged, coverage('removed', 1, FATIHAH)], DEFAULT_MODEL);
    expect(memorizedCount(removed.memorized)).toBe(0);
    expect(removed.states[0]).toBeDefined(); // history is kept even when coverage is removed
    const relearned = replay(
      [logged, coverage('removed', 1, FATIHAH), review({ day: 2, range: FATIHAH })],
      DEFAULT_MODEL,
    );
    expect(memorizedCount(relearned.memorized)).toBe(7);
  });

  it('ignores edits and deletions whose target is unknown', () => {
    const result = replay(
      [edit('missing', 0, { mode: 'practice' }), remove('missing', 0)],
      DEFAULT_MODEL,
    );
    expect(result.reviews).toHaveLength(0);
  });

  it('replays backdated reviews in recitation order', () => {
    const recentFirst = [
      review({ day: 3, range: FATIHAH }),
      review({ day: 1, range: FATIHAH, recordedDay: 4 }),
    ];
    const result = replay(recentFirst, DEFAULT_MODEL);
    expect(result.reviews.map((r) => r.recitedAt)).toEqual([T0 + DAY_MS, T0 + 3 * DAY_MS]);
    expect(result.states[0]!.assessedAt).toBe(T0 + 3 * DAY_MS);
  });

  it('is deterministic regardless of event order', () => {
    const logged = review({ day: 0, range: { start: '67:1', end: '67:30' }, mistakes: 2 });
    const events = [
      coverage('added', 0, { start: '78:1', end: '78:40' }),
      logged,
      review({ day: 2, range: { start: '67:1', end: '67:15' } }),
      edit(logged.id, 1, content({ start: '67:1', end: '67:30' }, 1)),
      review({ day: 5, range: { start: '67:10', end: '67:30' }, mistakes: 4 }),
      coverage('removed', 6, { start: '78:30', end: '78:40' }),
    ];
    const reference = replay(events, DEFAULT_MODEL);
    const shuffled = replay([...events].reverse(), DEFAULT_MODEL);
    expect(shuffled.memorized).toEqual(reference.memorized);
    expect(shuffled.states).toEqual(reference.states);
    expect(shuffled.reviews).toEqual(reference.reviews);
  });

  it('accepts its own fixtures as valid events', () => {
    const logged = review({ day: 0, range: FATIHAH });
    for (const event of [
      logged,
      edit(logged.id, 0, content(FATIHAH, 1)),
      remove(logged.id, 0),
      coverage('added', 0, FATIHAH),
    ]) {
      expect(validateEvent(JSON.parse(JSON.stringify(event)))).toEqual(event);
    }
  });
});

describe('per-surah mistakes', () => {
  // Al-Baqarah 224–286 (1,842 words) runs on into Al Imran 1–102 (1,746 words).
  const CROSSING = { start: '2:224', end: '3:102' } as const;

  it('scores each surah from its own mistakes over its own recited words', () => {
    const result = replay(
      [review({ day: 0, range: CROSSING, mistakes: { 2: 2, 3: 0 } })],
      DEFAULT_MODEL,
    );
    const [baqarah, imran] = result.reviews[0]!.parts;
    expect(baqarah).toMatchObject({ surahId: 2, words: 1842, mistakes: 2 });
    expect(baqarah!.quality).toBeCloseTo(quality(2, 1842, DEFAULT_MODEL));
    expect(imran).toMatchObject({ surahId: 3, words: 1746, mistakes: 0, quality: 1 });
    expect(result.states[parseKey('3:50')]!.score).toBeCloseTo(95);
    expect(result.states[parseKey('2:250')]!.score).toBeLessThan(95);
    // Ayat outside the passage are untouched.
    expect(result.states[parseKey('2:223')]).toBeUndefined();
    expect(result.states[parseKey('3:103')]).toBeUndefined();
  });

  it('spreads one count over every passage from the same surah', () => {
    const passages = [
      { start: '2:1', end: '2:20' },
      { start: '2:100', end: '2:120' },
    ] as const;
    const result = replay([review({ day: 0, range: passages, mistakes: 3 })], DEFAULT_MODEL);
    const [part] = result.reviews[0]!.parts;
    expect(part!.spans).toHaveLength(2);
    expect(part!.words).toBe(spanWords(spanOf(passages[0])) + spanWords(spanOf(passages[1])));
    expect(result.states[parseKey('2:1')]!.score).toBe(result.states[parseKey('2:110')]!.score);
    expect(result.states[parseKey('2:50')]).toBeUndefined();
  });

  it('counts overlapping passages once', () => {
    const result = replay(
      [review({ day: 0, range: [FATIHAH, { start: '1:3', end: '1:7' }] })],
      DEFAULT_MODEL,
    );
    expect(result.reviews[0]!.passages).toHaveLength(2);
    expect(result.states[parseKey('1:5')]!.assessments).toBe(1);
  });

  it('rejects mistakes that do not match the surahs recited', () => {
    const base = review({ day: 0, range: CROSSING, mistakes: { 2: 1 } });
    const variants = [
      { ...base, mistakes: [{ surah: 2, count: 1 }] },
      {
        ...base,
        mistakes: [
          { surah: 3, count: 0 },
          { surah: 2, count: 1 },
        ],
      },
      { ...base, mistakes: [...base.mistakes, { surah: 4, count: 0 }] },
      { ...base, passages: [] },
    ];
    for (const event of variants) expect(() => validateEvent(event)).toThrow(EventError);
    const partial = { ...edit(base.id, 1, { mode: 'practice' }), changes: { passages: [FATIHAH] } };
    expect(() => validateEvent(partial)).toThrow(EventError);
  });
});

describe('summaries', () => {
  it('tops out at strong, however well a surah is held', () => {
    let events = [review({ day: 0, range: { start: '1:1', end: '1:6' } })];
    for (let day = 30; day <= 3000; day += 30)
      events = [...events, review({ day, range: { start: '1:1', end: '1:6' } })];
    const now = T0 + 3000 * DAY_MS;
    const partial = summarize(replay(events, DEFAULT_MODEL), surahSpan(1), now, DEFAULT_SCHEDULE);
    expect(partial.strength).toBeGreaterThan(99.5);
    expect(partial.band).toBe('strong');

    const full = [...events, review({ day: 3000, range: { start: '1:7', end: '1:7' } })];
    for (let day = 0; day <= 3000; day += 30)
      full.push(review({ day, range: { start: '1:7', end: '1:7' } }));
    expect(summarize(replay(full, DEFAULT_MODEL), surahSpan(1), now, DEFAULT_SCHEDULE).band).toBe(
      'strong',
    );
  });

  it('predicts from assessed ayat only', () => {
    const result = replay([review({ day: 0, range: { start: '2:1', end: '2:5' } })], DEFAULT_MODEL);
    expect(predict(result, spanOf({ start: '2:1', end: '2:10' }), T0)).toBeCloseTo(95);
    expect(predict(result, spanOf({ start: '2:6', end: '2:10' }), T0)).toBeNull();
  });
});
