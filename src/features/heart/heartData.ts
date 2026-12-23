// What the Heart tab shows, worked out from history: one row per surah (or
// juz, or hizb) with how much of it is held and how strong it is. Pure, so the
// heart, the lists and the zone tags all read the same numbers.
//
// Coverage (how much of it you hold) and strength (how well, from logged
// reviews) stay separate: a surah can be fully held and still weak, and a
// declared one has coverage but no strength yet ("not yet assessed").

import type { ScheduleParams } from '@/engine/params';
import type { Replay } from '@/engine/replay';
import { BAND_FLOORS, summarize, type Summary } from '@/engine/summary';
import { hizbSpan, juzSpan } from '@/quran/divisions';
import { searchSurahs } from '@/quran/search';
import { surahSpan, type Span } from '@/quran/ranges';
import { AYAH_COUNT, SURAH_COUNT, getSurah } from '@/quran/reference';
import { SURAH_SORTS, type SurahSort } from '@/storage/preferences';

import { zoneOfSurah, type Zone } from './geometry';
import type { RegionVisual } from './materials';

/**
 * How a summary reads on the heart: not held, held but unassessed, a strength
 * band, or the pearl. The pearl needs a valid pass of the understanding test (`pearl`), the whole
 * span held, and an index of 90 or more; otherwise the band shows, and the pearl comes back once
 * those hold again.
 */
export function visualOf(summary: Summary, pearl = false): RegionVisual {
  if (summary.memorizedAyahs === 0) return 'empty';
  if (
    pearl &&
    summary.memorizedAyahs === summary.ayahs &&
    summary.strength !== null &&
    summary.strength >= BAND_FLOORS.strong
  ) {
    return 'pearl';
  }
  return summary.band ?? 'unassessed';
}

/** Share of the span's words that are memorized, 0–1. */
export function coverageOf(summary: Summary): number {
  return summary.words > 0 ? summary.memorizedWords / summary.words : 0;
}

export interface SurahRow {
  readonly surahId: number;
  readonly ayahs: number;
  readonly summary: Summary;
  readonly visual: RegionVisual;
  readonly coverage: number;
  readonly zone: Zone;
}

/**
 * Share of the Qur'an's ayat memorized, 0–1: the light behind the heart grows with it.
 */
export function memorizedShare(rows: readonly SurahRow[]): number {
  return rows.reduce((sum, row) => sum + row.summary.memorizedAyahs, 0) / AYAH_COUNT;
}

/** One row per surah; `pearls` are the surahs with a valid pass of the understanding test. */
export function surahRows(
  replay: Replay,
  now: number,
  schedule: ScheduleParams,
  pearls: ReadonlySet<number> = new Set(),
): SurahRow[] {
  return Array.from({ length: SURAH_COUNT }, (_, index) => {
    const surahId = index + 1;
    const summary = summarize(replay, surahSpan(surahId), now, schedule);
    return {
      surahId,
      ayahs: getSurah(surahId).ayahCount,
      summary,
      visual: visualOf(summary, pearls.has(surahId)),
      coverage: coverageOf(summary),
      zone: zoneOfSurah(surahId),
    };
  });
}

export interface DivisionRow {
  /** Juz (1–30) or hizb (1–60). */
  readonly number: number;
  readonly span: Span;
  readonly summary: Summary;
  readonly visual: RegionVisual;
  readonly coverage: number;
}

/**
 * Juz or hizb rows. Their boundaries fall mid-surah, so each is measured over
 * its own ayat, not averaged from whole surahs.
 */
export function divisionRows(
  replay: Replay,
  now: number,
  schedule: ScheduleParams,
  division: 'juz' | 'hizb',
): DivisionRow[] {
  const count = division === 'juz' ? 30 : 60;
  return Array.from({ length: count }, (_, index) => {
    const number = index + 1;
    const span = division === 'juz' ? juzSpan(number) : hizbSpan(number);
    const summary = summarize(replay, span, now, schedule);
    return { number, span, summary, visual: visualOf(summary), coverage: coverageOf(summary) };
  });
}

export { SURAH_SORTS, type SurahSort };

/** Sorts a copy. Rows that cannot be ranked (nothing held, never assessed) follow those that can. */
export function sortSurahRows(rows: readonly SurahRow[], sort: SurahSort): SurahRow[] {
  const held = (row: SurahRow) => (row.summary.memorizedAyahs > 0 ? 0 : 1);
  const by =
    (key: (row: SurahRow) => number | null, direction: 1 | -1) => (a: SurahRow, b: SurahRow) => {
      const [x, y] = [key(a), key(b)];
      if (x === null && y === null) return held(a) - held(b) || a.surahId - b.surahId;
      if (x === null) return 1;
      if (y === null) return -1;
      return (x - y) * direction || a.surahId - b.surahId;
    };
  const sorted = [...rows];
  switch (sort) {
    case 'mushaf':
      return sorted;
    case 'weakest':
      return sorted.sort(by((row) => row.summary.strength, 1));
    case 'due':
      return sorted.sort(by((row) => row.summary.nextDueAt, 1));
    case 'recent':
      return sorted.sort(by((row) => row.summary.lastRecitedAt, -1));
  }
}

/** The rows matching a search, best match first; every row for an empty query. */
export function searchSurahRows(rows: readonly SurahRow[], query: string): SurahRow[] {
  if (query.trim() === '') return [...rows];
  const byId = new Map(rows.map((row) => [row.surahId, row]));
  return searchSurahs(query).flatMap((surahId) => byId.get(surahId) ?? []);
}

/** How many surahs of each zone have any of it memorized. */
export function zoneCounts(
  rows: readonly SurahRow[],
): Record<Zone, { held: number; total: number }> {
  const counts = {
    tiwal: { held: 0, total: 0 },
    miun: { held: 0, total: 0 },
    mathani: { held: 0, total: 0 },
    tiwalM: { held: 0, total: 0 },
    awsatM: { held: 0, total: 0 },
    qisarM: { held: 0, total: 0 },
  };
  for (const row of rows) {
    counts[row.zone].total += 1;
    if (row.summary.memorizedAyahs > 0) counts[row.zone].held += 1;
  }
  return counts;
}
