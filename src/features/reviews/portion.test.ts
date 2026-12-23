import { describe, expect, it } from 'vitest';

import { spanPages } from '@/quran/divisions';
import { spanOf } from '@/quran/ranges';
import { PORTION_LIMITS, PORTION_UNITS, type PortionUnit } from '@/storage/preferences';

import { PRESETS, STEPS, about, budgetOf, convert, measure, stepIndex } from './portion';

const MULK = spanOf({ start: '67:1', end: '67:30' });
const MULK_START = spanOf({ start: '67:1', end: '67:10' });
const NABA = spanOf({ start: '78:1', end: '78:40' });

describe('portion units', () => {
  it('measures passages in each unit, counting an overlap once', () => {
    const pages = spanPages(MULK) + spanPages(NABA);
    const spans = [MULK, MULK_START, NABA];
    expect(measure(spans, 'ayah')).toBe(70);
    expect(measure(spans, 'page')).toBeCloseTo(pages);
    expect(measure(spans, 'hizb')).toBeCloseTo(pages / 10);
    expect(measure(spans, 'juz')).toBeCloseTo(pages / 20);
    expect(measure([], 'page')).toBe(0);
  });

  it('turns a portion into the scheduler’s budget: ayat as ayat, the rest as pages', () => {
    expect(budgetOf({ unit: 'ayah', amount: 40 })).toEqual({ ayahs: 40 });
    expect(budgetOf({ unit: 'page', amount: 2.5 })).toEqual({ pages: 2.5 });
    expect(budgetOf({ unit: 'hizb', amount: 1.5 })).toEqual({ pages: 15 });
    expect(budgetOf({ unit: 'juz', amount: 3 })).toEqual({ pages: 60 });
  });

  it.each(PORTION_UNITS)('offers %s steps that rise within its limits', (unit: PortionUnit) => {
    const steps = STEPS[unit];
    const { min, max } = PORTION_LIMITS[unit];
    expect(steps[0]).toBe(min);
    expect(steps.at(-1)).toBe(max);
    for (let i = 1; i < steps.length; i += 1) expect(steps[i]!).toBeGreaterThan(steps[i - 1]!);
    for (const preset of PRESETS[unit]) expect(steps).toContain(preset);
  });

  it('finds the step nearest an amount, staying in range', () => {
    expect(STEPS.page[stepIndex('page', 2)]).toBe(2);
    expect(STEPS.page[stepIndex('page', 2.3)]).toBe(2.5);
    expect(STEPS.ayah[stepIndex('ayah', 23)]).toBe(25);
    expect(stepIndex('juz', 99)).toBe(STEPS.juz.length - 1);
    expect(stepIndex('juz', -1)).toBe(0);
  });

  it('words a figure to its unit’s nearest step, never under the smallest', () => {
    expect(about(1.03, 'page')).toBe(1);
    expect(about(1.3, 'page')).toBe(1.5);
    expect(about(20.2, 'page')).toBe(20);
    expect(about(0.1, 'page')).toBe(0.5);
    expect(about(0, 'page')).toBe(0.5);
    expect(about(12.4, 'ayah')).toBe(12);
    expect(about(0.2, 'juz')).toBe(0.5);
  });

  it('keeps about the same amount when the unit changes', () => {
    expect(convert({ unit: 'page', amount: 20 }, 'juz')).toEqual({ unit: 'juz', amount: 1 });
    expect(convert({ unit: 'juz', amount: 1 }, 'hizb')).toEqual({ unit: 'hizb', amount: 2 });
    expect(convert({ unit: 'hizb', amount: 1 }, 'page')).toEqual({ unit: 'page', amount: 10 });
    // A page holds about ten ayat on average across the mushaf.
    expect(convert({ unit: 'page', amount: 2 }, 'ayah')).toEqual({ unit: 'ayah', amount: 20 });
    expect(convert({ unit: 'ayah', amount: 50 }, 'page')).toEqual({ unit: 'page', amount: 5 });
    // Never below a unit's smallest step.
    expect(convert({ unit: 'page', amount: 1 }, 'juz')).toEqual({ unit: 'juz', amount: 0.5 });
  });
});
