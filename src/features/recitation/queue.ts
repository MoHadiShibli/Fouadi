// What one playing of a stretch of ayat sounds, file by file: each ayah's own recitation, with the
// basmala before a surah's first ayah (al-Fatihah's first ayah, in the same voice), except in
// al-Fatihah, whose basmala is that ayah, and at-Tawbah, which has none. And how long each takes,
// from the reciter's own timings, for the repetition plan's time. Pure.

import { ayahOfOrdinal, ordinalOf, surahOfOrdinal, wordsOf } from '@/quran/reference';

import type { SurahTrack } from './catalogue';
import type { AyahSpan, Timings } from './repetition';

export interface Sounding {
  readonly surah: number;
  readonly ayah: number;
  /** The ayah of the Mushaf being recited; null while the basmala is. */
  readonly ordinal: number | null;
  readonly basmala: boolean;
}

const hasBasmala = (surah: number) => surah !== 1 && surah !== 9;

/** The files one playing of `span` goes through, in order. */
export function playingOf(span: AyahSpan): Sounding[] {
  const out: Sounding[] = [];
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1) {
    const surah = surahOfOrdinal(ordinal);
    const ayah = ayahOfOrdinal(ordinal);
    if (ayah === 1 && hasBasmala(surah))
      out.push({ surah: 1, ayah: 1, ordinal: null, basmala: true });
    out.push({ surah, ayah, ordinal, basmala: false });
  }
  return out;
}

/** What one report from the player means for the file now playing. */
export interface StatusMeaning {
  /** The file has been heard loaded: reports before that belong to the file before it. */
  readonly settled: boolean;
  readonly ended: boolean;
  readonly failed: boolean;
}

/**
 * Reads one report from the player. Until the new file is heard loaded, a report can still come
 * from the file before it (its end, or its last place), and must not end the new one: a stale
 * "finished" would skip an ayah.
 */
export function readStatus(
  settled: boolean,
  status: {
    readonly isLoaded: boolean;
    readonly didJustFinish: boolean;
    readonly error: string | null;
  },
): StatusMeaning {
  if (status.error) return { settled, ended: false, failed: true };
  if (!settled) {
    const loaded = status.isLoaded && !status.didJustFinish;
    return { settled: loaded, ended: false, failed: false };
  }
  return { settled: true, ended: status.didJustFinish, failed: false };
}

/** About how long an ayah lasts when its recitation's timing is unknown: by its words. */
const PER_WORD = 600;

/** The plan's timings, from a recitation's surahs (catalogue.tracksOf). */
export function timingsOf(tracks: readonly SurahTrack[]): Timings {
  const bySurah = new Map(tracks.map((track) => [track.surah, track.ayat]));
  const durationOf = (ordinal: number) => {
    const length = bySurah.get(surahOfOrdinal(ordinal))?.[ayahOfOrdinal(ordinal) - 1];
    return length && length > 0 ? length : Math.max(1, wordsOf(ordinal)) * PER_WORD;
  };
  const basmala = durationOf(ordinalOf(1, 1));
  return {
    durationOf,
    before: (ordinal) =>
      ayahOfOrdinal(ordinal) === 1 && hasBasmala(surahOfOrdinal(ordinal)) ? basmala : 0,
  };
}
