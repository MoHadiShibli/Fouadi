import { describe, expect, it } from 'vitest';

import { zoneCounts } from '@/features/heart/heartData';
import { surahSpan } from '@/quran/ranges';
import { AYAH_COUNT } from '@/quran/reference';

import { claimRows, juzChoices, surahChoices } from './declareView';
import { setSurahRange, toggleSpan } from './selection';

const empty = () => new Uint8Array(AYAH_COUNT);

describe('the heart as a choice', () => {
  it('shows nothing for an empty choice', () => {
    const rows = claimRows(empty());
    expect(rows).toHaveLength(114);
    expect(rows.every((row) => row.visual === 'empty' && row.coverage === 0)).toBe(true);
  });

  it('hatches what is chosen, and fills a surah held in part by how much of it', () => {
    let mask = toggleSpan(empty(), surahSpan(67));
    mask = setSurahRange(mask, 2, { from: surahSpan(2).from, to: surahSpan(2).from + 99 });
    const rows = claimRows(mask);
    expect(rows[66]).toMatchObject({ visual: 'unassessed', coverage: 1 });
    expect(rows[1]!.visual).toBe('unassessed');
    expect(rows[1]!.coverage).toBeGreaterThan(0);
    expect(rows[1]!.coverage).toBeLessThan(0.5);
    expect(rows[65]!.visual).toBe('empty');
  });

  it('scores nothing, even for what history has assessed', () => {
    const rows = claimRows(toggleSpan(empty(), surahSpan(1)));
    expect(rows[0]!.summary).toMatchObject({ strength: null, band: null, nextDueAt: null });
  });

  it('counts the surahs of each zone with any of it chosen', () => {
    const mask = toggleSpan(toggleSpan(empty(), surahSpan(1)), surahSpan(112));
    const counts = zoneCounts(claimRows(mask));
    expect(counts.tiwal.held).toBe(1);
    expect(counts.qisarM.held).toBe(1);
  });
});

describe('the surah list', () => {
  it('lists the hundred and fourteen, each none, part or all', () => {
    const mask = toggleSpan(toggleSpan(empty(), surahSpan(1)), surahSpan(67));
    const withPart = setSurahRange(mask, 2, { from: surahSpan(2).from, to: surahSpan(2).from + 9 });
    const choices = surahChoices(withPart);
    expect(choices).toHaveLength(114);
    expect(choices[0]).toEqual({ surahId: 1, ayahs: 7, hold: 'all' });
    expect(choices[1]).toMatchObject({ surahId: 2, ayahs: 286, hold: 'part' });
    expect(choices[66]).toMatchObject({ surahId: 67, ayahs: 30, hold: 'all' });
    expect(choices[2]!.hold).toBe('none');
  });
});

describe('the juz list', () => {
  it('lists thirty juz, each none, part or all', () => {
    const baqarah = toggleSpan(empty(), surahSpan(2));
    const choices = juzChoices(baqarah);
    expect(choices).toHaveLength(30);
    // Al-Baqarah spans juz 1 (from its start) to juz 3 (to its end).
    expect(choices[0]!.hold).toBe('part');
    expect(choices[1]!.hold).toBe('all');
    expect(choices[2]!.hold).toBe('part');
    expect(choices[29]!.hold).toBe('none');
  });
});
