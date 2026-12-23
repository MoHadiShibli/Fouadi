import { describe, expect, it } from 'vitest';

import type { AppEvent } from '@/engine/events';
import { coverage } from '@/engine/fixtures';
import { DEFAULT_MODEL, DEFAULT_SCHEDULE } from '@/engine/params';
import { replay } from '@/engine/replay';
import { DAY_MS, localTimestamp } from '@/engine/time';
import { juzSpan } from '@/quran/divisions';
import { rangeOf, spanOf, surahParts, surahSpan, type AyahRange } from '@/quran/ranges';
import { createSessionReviewEvent } from '@/state/reviewEvent';

import {
  SURAH_SORTS,
  divisionRows,
  memorizedShare,
  searchSurahRows,
  sortSurahRows,
  surahRows,
  visualOf,
  zoneCounts,
} from './heartData';

const NOW = new Date(2026, 9, 19, 12).getTime();

let counter = 0;
function sitting(events: AppEvent[], daysAgo: number, passage: AyahRange, mistakes = 0) {
  const at = localTimestamp(new Date(NOW - daysAgo * DAY_MS));
  events.push(
    createSessionReviewEvent(
      {
        id: `heart-${(counter += 1)}`,
        recitedAt: at,
        recordedAt: at,
        passages: [{ ...passage, recitations: 1 }],
        mistakes: surahParts([spanOf(passage)]).map(({ surahId }) => ({
          surah: surahId,
          count: mistakes,
        })),
      },
      events,
    ),
  );
}

