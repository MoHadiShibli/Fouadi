// Itqan's recitations as the app reads them (downloaded only; all of them CC BY-NC-ND, usable
// because Fouadi is never sold, credited and unchanged). The catalogue comes in the app's language;
// only recitations in Hafs from ʿAsim are offered, the riwayah the Mushaf is written in. Each ayah
// is its own file, so an ayah ends exactly where it should and a repeated segment is a list of
// whole files (docs/decisions.md#downloads). Pure: the network and the files are
// storage/recitationsDevice's.

/** Hafs from ʿAsim, in Itqan's list of riwayat. */
const HAFS = 10;

/**
 * Where a recitation's files come from, an ayah a file: Itqan's library, or EveryAyah (each
 * recitation in a folder of its own). MP3Quran's surah files are not used: its timings for one
 * reciter came from another recording, so the wrong ayat would have played.
 */
export type ReciterSource =
  | { readonly kind: 'itqan'; readonly id: number }
  | { readonly kind: 'everyayah'; readonly folder: string };

/** A source's key, stable across runs: what the device's records are kept under. */
export function sourceKey(source: ReciterSource): string {
  switch (source.kind) {
    case 'itqan':
      return `itqan:${source.id}`;
    case 'everyayah':
      return `everyayah:${source.folder}`;
  }
}

/** A source from its key (sourceKey), or null for one no longer offered. */
export function sourceOfKey(key: string): ReciterSource | null {
  const [kind, rest] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (kind === 'everyayah' && rest !== '') return { kind, folder: rest };
  if (kind === 'itqan' && /^\d+$/.test(rest)) return { kind, id: Number(rest) };
  return null;
}

/** A recitation's bitrate in kbps: EveryAyah names it in the folder; Itqan's are taken as 128. */
export function kbpsOf(source: ReciterSource): number {
  if (source.kind === 'itqan') return 128;
  return Number(/(\d+)kbps/.exec(source.folder)?.[1] ?? 64);
}

/**
 * About how many bytes `words` take at `kbps`, at about 1.4 seconds a word: the main reciters
 * measured from 0.9 (al-Shuraim) to 2.0 (al-Husary), most near 1.4 (scripts/check-reciters).
 */
export function estimatedBytes(kbps: number, words: number): number {
  return Math.round(((kbps * 1000) / 8) * words * 1.4);
}

/** An ayah's file on EveryAyah. */
export function everyAyahUrl(folder: string, surah: number, ayah: number): string {
  return `https://everyayah.com/data/${folder}/${three(surah)}${three(ayah)}.mp3`;
}

export interface Recitation {
  readonly id: number;
  readonly reciter: string;
  readonly riwayah: string;
  readonly publisher: string;
  /** Surahs it holds (a few hold fewer than 114). */
  readonly surahs: number;
}

/** A surah of a recitation: its size as one file, and each ayah's length in milliseconds. */
export interface SurahTrack {
  readonly surah: number;
  readonly bytes: number;
  readonly ayat: readonly number[];
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
const results = (value: unknown): unknown[] => {
  const list = record(value)?.results;
  return Array.isArray(list) ? list : [];
};
const nameOf = (value: unknown): string | null => {
  const name = record(value)?.name;
  return typeof name === 'string' && name.trim() !== '' ? name.trim() : null;
};

/** The recitations in Hafs from ʿAsim, from Itqan's `/recitations/` listing. */
export function hafsRecitations(listing: unknown): Recitation[] {
  return results(listing).flatMap((item) => {
    const entry = record(item);
    const riwayah = record(entry?.riwayah);
    const reciter = nameOf(entry?.reciter);
    if (!entry || typeof entry.id !== 'number' || riwayah?.id !== HAFS || !reciter) return [];
    return [
      {
        id: entry.id,
        reciter,
        riwayah: nameOf(riwayah) ?? '',
        publisher: nameOf(entry.publisher) ?? '',
        surahs: typeof entry.surahs_count === 'number' ? entry.surahs_count : 114,
      },
    ];
  });
}

/** A recitation's surahs, from Itqan's `/recitations/{id}/`: sizes and ayah lengths. */
export function tracksOf(detail: unknown): SurahTrack[] {
  return results(detail).flatMap((item) => {
    const track = record(item);
    if (!track || typeof track.surah_number !== 'number') return [];
    const timings = Array.isArray(track.ayahs_timings) ? track.ayahs_timings : [];
    return [
      {
        surah: track.surah_number,
        bytes: typeof track.size_bytes === 'number' ? track.size_bytes : 0,
        ayat: timings.map((timing) => {
          const t = record(timing);
          const start = typeof t?.start_ms === 'number' ? t.start_ms : 0;
          const end = typeof t?.end_ms === 'number' ? t.end_ms : start;
          return Math.max(0, end - start);
        }),
      },
    ];
  });
}

const AYAH_FILE = /^(https:\/\/storage\.cms\.itqan\.dev\/.+)\/\d{3}\/ayah_\d{3}\.mp3$/;

/** Where a recitation keeps its ayat, from the address of one of them; null for any other. */
export function ayahBaseOf(sample: string): string | null {
  return AYAH_FILE.exec(sample)?.[1] ?? null;
}

function three(n: number): string {
  return String(n).padStart(3, '0');
}

/** An ayah's file in a recitation kept at `base`. */
export function ayahFileUrl(base: string, surah: number, ayah: number): string {
  return `${base}/${three(surah)}/ayah_${three(ayah)}.mp3`;
}
