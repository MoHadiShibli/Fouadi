// The recitation being played, as live state, and the player that walks it (the plan's steps come
// from features/recitation/repetition). Every recitation is one file per ayah (EveryAyah and Itqan;
// MP3Quran's surah files and timings are not used, as its timings for one reciter came from another
// recording), so each ayah ends exactly where its file ends. Each repetition of a step plays its
// ayat's files in order, the basmala before a surah's first ayah (al-Fatihah's first ayah, in the
// same voice), and goes straight on to the next repetition, with no pause. The Mushaf reads
// `ordinal` to mark the ayah being recited and to follow it. The reciter chosen, the last settings
// and where a long plan stopped are kept on the device. expo-audio is imported directly: a lazy
// import's chunk went stale in development after live reloads ("unknown module"), and every build
// carries it now.

import { router } from 'expo-router';
import Storage from 'expo-sqlite/kv-store';
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import type { File } from 'expo-file-system';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import { MAIN_RECITERS } from '@/content/reciters';
import { sourceKey, type ReciterSource } from '@/features/recitation/catalogue';
import { playingOf, readStatus, timingsOf } from '@/features/recitation/queue';
import {
  nextPosition,
  planSteps,
  settingsOf,
  type AyahSpan,
  type RepeatPosition,
  type RepeatSettings,
  type RepeatStep,
  type Timings,
} from '@/features/recitation/repetition';
import i18n, { appLanguage } from '@/i18n';
import { surahName } from '@/quran/names';
import { ayahOfOrdinal, getSurah, ordinalOf, surahOfOrdinal } from '@/quran/reference';
import {
  DownloadError,
  ayahFile,
  cancelDownloads,
  deleteRecitation,
  deleteSurah,
  downloadSurah,
  ensureAyat,
  estimatedSurahBytes,
  forgetDroppedSources,
  freeBytes,
  loadInstalledRecitations,
  recitationMeta,
  surahAyat,
  type DownloadFailure,
  type InstalledRecitations,
} from '@/storage/recitationsDevice';

const RECITER_KEY = 'fouadi.reciter.v1';
const SETTINGS_KEY = 'fouadi.repeat.v1';
const PLAN_KEY = 'fouadi.recitation.plan.v1';

export interface Reciter {
  /** The source's key (catalogue.sourceKey). */
  readonly key: string;
  readonly name: string;
  readonly source: ReciterSource;
}

export interface Playing {
  readonly reciter: Reciter;
  readonly range: AyahSpan;
  readonly settings: RepeatSettings;
  readonly steps: readonly RepeatStep[];
  readonly position: RepeatPosition;
  /** The ayah being recited now; null during the basmala. */
  readonly ordinal: number | null;
  readonly paused: boolean;
}

/** A long plan left before its end, to carry on with. */
export interface SavedPlan {
  readonly reciter: Reciter;
  readonly range: AyahSpan;
  readonly settings: RepeatSettings;
  readonly position: RepeatPosition;
}

/** Where the full panel was opened from: the passage it opens on, and the page and ayah behind it. */
export interface PanelContext {
  readonly range: AyahSpan;
  /** The page open in the Mushaf, for the "this page" choice. */
  readonly page: AyahSpan | null;
  /** The ayah it was opened on, for the "this ayah" choice. */
  readonly ayah: number | null;
}

interface RecitationState {
  readonly reciter: Reciter | null;
  /** What the full panel opens on. */
  readonly context: PanelContext | null;
  readonly settings: RepeatSettings;
  readonly installed: InstalledRecitations;
  readonly playing: Playing | null;
  /** How far the surahs a recitation needs have downloaded, 0 to 1, while they do. */
  readonly downloading: number | null;
  readonly saved: SavedPlan | null;
  /** The last thing that went wrong, for the screen to say. */
  readonly failure: RecitationFailure | null;
  /** Surahs being downloaded ahead of listening, and how far that has come. */
  readonly ahead: Ahead | null;
}

/** A download asked for ahead of listening. */
export interface Ahead {
  /** The recitation's source key. */
  readonly key: string;
  /** The surah downloading now. */
  readonly surah: number;
  readonly done: number;
  readonly total: number;
}

/** Why a recitation could not play: a download's reason, or the player's. */
export type RecitationFailure = DownloadFailure | 'player';

