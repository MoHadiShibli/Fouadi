// Recitations downloaded into the app's documents (all audio is downloaded, nothing ships with the
// app). From EveryAyah and Itqan each ayah is its own file, with al-Fatihah's first ayah for the
// basmala. Every file goes through one queue (no two downloads of the same file, four at a time),
// each request with a time limit and a few retries, and a file counts only once it is whole and
// sounds like audio, so a broken download carries on where it stopped, after a restart too. A
// failure says why. What is on the device is kept in key-value storage, by each source's key
// (features/recitation/catalogue). The requests carry nothing about the reader.

import { Directory, File, Paths } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

import {
  ayahBaseOf,
  ayahFileUrl,
  estimatedBytes,
  everyAyahUrl,
  hafsRecitations,
  kbpsOf,
  sourceKey,
  tracksOf,
  type Recitation,
  type ReciterSource,
  type SurahTrack,
} from '@/features/recitation/catalogue';
import { MAIN_RECITERS } from '@/content/reciters';
import { getSurah, wordsOf } from '@/quran/reference';

const ITQAN = 'https://api.cms.itqan.dev';
const INSTALLED_KEY = 'fouadi.recitations.v1';
/** Files fetched side by side. */
const AT_ONCE = 4;
/** The longest a request may take before it counts as lost. */
const TIME_LIMIT = 30_000;
/** Tries for a file whose failure may pass (no connection, a server error). */
const TRIES = 3;

/** Surahs on the device, by source key. */
export type InstalledRecitations = Readonly<Record<string, readonly number[]>>;

/** Why a recitation could not be downloaded, so the reader can be told plainly. */
export type DownloadFailure = 'offline' | 'server' | 'noAyahFiles' | 'disk' | 'notAudio';

export class DownloadError extends Error {
  constructor(
    readonly reason: DownloadFailure | 'cancelled',
    detail: string,
    /** A server's answer, when there was one. */
    readonly status?: number,
  ) {
    super(`${reason}: ${detail}`);
  }
}

/** Whether a failed try is worth another: a lost connection or a server's passing trouble. */
export function worthRetrying(error: DownloadError): boolean {
  if (error.reason === 'offline') return true;
  return (
    error.reason === 'server' &&
    (error.status === undefined ||
      error.status >= 500 ||
      error.status === 408 ||
      error.status === 429)
  );
}

/** Whether `bytes` begin as an MP3 does: an ID3 tag, or an MPEG audio frame. */
export function looksLikeMp3(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return true;
  return bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0;
}

/** Itqan's recitations keep the folders they first had (their id). */
function folderName(source: ReciterSource): string {
  return source.kind === 'itqan' ? String(source.id) : `everyayah-${source.folder}`;
}

const folderOf = (source: ReciterSource) =>
  new Directory(Paths.document, 'recitations', folderName(source));

/** An ayah's downloaded file. */
export function ayahFile(source: ReciterSource, surah: number, ayah: number): File {
  return new File(folderOf(source), String(surah), `${ayah}.mp3`);
}

// -------------------------------------------------------------------------------- requests

/** Waits `ms`, or stops when `signal` is cancelled. */
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DownloadError('cancelled', 'waiting'));
    });
  });
}

/** A request with a time limit; `signal` cancels it. */
async function request(
  url: string,
  signal: AbortSignal,
  headers?: Record<string, string>,
): Promise<Response> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), TIME_LIMIT);
  const cancel = () => limit.abort();
  signal.addEventListener('abort', cancel);
  try {
    return await fetch(url, { headers, signal: limit.signal });
  } catch (error) {
    if (signal.aborted) throw new DownloadError('cancelled', url);
    // The time limit passed, or there is no connection.
    throw new DownloadError('offline', `${url}: ${String(error)}`);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

/** `attempt` tried up to TRIES times while its failure may pass, waiting longer each time. */
async function retried<T>(signal: AbortSignal, attempt: () => Promise<T>): Promise<T> {
  for (let tried = 1; ; tried += 1) {
    try {
      return await attempt();
    } catch (error) {
      const failure =
        error instanceof DownloadError ? error : new DownloadError('server', String(error));
      if (tried >= TRIES || !worthRetrying(failure)) throw failure;
      await wait(500 * 3 ** (tried - 1), signal);
    }
  }
}

async function getJson(url: string, signal: AbortSignal, language?: string): Promise<unknown> {
  return retried(signal, async () => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (language) headers['Accept-Language'] = language;
    const response = await request(url, signal, headers);
    if (!response.ok) throw new DownloadError('server', url, response.status);
    return response.json();
  });
}

