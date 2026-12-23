import { describe, expect, it } from 'vitest';

import {
  DEFAULT_REPEAT,
  nextPosition,
  planSteps,
  planTime,
  repeatSummary,
  settingsOf,
  type RepeatSettings,
} from './repetition';

const settings = (changes: Partial<RepeatSettings>): RepeatSettings => ({
  ...DEFAULT_REPEAT,
  ...changes,
});
/** Steps as compact strings: "from-to×times", with "!" for a new part heard alone. */
const show = (from: number, to: number, changes: Partial<RepeatSettings>) =>
  planSteps({ from, to }, settings(changes)).map(
    (step) => `${step.from}-${step.to}×${step.times}${step.alone ? '!' : ''}`,
  );

describe('planSteps, simple', () => {
  it('plays the passage once when nothing repeats', () => {
    expect(show(1, 20, { each: 1, passage: 1 })).toEqual(['1-20×1']);
    // Nothing asked of the passage still plays it once.
    expect(show(1, 20, { each: 1, passage: 0 })).toEqual(['1-20×1']);
  });

  it('plays the whole passage so many times', () => {
    expect(show(1, 20, { each: 1, passage: 3 })).toEqual(['1-20×3']);
  });

  it('repeats each ayah, then the whole passage', () => {
    expect(show(4, 6, { each: 3, passage: 2 })).toEqual(['4-4×3', '5-5×3', '6-6×3', '4-6×2']);
  });

  it('repeats each ayah alone when the passage is not repeated after', () => {
    expect(show(4, 6, { each: 3, passage: 0 })).toEqual(['4-4×3', '5-5×3', '6-6×3']);
  });

  it('repeats a single ayah as one step', () => {
    expect(show(9, 9, { each: 5, passage: 2 })).toEqual(['9-9×5', '9-9×2']);
  });
});

describe('planSteps, incremental', () => {
  it('grows from the first ayah, adding ayat until the whole range', () => {
    expect(show(1, 6, { incremental: true, start: 3, add: 1, times: 2 })).toEqual([
      '1-3×2',
      '1-4×2',
      '1-5×2',
      '1-6×2',
    ]);
  });

  it('adds several ayat at a time, the last addition only what is left', () => {
    expect(show(1, 6, { incremental: true, start: 3, add: 2, times: 1 })).toEqual([
      '1-3×1',
      '1-5×1',
      '1-6×1',
    ]);
  });

  it('lets a new part be heard alone first, when asked', () => {
    expect(show(1, 5, { incremental: true, start: 3, add: 1, times: 2, alone: 1 })).toEqual([
      '1-3×2',
      '4-4×1!',
      '1-4×2',
      '5-5×1!',
      '1-5×2',
    ]);
  });

  it('slides a segment no longer than the longest, then plays the whole range', () => {
    expect(show(1, 6, { incremental: true, start: 2, add: 1, times: 2, longest: 3 })).toEqual([
      '1-2×2',
      '1-3×2',
      '2-4×2',
      '3-5×2',
      '4-6×2',
      '1-6×2',
    ]);
  });

  it('plays a range no longer than its start as one segment', () => {
    expect(show(10, 12, { incremental: true, start: 3, add: 1, times: 4 })).toEqual(['10-12×4']);
  });

  it('works on any stretch of the mushaf, not only from an ayah numbered 1', () => {
    expect(show(101, 104, { incremental: true, start: 2, add: 1, times: 1 })).toEqual([
      '101-102×1',
      '101-103×1',
      '101-104×1',
    ]);
  });

  it('plays nothing for an empty range', () => {
    expect(show(5, 4, { each: 2, passage: 2 })).toEqual([]);
  });
});

describe('repeatSummary', () => {
  it('counts every ayah played and the passages, for the plain line under the numbers', () => {
    // Al-Qadr: each of its 5 ayat three times (15), then the passage twice (2).
    expect(repeatSummary(planSteps({ from: 1, to: 5 }, settings({ each: 3, passage: 2 })))).toEqual(
      { plays: 17 },
    );
    expect(repeatSummary(planSteps({ from: 1, to: 5 }, settings({ each: 1, passage: 1 })))).toEqual(
      { plays: 1 },
    );
  });
});

describe('planTime', () => {
  // Every ayah takes 10 s; ayah 1 has a basmala of 5 s before it.
  const durationOf = () => 10_000;
  const before = (ordinal: number) => (ordinal === 1 ? 5_000 : 0);
  const time = (from: number, to: number, changes: Partial<RepeatSettings>) =>
    planTime(planSteps({ from, to }, settings(changes)), settings(changes), { durationOf, before });

  it('adds up every repetition, with the basmala each time its ayah is played', () => {
    expect(time(2, 4, { each: 1, passage: 2 })).toBe(60_000);
    expect(time(1, 3, { each: 1, passage: 2 })).toBe(70_000);
  });

  it('plays faster or slower with the speed, with no pause between repetitions', () => {
    expect(time(2, 4, { each: 1, passage: 1, speed: 1.25 })).toBe(24_000);
    expect(time(2, 4, { each: 1, passage: 2, speed: 0.75 })).toBe(80_000);
  });
});

describe('settingsOf', () => {
  it('reads the earlier "ways" as the two numbers, or as incremental', () => {
    expect(settingsOf({ way: 'once', times: 4 })).toMatchObject({
      each: 1,
      passage: 1,
      incremental: false,
    });
    expect(settingsOf({ way: 'range', times: 4 })).toMatchObject({ each: 1, passage: 4 });
    expect(settingsOf({ way: 'each', times: 4 })).toMatchObject({ each: 4, passage: 0 });
    expect(settingsOf({ way: 'incremental', times: 2, start: 5 })).toMatchObject({
      incremental: true,
      times: 2,
      start: 5,
    });
  });

  it('keeps what it knows, dropping the old pause and anything out of range', () => {
    expect(settingsOf({ each: 3, passage: 2, pause: 'echo' })).toEqual({
      ...DEFAULT_REPEAT,
      each: 3,
      passage: 2,
    });
    expect(settingsOf({ each: 0, passage: -1, speed: 9 })).toEqual(DEFAULT_REPEAT);
    expect(settingsOf(null)).toEqual(DEFAULT_REPEAT);
  });
});

describe('nextPosition', () => {
  it('walks each repetition of each step, then stops', () => {
    const steps = planSteps(
      { from: 1, to: 4 },
      settings({ incremental: true, start: 3, times: 2 }),
    );
    expect(nextPosition(steps, { step: 0, repetition: 0 })).toEqual({ step: 0, repetition: 1 });
    expect(nextPosition(steps, { step: 0, repetition: 1 })).toEqual({ step: 1, repetition: 0 });
    expect(nextPosition(steps, { step: 1, repetition: 1 })).toBeNull();
    expect(nextPosition(steps, { step: 7, repetition: 0 })).toBeNull();
  });
});