/** What went wrong, from an error; a download cancelled on purpose is no failure. */
export function failureOf(error: unknown): RecitationFailure | null {
  if (error instanceof DownloadError) return error.reason === 'cancelled' ? null : error.reason;
  return 'server';
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = Storage.getItemSync(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  if (value === null) Storage.removeItemSync(key);
  else Storage.setItemSync(key, JSON.stringify(value));
}

const KINDS: readonly ReciterSource['kind'][] = ['itqan', 'everyayah'];

/**
 * A reciter as kept on the device, read as one now: kept before other sources came ({id, name},
 * from Itqan), or from an Itqan recitation a main reciter now stands in for, since Itqan has no
 * ayah files for it (content/reciters). One from a source no longer offered (MP3Quran) is
 * dropped, to be chosen again.
 */
export function reciterOf(value: unknown): Reciter | null {
  const saved = value as (Partial<Reciter> & { id?: unknown }) | null;
  if (!saved || typeof saved.name !== 'string') return null;
  const itqan =
    typeof saved.id === 'number'
      ? saved.id
      : saved.source?.kind === 'itqan'
        ? saved.source.id
        : null;
  const moved = itqan === null ? undefined : MAIN_RECITERS.find((main) => main.itqan === itqan);
  if (moved) {
    const name = /[؀-ۿ]/.test(saved.name) ? moved.name.ar : moved.name.en;
    return { key: sourceKey(moved.source), name, source: moved.source };
  }
  if (saved.source && typeof saved.key === 'string') {
    return KINDS.includes(saved.source.kind) ? (saved as Reciter) : null;
  }
  if (itqan === null) return null;
  const source: ReciterSource = { kind: 'itqan', id: itqan };
  return { key: sourceKey(source), name: saved.name, source };
}

forgetDroppedSources();

const store = createStore<RecitationState>()(() => ({
  reciter: reciterOf(read<unknown>(RECITER_KEY, null)),
  context: null,
  settings: settingsOf(read<unknown>(SETTINGS_KEY, null)),
  installed: loadInstalledRecitations(),
  playing: null,
  downloading: null,
  saved: read<SavedPlan | null>(PLAN_KEY, null),
  failure: null,
  ahead: null,
}));

export function useRecitation<T>(pick: (state: RecitationState) => T): T {
  return useStore(store, pick);
}

/** The state now, outside a component. */
export function recitationState(): RecitationState {
  return store.getState();
}

export function chooseReciter(name: string, source: ReciterSource): void {
  const reciter: Reciter = { key: sourceKey(source), name, source };
  write(RECITER_KEY, reciter);
  store.setState({ reciter });
}

/** Opens the full panel on a passage, knowing the page and ayah it came from. */
export function openPanel(context: PanelContext): void {
  store.setState({ context });
  router.push('/recitation');
}

/** The rest of an ayah's surah, from the ayah. */
export function restOfSurah(ordinal: number): AyahSpan {
  const surah = surahOfOrdinal(ordinal);
  return { from: ordinal, to: ordinalOf(surah, getSurah(surah).ayahCount) };
}

/** Plays from an ayah to its surah's end, once, whatever the repeats are set to. */
export function listenFrom(ordinal: number): void {
  const settings = { ...store.getState().settings, each: 1, passage: 1, incremental: false };
  void play(restOfSurah(ordinal), settings);
}

/** The settings for the next plan, remembered (only the last ones; no named methods). */
export function updateRepeat(changes: Partial<RepeatSettings>): void {
  const settings = settingsOf({ ...store.getState().settings, ...changes });
  write(SETTINGS_KEY, settings);
  store.setState({ settings });
}

// --------------------------------------------------------------------------------- the player

/** One ayah's file to play, and the ayah it sounds (`ordinal` null for the basmala). */
interface Clip {
  readonly file: File;
  readonly surah: number;
  readonly ayah: number;
  readonly ordinal: number | null;
}

let player: AudioPlayer | null = null;
let clips: Clip[] = [];
let index = 0;
/** Whether the file now playing has been heard loaded (queue.readStatus). */
let settled = false;

async function audioPlayer(): Promise<AudioPlayer> {
  if (player) return player;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
  const made = createAudioPlayer(null, { updateInterval: 250 });
  made.addListener('playbackStatusUpdate', heard);
  player = made;
  return made;
}

function patch(changes: Partial<Playing>): void {
  const playing = store.getState().playing;
  if (playing) store.setState({ playing: { ...playing, ...changes } });
}

/** What the player reports: a file loaded, a file ended, or a file it could not play. */
function heard(status: AudioStatus): void {
  if (!clips[index] || !store.getState().playing) return;
  const meaning = readStatus(settled, status);
  settled = meaning.settled;
  if (meaning.failed) {
    stop();
    store.setState({ failure: 'player' });
  } else if (meaning.ended) {
    advance();
  }
}

function sound(): void {
  const playing = store.getState().playing;
  const clip = clips[index];
  if (!playing || !clip || !player) return;
  if (!clip.file.exists) {
    // Played ahead of the download: this ayah is fetched before anything else, then played.
    store.setState({ downloading: 0 });
    ensureAyat(playing.reciter.source, [clip], undefined, true).then(
      () => {
        store.setState({ downloading: null });
        if (clips[index] === clip) sound();
      },
      (error: unknown) => {
        if (clips[index] !== clip) return;
        stop();
        store.setState({ downloading: null, failure: failureOf(error) });
      },
    );
    return;
  }
  settled = false;
  // Each ayah from its file's start, the same one repeated too: the file is loaded afresh.
  player.replace({ uri: clip.file.uri });
  player.setPlaybackRate(playing.settings.speed);
  player.play();
  patch({ ordinal: clip.ordinal, paused: false });
  // The lock screen names the ayah heard (a basmala, the ayah it opens).
  const at = clip.ordinal ?? clips[index + 1]?.ordinal ?? playing.range.from;
  player.updateLockScreenMetadata({
    title: i18n.t('study.title', {
      surah: surahName(surahOfOrdinal(at), appLanguage()),
      ayah: ayahOfOrdinal(at),
    }),
    artist: playing.reciter.name,
  });
}

/** The files one playing of `step` goes through, in order. */
function clipsOf(source: ReciterSource, step: AyahSpan): Clip[] {
  return playingOf(step).map((item) => ({
    file: ayahFile(source, item.surah, item.ayah),
    surah: item.surah,
    ayah: item.ayah,
    ordinal: item.ordinal,
  }));
}

/** The step at `position` begins its repetition: its files queued from the first. */
function begin(position: RepeatPosition): void {
  const playing = store.getState().playing;
  const step = playing?.steps[position.step];
  if (!playing || !step) return;
  clips = clipsOf(playing.reciter.source, step);
  index = 0;
  patch({ position });
  const saved: SavedPlan = {
    reciter: playing.reciter,
    range: playing.range,
    settings: playing.settings,
    position,
  };
  write(PLAN_KEY, saved);
  store.setState({ saved });
  if (clips.length === 0) return advance();
  sound();
}

function advance(): void {
  index += 1;
  if (index < clips.length) return sound();
  const playing = store.getState().playing;
  if (!playing) return;
  const next = nextPosition(playing.steps, playing.position);
  if (!next) return finish();
  begin(next);
}

function finish(): void {
  write(PLAN_KEY, null);
  store.setState({ playing: null, saved: null });
  player?.pause();
  player?.clearLockScreenControls();
}

/**
 * The surahs `range` touches. (Al-Fatihah's first ayah, for the basmala, downloads with every
 * surah.)
 */
function surahsOf(range: AyahSpan): number[] {
  const surahs: number[] = [];
  for (let s = surahOfOrdinal(range.from); s <= surahOfOrdinal(range.to); s += 1) surahs.push(s);
  return surahs;
}

/**
 * How long each ayah lasts in the reciter's voice, for the plan's time: from Itqan's catalogue,
 * and otherwise judged by each ayah's words (EveryAyah gives no timings).
 */
export async function timingsFor(reciter: Reciter): Promise<Timings> {
  const { source } = reciter;
  if (source.kind === 'itqan') return timingsOf((await recitationMeta(source.id)).tracks);
  return timingsOf([]);
}

/** The last thing asked for (a play, a download ahead, a sample), to try again after a failure. */
let again: (() => void) | null = null;

/**
 * Plays `range` as `settings` ask, from `position` (a plan carried on) or the start. Playing
 * starts once the first step's ayat are on the device; the rest of the passage downloads in the
 * order it plays, then the rest of its surahs, while it plays. What was playing stops only once
 * the new recitation can start, so a failed download leaves it playing.
 */
export async function play(
  range: AyahSpan,
  settings: RepeatSettings = store.getState().settings,
  position: RepeatPosition = { step: 0, repetition: 0 },
): Promise<void> {
  const reciter = store.getState().reciter;
  if (!reciter) return;
  const steps = planSteps(range, settings);
  if (steps.length === 0) return;
  const start = position.step < steps.length ? position : { step: 0, repetition: 0 };
  again = () => void play(range, settings, start);
  store.setState({ failure: null, downloading: 0 });
  try {
    await ensureAyat(
      reciter.source,
      playingOf(steps[start.step]!),
      (share) => store.setState({ downloading: share }),
      true,
    );
  } catch (error) {
    store.setState({ downloading: null, failure: failureOf(error) });
    return;
  }
  let audio: AudioPlayer;
  try {
    audio = await audioPlayer();
  } catch {
    store.setState({ downloading: null, failure: 'player' });
    return;
  }
  stop();
  store.setState({ downloading: null });
  audio.setActiveForLockScreen(true, { title: reciter.name, artist: reciter.name });
  store.setState({
    playing: { reciter, range, settings, steps, position: start, ordinal: null, paused: false },
  });
  begin(start);
  void completeInBackground(reciter, range);
}

/**
 * The rest of the passage, in the order it plays; a surah it leaves whole on the device is
 * recorded. Nothing beyond the passage downloads unasked (five ayat of al-Baqarah had pulled the
 * whole surah, 129 MB): downloading ahead is the reciter page's.
 */
async function completeInBackground(reciter: Reciter, range: AyahSpan): Promise<void> {
  try {
    await ensureAyat(reciter.source, playingOf(range));
    for (const surah of surahsOf(range)) {
      const whole = surahAyat(surah).every(
        ({ surah: s, ayah }) => ayahFile(reciter.source, s, ayah).exists,
      );
      if (whole) store.setState({ installed: await downloadSurah(reciter.source, surah) });
    }
  } catch {
    // What finished stays on the device; a later play carries on from there.
  }
}

/** Tries the last thing asked for again, after a failure. */
export function retry(): void {
  again?.();
}

/** Puts a failure away without trying again. */
export function dismissFailure(): void {
  store.setState({ failure: null });
}

/** Stops whatever is downloading; what finished stays on the device. */
export function cancelDownloading(): void {
  cancelDownloads();
  store.setState({ downloading: null });
}

export function pause(): void {
  player?.pause();
  patch({ paused: true });
}

export function resume(): void {
  const playing = store.getState().playing;
  if (!playing?.paused) return;
  player?.play();
  patch({ paused: false });
}

/** Moves to the previous or next step, from its first repetition. */
export function skip(by: -1 | 1): void {
  const playing = store.getState().playing;
  if (!playing) return;
  const step = Math.min(Math.max(playing.position.step + by, 0), playing.steps.length - 1);
  begin({ step, repetition: 0 });
}

/** Stops; a long plan stays saved to carry on with. */
export function stop(): void {
  player?.pause();
  player?.clearLockScreenControls();
  clips = [];
  index = 0;
  store.setState({ playing: null });
}

export function forgetSaved(): void {
  write(PLAN_KEY, null);
  store.setState({ saved: null });
}

/**
 * Downloads surahs of a recitation ahead of listening, one after another, for listening offline.
 * Stopped with cancelDownloading; what finished stays.
 */
export async function downloadAhead(
  source: ReciterSource,
  surahs: readonly number[],
): Promise<void> {
  const key = sourceKey(source);
  const wanted = surahs.filter((s) => !(store.getState().installed[key] ?? []).includes(s));
  again = () => void downloadAhead(source, surahs);
  store.setState({ failure: null });
  // Not begun without room for all of it, with a tenth to spare: the sizes are judged.
  const needed = (await Promise.all(wanted.map((s) => estimatedSurahBytes(source, s)))).reduce(
    (sum, bytes) => sum + bytes,
    0,
  );
  if (needed * 1.1 > freeBytes()) {
    store.setState({ failure: 'disk' });
    return;
  }
  try {
    for (const [i, surah] of wanted.entries()) {
      store.setState({ ahead: { key, surah, done: i, total: wanted.length } });
      const installed = await downloadSurah(source, surah);
      store.setState({ installed });
    }
  } catch (error) {
    store.setState({ failure: failureOf(error) });
  } finally {
    store.setState({ ahead: null });
  }
}

/** Removes one surah of a recitation from the device. */
export function removeSurah(source: ReciterSource, surah: number): void {
  store.setState({ installed: deleteSurah(source, surah) });
}

/**
 * A reciter's voice, heard before choosing: «كذلك لنثبت به فؤادك» (al-Furqan 32; al-Fatihah's first
 * ayah, the basmala, is often not the reciter's own), downloaded for it.
 */
const SAMPLE = { surah: 25, ayah: 32 } as const;

export async function playSample(source: ReciterSource): Promise<void> {
  again = () => void playSample(source);
  store.setState({ failure: null });
  try {
    await ensureAyat(source, [SAMPLE], undefined, true);
    const audio = await audioPlayer();
    stop();
    audio.replace({ uri: ayahFile(source, SAMPLE.surah, SAMPLE.ayah).uri });
    audio.play();
  } catch (error) {
    store.setState({ failure: failureOf(error) });
  }
}

/** Removes a recitation's files from the device; one playing stops first. */
export function removeRecitation(source: ReciterSource): void {
  if (store.getState().playing?.reciter.key === sourceKey(source)) stop();
  store.setState({ installed: deleteRecitation(source) });
}