/** Fetches `url` into `target` unless it is there: written whole, and only if it is audio. */
async function fetchInto(url: string, target: File, signal: AbortSignal): Promise<void> {
  if (target.exists) return;
  const bytes = await retried(signal, async () => {
    const response = await request(url, signal);
    if (!response.ok) throw new DownloadError('server', url, response.status);
    try {
      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      if (signal.aborted) throw new DownloadError('cancelled', url);
      throw new DownloadError('offline', `${url}: ${String(error)}`);
    }
  });
  // A captive portal's page or an error page must not be kept as an ayah.
  if (!looksLikeMp3(bytes)) throw new DownloadError('notAudio', url);
  try {
    const folder = target.parentDirectory;
    if (!folder.exists) folder.create({ intermediates: true });
    const part = new File(folder, `${target.name}.part`);
    if (part.exists) part.delete();
    part.create();
    part.write(bytes);
    part.move(target);
  } catch (error) {
    throw new DownloadError('disk', `${target.uri}: ${String(error)}`);
  }
}

// ----------------------------------------------------------------------------------- the queue

interface Job {
  readonly url: string;
  readonly target: File;
  readonly done: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
  started: boolean;
}

/** Files waiting or being fetched, by where they go. */
const jobs = new Map<string, Job>();
let waiting: Job[] = [];
let running = 0;
let cancelling = new AbortController();

function pump(): void {
  while (running < AT_ONCE && waiting.length > 0) {
    const job = waiting.shift()!;
    job.started = true;
    running += 1;
    fetchInto(job.url, job.target, cancelling.signal)
      .then(job.resolve, job.reject)
      .finally(() => {
        running -= 1;
        jobs.delete(job.target.uri);
        pump();
      });
  }
}

/** Fetches `url` into `target` through the one queue; `first` puts it ahead of what waits. */
function want(url: string, target: File, first: boolean): Promise<void> {
  if (target.exists) return Promise.resolve();
  const known = jobs.get(target.uri);
  if (known) {
    if (first && !known.started) waiting = [known, ...waiting.filter((job) => job !== known)];
    return known.done;
  }
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const done = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  // Whoever asked handles the failure; this only keeps it from being reported as unhandled.
  done.catch(() => undefined);
  const job: Job = { url, target, done, resolve, reject, started: false };
  jobs.set(target.uri, job);
  waiting = first ? [job, ...waiting] : [...waiting, job];
  pump();
  return done;
}

/** Stops every download: those running are cut off, those waiting are dropped. */
export function cancelDownloads(): void {
  cancelling.abort();
  const dropped = waiting;
  waiting = [];
  for (const job of dropped) {
    jobs.delete(job.target.uri);
    job.reject(new DownloadError('cancelled', job.url));
  }
  cancelling = new AbortController();
}

/** Whether anything is downloading or waiting to. */
export const downloadsPending = () => jobs.size > 0;

// ---------------------------------------------------------------------------- Itqan's catalogue

/** Itqan's recitations checked for ayah files: those that serve them, and when each was checked. */
const AYAHWISE_KEY = 'fouadi.recitations.ayahwise.v2';
/** How long a recitation found without ayah files is left before it is checked again. */
const RECHECK = 7 * 24 * 60 * 60 * 1000;

function checkedAyahwise(): Record<string, { readonly ok: boolean; readonly at: number }> {
  try {
    const value = JSON.parse(Storage.getItemSync(AYAHWISE_KEY) ?? '{}') as unknown;
    return typeof value === 'object' && value !== null ? (value as never) : {};
  } catch {
    return {};
  }
}