const rowsOf = (events: AppEvent[]) =>
  surahRows(replay(events, DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE);
const row = (rows: ReturnType<typeof rowsOf>, surahId: number) => rows[surahId - 1]!;

describe('surah rows', () => {
  it('has one row per surah, each in its zone', () => {
    const rows = rowsOf([]);
    expect(rows).toHaveLength(114);
    expect(row(rows, 1).zone).toBe('tiwal');
    expect(row(rows, 112).zone).toBe('qisarM');
    expect(rows.every((r) => r.visual === 'empty' && r.coverage === 0)).toBe(true);
  });

  it('tells held and unassessed from strong, weak and empty', () => {
    const events: AppEvent[] = [coverage('added', 60, rangeOf(surahSpan(110)))];
    sitting(events, 1, { start: '112:1', end: '112:4' });
    sitting(events, 1, { start: '109:1', end: '109:6' }, 12);
    const rows = rowsOf(events);
    expect(row(rows, 111).visual).toBe('empty');
    expect(row(rows, 110).visual).toBe('unassessed');
    expect(row(rows, 110).coverage).toBe(1);
    expect(['strong', 'stable']).toContain(row(rows, 112).visual);
    expect(['weak', 'review']).toContain(row(rows, 109).visual);
  });

  it('reads coverage and strength apart: a part of a surah, held well', () => {
    const events: AppEvent[] = [];
    sitting(events, 0, { start: '2:1', end: '2:20' });
    const baqarah = row(rowsOf(events), 2);
    expect(baqarah.coverage).toBeGreaterThan(0);
    expect(baqarah.coverage).toBeLessThan(0.1);
    expect(baqarah.summary.strength).toBeCloseTo(95);
    expect(visualOf(baqarah.summary)).toBe('strong');
  });

  it('shows the pearl only for a valid pass on a surah held whole at 90 or more', () => {
    const events: AppEvent[] = [];
    sitting(events, 0, { start: '112:1', end: '112:4' });
    sitting(events, 0, { start: '2:1', end: '2:20' });
    sitting(events, 0, { start: '109:1', end: '109:6' }, 12);
    const pearls = new Set([112, 2, 109]);
    const rows = surahRows(replay(events, DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE, pearls);
    expect(row(rows, 112).visual).toBe('pearl');
    // Held in part, or held but weak: the band shows, the pearl waits.
    expect(row(rows, 2).visual).toBe('strong');
    expect(['weak', 'review']).toContain(row(rows, 109).visual);
    // Without a valid pass, a strong surah is green: strength alone earns no pearl.
    expect(row(rowsOf(events), 112).visual).toBe('strong');
  });
});

describe('juz and hizb rows', () => {
  it('measure each over its own ayat, mid-surah and all', () => {
    const events: AppEvent[] = [coverage('added', 60, rangeOf(juzSpan(2)))];
    const juz = divisionRows(replay(events, DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE, 'juz');
    expect(juz).toHaveLength(30);
    expect(juz[1]!.coverage).toBe(1);
    expect(juz[1]!.visual).toBe('unassessed');
    // Juz 2 opens inside Al-Baqarah, so Al-Baqarah is held in part only.
    const baqarah = row(surahRows(replay(events, DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE), 2);
    expect(baqarah.coverage).toBeGreaterThan(0.4);
    expect(baqarah.coverage).toBeLessThan(0.6);
    expect(juz[0]!.visual).toBe('empty');
    expect(divisionRows(replay([], DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE, 'hizb')).toHaveLength(60);
  });
});

describe('ordering and searching', () => {
  const events: AppEvent[] = [coverage('added', 60, rangeOf(surahSpan(114)))];
  sitting(events, 20, { start: '112:1', end: '112:4' });
  sitting(events, 2, { start: '109:1', end: '109:6' }, 12);
  sitting(events, 1, { start: '108:1', end: '108:3' });
  const rows = rowsOf(events);
  const order = (sort: Parameters<typeof sortSurahRows>[1], count = 4) =>
    sortSurahRows(rows, sort)
      .slice(0, count)
      .map((r) => r.surahId);

  it('puts the weakest first, then the held but unassessed, then the rest', () => {
    const weakest = sortSurahRows(rows, 'weakest');
    // Al-Kafirun (109) took many mistakes; Al-Ikhlas (112) has decayed over twenty days.
    expect(weakest[0]!.surahId).toBe(112);
    expect(weakest.slice(0, 3).map((r) => r.surahId)).toContain(109);
    expect(weakest.findIndex((r) => r.surahId === 114)).toBe(3);
    expect(weakest.at(-1)!.visual).toBe('empty');
  });

  it('offers mushaf order first, as the order the list opens in', () => {
    expect(SURAH_SORTS[0]).toBe('mushaf');
    expect([...SURAH_SORTS].sort()).toEqual(['due', 'mushaf', 'recent', 'weakest']);
  });

  it('keeps mushaf order, and lists the most recently reviewed first', () => {
    expect(order('mushaf', 3)).toEqual([1, 2, 3]);
    expect(order('recent', 3)).toEqual([108, 109, 112]);
  });

  it('lists what is due soonest first', () => {
    const due = sortSurahRows(rows, 'due');
    expect(due[0]!.summary.nextDueAt).not.toBeNull();
    for (let i = 1; i < 3; i += 1) {
      expect(due[i]!.summary.nextDueAt!).toBeGreaterThanOrEqual(due[i - 1]!.summary.nextDueAt!);
    }
  });

  it('searches by name, ignoring the article, and keeps every row for no query', () => {
    expect(searchSurahRows(rows, '')).toHaveLength(114);
    expect(searchSurahRows(rows, 'اخلاص')[0]!.surahId).toBe(112);
    expect(searchSurahRows(rows, 'kafirun').map((r) => r.surahId)).toEqual([109]);
    expect(searchSurahRows(rows, 'zzzz')).toEqual([]);
  });
});

describe('zones', () => {
  it('counts the surahs of each zone with any of it held', () => {
    const events: AppEvent[] = [coverage('added', 60, rangeOf(surahSpan(1)))];
    sitting(events, 0, { start: '112:1', end: '112:4' });
    const counts = zoneCounts(rowsOf(events));
    expect(counts.tiwal).toEqual({ held: 1, total: 9 });
    expect(counts.qisarM).toEqual({ held: 1, total: 22 });
    expect(Object.values(counts).reduce((sum, zone) => sum + zone.total, 0)).toBe(114);
  });
});

describe('how strongly the light behind the heart shines', () => {
  const rowsOf = (events: AppEvent[]) =>
    surahRows(replay(events, DEFAULT_MODEL), NOW, DEFAULT_SCHEDULE);

  it('is dark with nothing memorized and full with the whole Qur’an', () => {
    expect(memorizedShare(rowsOf([]))).toBe(0);
    const all = Array.from({ length: 30 }, (_, juz) => rangeOf(juzSpan(juz + 1)));
    expect(memorizedShare(rowsOf([coverage('added', 0, ...all)]))).toBe(1);
  });

  it('grows with the ayat memorized, not the surahs touched', () => {
    // Juz 30 (564 ayat) touches 37 surahs; al-Baqarah alone is 286 ayat.
    const juz30 = memorizedShare(rowsOf([coverage('added', 0, rangeOf(juzSpan(30)))]));
    const baqarah = memorizedShare(rowsOf([coverage('added', 0, rangeOf(surahSpan(2)))]));
    expect(juz30).toBeCloseTo(564 / 6236, 5);
    expect(baqarah).toBeCloseTo(286 / 6236, 5);
  });
});
