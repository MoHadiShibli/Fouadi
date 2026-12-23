import { describe, expect, it } from 'vitest';

import { calibrate } from './calibration';
import type { ActiveReview, ReviewPart } from './replay';

let counter = 0;
function review(parts: Partial<ReviewPart>[]): ActiveReview {
  return {
    id: `c-${(counter += 1)}`,
    recordedAt: 0,
    recitedAt: 0,
    passages: [],
    parts: parts.map((part, index) => ({
      surahId: index + 1,
      spans: [],
      words: 100,
      attemptedWords: 100,
      mistakes: 0,
      quality: 1,
      before: 90,
      after: 95,
      ...part,
    })),
    mode: 'session',
    recitations: [1],
    timePrecision: 'exact',
    durationMinutes: null,
    prediction: null,
    edited: false,
  };
}

describe('model calibration', () => {
  it('has nothing to say without reviews that had a prediction', () => {
    const result = calibrate([]);
    expect(result.parts).toBe(0);
    expect(result.bias).toBeNull();
    expect(result.meanAbsoluteGap).toBeNull();
    expect(result.bands.every((band) => band.parts === 0 && band.meanPredicted === null)).toBe(
      true,
    );
  });

  it('leaves out practice and first assessments, which have nothing to compare', () => {
    const result = calibrate([
      review([{ quality: null, before: 80 }]), // practice
      review([{ quality: 0.9, before: null }]), // first assessment
    ]);
    expect(result.parts).toBe(0);
  });

  it('compares the prediction with 100 times the quality shown', () => {
    const result = calibrate([review([{ before: 80, quality: 0.9 }])]);
    expect(result.parts).toBe(1);
    expect(result.bias).toBeCloseTo(10);
    expect(result.meanAbsoluteGap).toBeCloseTo(10);
  });

  it('tells a pessimistic model from an optimistic one by the sign of the bias', () => {
    expect(calibrate([review([{ before: 70, quality: 1 }])]).bias!).toBeGreaterThan(0);
    expect(calibrate([review([{ before: 95, quality: 0.5 }])]).bias!).toBeLessThan(0);
  });

  it('lets gaps in opposite directions cancel in the bias but not in the absolute gap', () => {
    const result = calibrate([
      review([
        { before: 80, quality: 0.9 }, // +10
        { before: 80, quality: 0.7 }, // −10
      ]),
    ]);
    expect(result.bias).toBeCloseTo(0);
    expect(result.meanAbsoluteGap).toBeCloseTo(10);
  });

  it('weighs a part by its words', () => {
    const result = calibrate([
      review([
        { before: 80, quality: 1, words: 300 }, // +20
        { before: 80, quality: 0.8, words: 100 }, // 0
      ]),
    ]);
    expect(result.bias).toBeCloseTo(15);
  });

  it('groups by the band the prediction fell in, strongest first', () => {
    const result = calibrate([
      review([
        { before: 100, quality: 1 }, // strong
        { before: 95, quality: 0.9 }, // strong
        { before: 80, quality: 0.8 }, // stable
        { before: 60, quality: 0.7 }, // review
        { before: 20, quality: 0.5 }, // weak
      ]),
    ]);
    expect(result.bands.map((band) => band.band)).toEqual(['strong', 'stable', 'review', 'weak']);
    expect(result.bands.map((band) => band.parts)).toEqual([2, 1, 1, 1]);
    expect(result.bands[3]).toMatchObject({ meanPredicted: 20, meanObserved: 50 });
    expect(result.bands[0]!.meanPredicted).toBeCloseTo(97.5);
    expect(result.bands[0]!.meanObserved).toBeCloseTo(95);
  });
});