/** Whether an Itqan recitation serves its ayat as files; many serve only whole surahs. */
async function servesAyat(id: number, signal: AbortSignal): Promise<boolean> {
  try {
    const response = await request(`${ITQAN}/recitations/${id}/ayah/1:1/`, signal, {
      Accept: 'application/json',
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Itqan's recitations in Hafs, named in the app's language: only those that serve each ayah as
 * a file, since the player repeats ayat (checked 19 Nov 2026: 14 of 37 do). What was found is
 * kept, so the check runs once; one found without ayah files is checked again after a week.
 */
export async function fetchRecitations(language: 'ar' | 'en'): Promise<Recitation[]> {
  const signal = new AbortController().signal;
  const all = hafsRecitations(
    await getJson(`${ITQAN}/recitations/?page_size=100`, signal, language),
  );
  const checked = checkedAyahwise();
  const now = Date.now();
  const found = await Promise.all(
    all.map(async (recitation) => {
      const known = checked[recitation.id];
      const ok =
        known && (known.ok || now - known.at < RECHECK)
          ? known.ok
          : await servesAyat(recitation.id, signal);
      if (!known || known.ok !== ok) checked[recitation.id] = { ok, at: now };
      return ok ? recitation : null;
    }),
  );
  Storage.setItemSync(AYAHWISE_KEY, JSON.stringify(checked));
  return found.filter((recitation) => recitation !== null);
}

interface Meta {
  readonly base: string;
  readonly tracks: readonly SurahTrack[];
  /** 2 once every surah is read (Itqan gives 20 at a time unless asked for more). */
  readonly version?: number;
}

const META_VERSION = 2;

function writeText(file: File, text: string): void {
  if (file.exists) file.delete();
  file.create();
  file.write(text);
}

/**
 * An Itqan recitation's surah sizes, ayah lengths and where it keeps its ayat: read once from
 * Itqan, then from the device.
 */
export async function recitationMeta(id: number): Promise<Meta> {
  const source: ReciterSource = { kind: 'itqan', id };
  const file = new File(folderOf(source), 'meta.json');
  if (file.exists) {
    try {
      const saved = JSON.parse(await file.text()) as Meta;
      if (saved.version === META_VERSION && typeof saved.base === 'string') return saved;
    } catch {
      // Read again below.
    }
  }
  const signal = cancelling.signal;
  const sample = await getJson(`${ITQAN}/recitations/${id}/ayah/1:1/`, signal).catch((error) => {
    // Itqan answers "not found" for a recitation that has only whole surahs.
    if (error instanceof DownloadError && error.status === 404) {
      throw new DownloadError('noAyahFiles', `recitation ${id}`);
    }
    throw error;
  });
  const url = (sample as { audio_url?: unknown } | null)?.audio_url;
  const base = typeof url === 'string' ? ayahBaseOf(url) : null;
  if (!base) throw new DownloadError('noAyahFiles', `recitation ${id}`);
  const detail = await getJson(`${ITQAN}/recitations/${id}/?page_size=114`, signal);
  const meta: Meta = { base, tracks: tracksOf(detail), version: META_VERSION };
  try {
    const folder = folderOf(source);
    if (!folder.exists) folder.create({ intermediates: true });
    writeText(file, JSON.stringify(meta));
  } catch (error) {
    throw new DownloadError('disk', String(error));
  }
  return meta;
}

// --------------------------------------------------------------------------------- the device

/** Keys of the sources still offered (MP3Quran's once were). */
const OFFERED = /^(itqan|everyayah):/;

export function loadInstalledRecitations(): InstalledRecitations {
  try {
    const value = JSON.parse(Storage.getItemSync(INSTALLED_KEY) ?? '{}') as Record<string, unknown>;
    const installed: Record<string, number[]> = {};
    for (const [key, surahs] of Object.entries(value)) {
      if (!Array.isArray(surahs)) continue;
      // Kept by Itqan's id alone before other sources came.
      const name = /^\d+$/.test(key) ? `itqan:${key}` : key;
      if (!OFFERED.test(name)) continue;
      installed[name] = surahs.filter(
        (s): s is number => Number.isInteger(s) && s >= 1 && s <= 114,
      );
    }
    return installed;
  } catch {
    return {};
  }
}

function saveInstalled(installed: InstalledRecitations): void {
  Storage.setItemSync(INSTALLED_KEY, JSON.stringify(installed));
}

/**
 * Removes what a source no longer offered left on the device (MP3Quran's surah files and
 * timings), and its record. Nothing of a source still offered is touched.
 */
export function forgetDroppedSources(): void {
  try {
    const root = new Directory(Paths.document, 'recitations');
    if (root.exists) {
      for (const entry of root.list()) {
        if (entry instanceof Directory && entry.name.startsWith('mp3quran-')) entry.delete();
      }
    }
    saveInstalled(loadInstalledRecitations());
  } catch {
    // Tried again at the next start.
  }
}

/** Where `source` keeps each ayah online. */
async function urlsOf(source: ReciterSource): Promise<(surah: number, ayah: number) => string> {
  if (source.kind === 'everyayah') return (surah, ayah) => everyAyahUrl(source.folder, surah, ayah);
  const { base } = await recitationMeta(source.id);
  return (surah, ayah) => ayahFileUrl(base, surah, ayah);
}

export interface AyahRef {
  readonly surah: number;
  readonly ayah: number;
}

/**
 * Makes sure the files of `ayat` are on the device, fetched in the order given; `first` puts them
 * ahead of whatever else is waiting (what is about to play). `onShare` hears how far it has come.
 */
export async function ensureAyat(
  source: ReciterSource,
  ayat: readonly AyahRef[],
  onShare?: (share: number) => void,
  first = false,
): Promise<void> {
  const seen = new Set<string>();
  const missing = ayat.filter(({ surah, ayah }) => {
    const key = `${surah}:${ayah}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return !ayahFile(source, surah, ayah).exists;
  });
  if (missing.length === 0) {
    onShare?.(1);
    return;
  }
  const urlOf = await urlsOf(source);
  let done = 0;
  await Promise.all(
    missing.map(({ surah, ayah }) =>
      want(urlOf(surah, ayah), ayahFile(source, surah, ayah), first).then(() => {
        done += 1;
        onShare?.(done / missing.length);
      }),
    ),
  );
}

/** Every ayah of `surah`, with al-Fatihah's first for the basmala. */
export function surahAyat(surah: number): AyahRef[] {
  return [
    ...(surah === 1 ? [] : [{ surah: 1, ayah: 1 }]),
    ...Array.from({ length: getSurah(surah).ayahCount }, (_, i) => ({ surah, ayah: i + 1 })),
  ];
}

/**
 * Downloads a surah of a recitation and records it. `onShare` hears how far it has come, from 0
 * to 1. A failure keeps the files it finished, so the next try carries on.
 */
export async function downloadSurah(
  source: ReciterSource,
  surah: number,
  onShare?: (share: number) => void,
): Promise<InstalledRecitations> {
  await ensureAyat(source, surahAyat(surah), onShare);
  const key = sourceKey(source);
  const installed = loadInstalledRecitations();
  const surahs = new Set(installed[key] ?? []);
  surahs.add(surah);
  const next = { ...installed, [key]: [...surahs].sort((a, b) => a - b) };
  saveInstalled(next);
  return next;
}

/** Bytes a folder takes on the device, everything in it together (measured natively). */
function bytesOf(folder: Directory): number {
  return folder.exists ? (folder.size ?? 0) : 0;
}

/** Bytes a surah of a recitation takes on the device, its ayah files together. */
export function surahBytes(source: ReciterSource, surah: number): number {
  return bytesOf(new Directory(folderOf(source), String(surah)));
}

/** Bytes a whole recitation takes on the device, whole surahs and single ayat together. */
export function recitationBytes(source: ReciterSource): number {
  return bytesOf(folderOf(source));
}

/** Bytes free on the device, for what may be downloaded. */
export function freeBytes(): number {
  return Paths.availableDiskSpace;
}

/** Bytes every recitation takes on the device together. */
export function allRecitationsBytes(): number {
  return bytesOf(new Directory(Paths.document, 'recitations'));
}

/**
 * About how many bytes a surah takes to download: a main reciter's measured bytes a word over
 * the surah's words; Itqan's catalogue gives each surah's size; otherwise the surah's words at
 * the recitation's bitrate and the usual pace.
 */
export async function estimatedSurahBytes(source: ReciterSource, surah: number): Promise<number> {
  const { firstOrdinal, ayahCount } = getSurah(surah);
  let words = 0;
  for (let ordinal = firstOrdinal; ordinal < firstOrdinal + ayahCount; ordinal += 1) {
    words += wordsOf(ordinal);
  }
  const main = MAIN_RECITERS.find((reciter) => sourceKey(reciter.source) === sourceKey(source));
  if (main) return Math.round(words * main.bytesPerWord);
  if (source.kind === 'itqan') {
    const track = (await recitationMeta(source.id).catch(() => null))?.tracks.find(
      (t) => t.surah === surah,
    );
    if (track && track.bytes > 0) return track.bytes;
  }
  return estimatedBytes(kbpsOf(source), words);
}

/** Removes one surah of a recitation from the device. */
export function deleteSurah(source: ReciterSource, surah: number): InstalledRecitations {
  const folder = new Directory(folderOf(source), String(surah));
  if (folder.exists) folder.delete();
  const key = sourceKey(source);
  const installed = loadInstalledRecitations();
  const next = { ...installed, [key]: (installed[key] ?? []).filter((s) => s !== surah) };
  saveInstalled(next);
  return next;
}

/** Removes a recitation from the device, every surah of it. */
export function deleteRecitation(source: ReciterSource): InstalledRecitations {
  const folder = folderOf(source);
  if (folder.exists) folder.delete();
  const { [sourceKey(source)]: _gone, ...installed } = loadInstalledRecitations();
  saveInstalled(installed);
  return installed;
}
