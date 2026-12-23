// The append-only event log: the only thing persisted. Everything else
// (coverage, strength, schedule) is derived by replay, so edits, backdating and
// future model versions can recompute history.
//
// The app now stores real history. Future format changes must preserve existing events through
// explicit version handling or migration.

import { spanOf, surahParts, type AyahRange, type Span } from '@/quran/ranges';
import { REFERENCE_BUNDLE_ID, SURAH_COUNT, isOrdinal } from '@/quran/reference';

import { parseTimestamp, type Timestamp } from './time';

/** One mistake = one separate correction or prompting episode on the first attempt. */
export const INPUT_VERSION = 'episodes-v1';

/** Correction episodes across every recitation in one logged session. */
export const SESSION_INPUT_VERSION = 'session-episodes-v2';

/**
 * Read from the mushaf (نظرًا) rather than recited from memory: passages and how often each was
 * read; no mistakes, no prediction.
 */
export const READING_INPUT_VERSION = 'reading-v1';

/** Clock skew tolerated between recitation and recording, in ms. */
const SKEW_MS = 5 * 60_000;

/** Passages one review may hold. */
const MAX_PASSAGES = 100;

export type ReviewMode = 'assessment' | 'practice';

interface EventBase {
  readonly id: string;
  readonly v: 1;
  readonly recordedAt: Timestamp;
}

/** Mistakes in the part of one surah that a review covered. */
export interface SurahMistakes {
  readonly surah: number;
  readonly count: number;
}

/**
 * What was recited. Passages are kept as the learner entered them: each may
 * cross surahs, and overlaps count once. Mistakes are counted per surah, over
 * only the part of that surah the passages cover, so a difficult passage in
 * one surah never lowers another.
 */
export interface ReviewContent {
  readonly passages: readonly AyahRange[];
  /** One entry for each surah the passages touch, in mushaf order. */
  readonly mistakes: readonly SurahMistakes[];
}

/** A passage recited one or more times, including its first recitation. */
export interface RecitedPassage extends AyahRange {
  readonly recitations: number;
}

/** Mistakes total all recitations, rather than only the first attempt. */
export interface SessionReviewContent {
  readonly passages: readonly RecitedPassage[];
  readonly mistakes: readonly SurahMistakes[];
}

/**
 * Optional details of a sitting, kept for history and calibration; the model
 * does not use them yet. Absent means unknown.
 */
export interface SessionTiming {
  /**
   * 'hour' when the learner picked the day and hour afterwards, so the time is
   * approximate. Absent when logged live: the time the log was opened.
   */
  readonly timePrecision?: 'hour';
  /** How long the sitting took, in whole minutes, when the learner gave it. */
  readonly durationMinutes?: number;
}

/** The model's estimate just before a review, kept for calibration. */
export interface Prediction {
  readonly modelVersion: string;
  /** Word-weighted strength of each surah's recited part; null where nothing was assessed yet. */
  readonly bySurah: readonly { readonly surah: number; readonly strength: number | null }[];
}

export interface LegacyReviewLogged extends EventBase, ReviewContent {
  readonly type: 'review.logged';
  readonly recitedAt: Timestamp;
  readonly mode: ReviewMode;
  readonly referenceBundleId: string;
  readonly inputVersion: typeof INPUT_VERSION;
  readonly prediction: Prediction | null;
}

export interface SessionReviewLogged extends EventBase, SessionReviewContent, SessionTiming {
  readonly type: 'review.logged';
  readonly recitedAt: Timestamp;
  /** Session logs infer their evidence from repetition and spacing. */
  readonly mode?: never;
  readonly referenceBundleId: string;
  readonly inputVersion: typeof SESSION_INPUT_VERSION;
  readonly prediction: Prediction;
}

/** A sitting read from the mushaf. `recitations` on each passage is the times it was read. */
export interface ReadingReviewLogged extends EventBase, SessionTiming {
  readonly type: 'review.logged';
  /** When it was read; named like the other reviews' so sorting and edits stay shared. */
  readonly recitedAt: Timestamp;
  readonly passages: readonly RecitedPassage[];
  readonly mistakes?: never;
  readonly mode?: never;
  readonly referenceBundleId: string;
  readonly inputVersion: typeof READING_INPUT_VERSION;
  /** A reading measures nothing, so there is nothing to predict. */
  readonly prediction: null;
}

export type ReviewLogged = LegacyReviewLogged | SessionReviewLogged | ReadingReviewLogged;

/**
 * Passages and mistakes change together. Edits retain the target input version:
 * legacy passages have no recitation counts; session passages all require them.
 */
export type ReviewChanges = {
  readonly recitedAt?: Timestamp;
  readonly mode?: ReviewMode;
  /** Session reviews only; null clears it back to unknown. */
  readonly timePrecision?: 'hour' | null;
  readonly durationMinutes?: number | null;
} & (
  | { readonly passages?: never; readonly mistakes?: never }
  | ReviewContent
  | SessionReviewContent
  | { readonly passages: readonly RecitedPassage[]; readonly mistakes?: never }
);

export interface ReviewEdited extends EventBase {
  readonly type: 'review.edited';
  readonly targetId: string;
  /**
   * Set on edits to a reading, and only there: it tells them apart without the
   * target, and an older build keeps them unreplayed, like the reading itself.
   */
  readonly inputVersion?: typeof READING_INPUT_VERSION;
  readonly changes: ReviewChanges;
}

export interface ReviewDeleted extends EventBase {
  readonly type: 'review.deleted';
  readonly targetId: string;
}

export interface CoverageChanged extends EventBase {
  readonly type: 'coverage.added' | 'coverage.removed';
  readonly ranges: readonly AyahRange[];
  readonly referenceBundleId: string;
}

/** An ayah bookmarked in the Mushaf, or its bookmark removed. */
export interface BookmarkChanged extends EventBase {
  readonly type: 'bookmark.set' | 'bookmark.removed';
  readonly ordinal: number;
}

/**
 * A surah's understanding test taken: what was asked (the quiz's
 * version, the content it was drawn from and its seed) and how it went. It
 * never touches memory, coverage or scheduling; a pass earns the pearl.
 */
export interface UnderstandingAttempted extends EventBase {
  readonly type: 'understanding.attempted';
  readonly surah: number;
  readonly quizVersion: number;
  readonly contentVersion: string;
  readonly seed: number;
  readonly score: number;
  readonly total: number;
  readonly passed: boolean;
}

/**
 * A sitting read in the Mushaf: when it started and ended, in ms, the pages read as merged ayah
 * ordinals, and its minutes. It feeds the reader's statistics (the khatma, reading goals, «في
 * المصحف» in the history) and is never a review: replay passes over it.
 */
export interface ReadingRecorded extends EventBase {
  readonly type: 'reading.recorded';
  readonly startedAt: number;
  readonly endedAt: number;
  readonly spans: readonly Span[];
  readonly minutes: number;
}

/**
 * The learner's settings that follow them to another phone (docs/decisions.md#release), saved when
 * one changes; the latest wins. The engine never reads them: storage/preferences checks every field
 * when a snapshot is applied.
 */
export interface SettingsSnapshot extends EventBase {
  readonly type: 'settings.snapshot';
  readonly settings: Readonly<Record<string, unknown>>;
}

/** What a goal asks for: to memorize, review or read a range. */
export type GoalKind = 'memorize' | 'review' | 'read';
export const GOAL_KINDS: readonly GoalKind[] = ['memorize', 'review', 'read'];

/**
 * What a goal counts in: juz, hizb, rub' (a quarter of the hizb), page, surah or ayah, by the range
 * they cover; or minutes, by the sittings' lengths.
 */
export type GoalUnit = 'juz' | 'hizb' | 'rub' | 'page' | 'surah' | 'ayah' | 'minute';
export const GOAL_UNITS: readonly GoalUnit[] = [
  'juz',
  'hizb',
  'rub',
  'page',
  'surah',
  'ayah',
  'minute',
];

/**
 * How often a goal that repeats asks its amount: every day, every week (from Saturday), or every
 * month of the reader's calendar.
 */
export type GoalPeriod = 'day' | 'week' | 'month';
export const GOAL_PERIODS: readonly GoalPeriod[] = ['day', 'week', 'month'];

/**
 * A goal set, or changed (the same `goalId` again): to memorize, review from memory or read from
 * the mushaf a portion of a range, on a schedule. The portion is all of the range, an `amount` of
 * its `unit`, or any amount (`any`); the schedule is by a last day (`by`, perhaps from a first), or
 * every `every` period. Any amount only repeats. Goals never change the daily portion or the
 * schedule.
 */
export interface GoalSet extends EventBase {
  readonly type: 'goal.set';
  readonly goalId: string;
  readonly kind: GoalKind;
  readonly ranges: readonly AyahRange[];
  /**
   * The last day, as the learner's calendar date: YYYY-MM-DD; for a goal that repeats, the day it
   * stops, absent when it never does.
   */
  readonly by?: string;
  /**
   * The first day, for a goal that starts later than it was set (a goal between two dates, or one
   * that repeats through Ramadan), YYYY-MM-DD; absent: it starts when set.
   */
  readonly from?: string;
  /**
   * What the goal counts in; absent (goals of the first builds): ayat. For all of a range, the unit
   * its progress is shown in.
   */
  readonly unit?: GoalUnit;
  /** How many of `unit` it asks: by its last day, or in each period. Absent: all of the range. */
  readonly amount?: number;
  /** Any amount of the range counts (a goal that repeats). */
  readonly any?: true;
  /**
   * A goal that repeats: every day, week or month, from a first day (`from`) when it starts later,
   * until a last day (`by`) when it stops on one («جزء كل يوم من ١ رمضان إلى ٢٩ رمضان»).
   */
  readonly every?: GoalPeriod;
  /**
   * How many of `every` make one period; absent: one.
   */
  readonly everyCount?: number;
  /** The first form of a goal that repeats, every day (early builds): read as `amount`. */
  readonly daily?: number;
  /** The name the reader gave it, if any. */
  readonly name?: string;
  readonly referenceBundleId: string;
}

/** The longest name a goal takes. */
export const GOAL_NAME_MAX = 40;

export interface GoalRemoved extends EventBase {
  readonly type: 'goal.removed';
  readonly goalId: string;
}

export type AppEvent =
  | ReviewLogged
  | ReviewEdited
  | ReviewDeleted
  | CoverageChanged
  | BookmarkChanged
  | UnderstandingAttempted
  | GoalSet
  | GoalRemoved
  | ReadingRecorded
  | SettingsSnapshot;

/**
 * An event a newer build wrote: a kind, envelope version or input version this
 * one does not replay. It is stored, exported and merged untouched, so the
 * build that understands it finds it whole. A new shape must therefore always
 * come with a new `type`, `v` or `inputVersion`, never inside a known one.
 */
export interface FutureEvent {
  readonly id: string;
  readonly type: string;
  readonly recordedAt: Timestamp;
  readonly [field: string]: unknown;
}

/** The log as storage holds it: what this build replays, and what it only keeps. */
export interface EventLog {
  readonly events: AppEvent[];
  readonly future: FutureEvent[];
}

export class EventError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EventError';
  }
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new EventError(message);
}

const ID = /^[A-Za-z0-9][A-Za-z0-9:_-]{0,99}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function checkId(value: unknown, field: string): void {
  check(typeof value === 'string' && ID.test(value), `Invalid ${field}`);
}

function checkTime(value: unknown, field: string): number {
  try {
    return parseTimestamp(value);
  } catch {
    throw new EventError(`Invalid ${field}`);
  }
}

const GOAL_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A time in ms since 1970, or a count of minutes: finite and not negative. */
const isMs = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** The longest settings snapshot, as JSON: a few hundred characters in practice. */
const MAX_SETTINGS_LENGTH = 16_384;

/** Disjoint stretches one sitting may hold: at most a mushaf's pages, each on its own. */
const MAX_READ_SPANS = 604;

const isOrdinalSpan = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.from === 'number' &&
  typeof value.to === 'number' &&
  isOrdinal(value.from) &&
  isOrdinal(value.to) &&
  value.from <= value.to;

function checkGoalId(value: unknown): void {
  check(typeof value === 'string' && value.length > 0 && value.length <= 64, 'Invalid goal id');
}

function checkRange(value: unknown): void {
  check(
    isRecord(value) && typeof value.start === 'string' && typeof value.end === 'string',
    'Invalid range',
  );
  try {
    spanOf(value as unknown as AyahRange);
  } catch {
    throw new EventError(
      `Range outside the reference: ${String(value.start)}–${String(value.end)}`,
    );
  }
}

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 9999;

const isSurah = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= SURAH_COUNT;

/** Whole minutes, at most a day. */
const isDuration = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 1440;

function checkTiming(value: Record<string, unknown>): void {
  if ('timePrecision' in value) check(value.timePrecision === 'hour', 'Invalid time precision');
  if ('durationMinutes' in value) check(isDuration(value.durationMinutes), 'Invalid duration');
}

/** Passages are valid ranges, and mistakes name exactly the surahs they touch, in order. */
function checkContent(passages: unknown, mistakes: unknown): void {
  check(
    Array.isArray(passages) && passages.length > 0 && passages.length <= MAX_PASSAGES,
    'Invalid passages',
  );
  passages.forEach(checkRange);
  check(
    Array.isArray(mistakes) &&
      mistakes.every((entry) => isRecord(entry) && isSurah(entry.surah) && isCount(entry.count)),
    'Invalid mistakes',
  );
  const touched = surahParts((passages as AyahRange[]).map(spanOf)).map((part) => part.surahId);
  const counted = (mistakes as SurahMistakes[]).map((entry) => entry.surah);
  check(
    touched.length === counted.length && touched.every((surah, i) => surah === counted[i]),
    'Mistakes must list each surah the passages touch, in order',
  );
}

function hasRecitations(passages: readonly AyahRange[]): boolean {
  return passages.some((passage) => 'recitations' in passage);
}

function checkLegacyContent(passages: unknown, mistakes: unknown): void {
  checkContent(passages, mistakes);
  check(!hasRecitations(passages as AyahRange[]), 'Legacy passages cannot have recitation counts');
}

function checkSessionContent(passages: unknown, mistakes: unknown): void {
  checkContent(passages, mistakes);
  check(
    (passages as Record<string, unknown>[]).every(
      (passage) => isCount(passage.recitations) && passage.recitations >= 1,
    ),
    'Each session passage requires a recitation count from 1 to 9999',
  );
}

/** Passages read from the mushaf: valid ranges, each read at least once. */
function checkReadPassages(passages: unknown): void {
  check(
    Array.isArray(passages) && passages.length > 0 && passages.length <= MAX_PASSAGES,
    'Invalid passages',
  );
  passages.forEach(checkRange);
  check(
    (passages as Record<string, unknown>[]).every(
      (passage) => isCount(passage.recitations) && passage.recitations >= 1,
    ),
    'Each passage read requires a count from 1 to 9999',
  );
}

/** Checks reading content built by the interface before it becomes an event. */
export function validateReadPassages(
  passages: readonly RecitedPassage[],
): readonly RecitedPassage[] {
  checkReadPassages(passages);
  return passages;
}

/** Checks legacy first-attempt content before it becomes an event. */
export function validateReviewContent(content: ReviewContent): ReviewContent {
  checkLegacyContent(content.passages, content.mistakes);
  return content;
}

/** Checks total-session content built by the interface before it becomes an event. */
export function validateSessionReviewContent(content: SessionReviewContent): SessionReviewContent {
  checkSessionContent(content.passages, content.mistakes);
  return content;
}

const checkMode = (value: unknown) =>
  check(value === 'assessment' || value === 'practice', 'Invalid mode');
const checkBundle = (value: unknown) =>
  check(value === REFERENCE_BUNDLE_ID, `Unknown reference bundle: ${String(value)}`);

function checkPrediction(value: unknown): void {
  if (value === null) return;
  check(
    isRecord(value) &&
      typeof value.modelVersion === 'string' &&
      Array.isArray(value.bySurah) &&
      value.bySurah.every(
        (entry: unknown) =>
          isRecord(entry) &&
          isSurah(entry.surah) &&
          (entry.strength === null ||
            (typeof entry.strength === 'number' && entry.strength >= 0 && entry.strength <= 100)),
      ),
    'Invalid prediction',
  );
}

const EDITABLE = new Set([
  'recitedAt',
  'mode',
  'passages',
  'mistakes',
  'timePrecision',
  'durationMinutes',
]);
const READING_EDITABLE = new Set(['recitedAt', 'passages', 'timePrecision', 'durationMinutes']);

/** The optional timing fields of a session review: an edit sets them or, with null, clears them. */
export const TIMING_KEYS = ['timePrecision', 'durationMinutes'] as const;

const TYPES: ReadonlySet<unknown> = new Set([
  'review.logged',
  'review.edited',
  'review.deleted',
  'coverage.added',
  'coverage.removed',
  'bookmark.set',
  'bookmark.removed',
  'understanding.attempted',
  'goal.set',
  'goal.removed',
  'reading.recorded',
  'settings.snapshot',
]);
const INPUT_VERSIONS: ReadonlySet<string> = new Set([
  INPUT_VERSION,
  SESSION_INPUT_VERSION,
  READING_INPUT_VERSION,
]);
const TYPE = /^[a-z][a-z0-9._-]{0,63}$/;

/**
 * Whether a newer build wrote this event (see FutureEvent). Throws when even its
 * envelope is unsound, since such an entry cannot be kept safely. Anything this
 * build does replay still goes through validateEvent.
 */
export function isFutureEvent(value: unknown): value is FutureEvent {
  check(isRecord(value), 'Event must be an object');
  checkId(value.id, 'id');
  checkTime(value.recordedAt, 'recordedAt');
  check(Number.isInteger(value.v) && (value.v as number) >= 1, 'Unsupported event version');
  check(typeof value.type === 'string' && TYPE.test(value.type), 'Invalid event type');
  return (
    value.v !== 1 ||
    !TYPES.has(value.type) ||
    (typeof value.inputVersion === 'string' && !INPUT_VERSIONS.has(value.inputVersion))
  );
}

/** Validates untrusted input (storage, backups, sync) and returns it typed. */
export function validateEvent(value: unknown): AppEvent {
  check(isRecord(value), 'Event must be an object');
  checkId(value.id, 'id');
  check(value.v === 1, 'Unsupported event version');
  const recordedAt = checkTime(value.recordedAt, 'recordedAt');

  switch (value.type) {
    case 'review.logged': {
      const recitedAt = checkTime(value.recitedAt, 'recitedAt');
      check(recitedAt <= recordedAt + SKEW_MS, 'Recitation cannot be after it was recorded');
      checkBundle(value.referenceBundleId);
      if (value.inputVersion === INPUT_VERSION) {
        checkLegacyContent(value.passages, value.mistakes);
        checkMode(value.mode);
      } else if (value.inputVersion === SESSION_INPUT_VERSION) {
        checkSessionContent(value.passages, value.mistakes);
        checkTiming(value);
        check(!('mode' in value), 'Session reviews cannot have a mode');
        check(value.prediction !== null, 'Session reviews require a prediction');
      } else if (value.inputVersion === READING_INPUT_VERSION) {
        checkReadPassages(value.passages);
        check(!('mistakes' in value), 'Readings have no mistakes');
        check(!('mode' in value), 'Readings have no mode');
        check(value.prediction === null, 'Readings have no prediction');
        checkTiming(value);
      } else {
        throw new EventError('Unknown input version');
      }
      checkPrediction(value.prediction);
      break;
    }
    case 'review.edited': {
      checkId(value.targetId, 'targetId');
      const reading = 'inputVersion' in value;
      if (reading) check(value.inputVersion === READING_INPUT_VERSION, 'Unknown input version');
      const changes = value.changes;
      check(isRecord(changes), 'Invalid changes');
      const keys = Object.keys(changes);
      check(keys.length > 0, 'Edit has no changes');
      const editable = reading ? READING_EDITABLE : EDITABLE;
      for (const key of keys) check(editable.has(key), `Unknown change: ${key}`);
      if ('recitedAt' in changes) {
        const recitedAt = checkTime(changes.recitedAt, 'recitedAt');
        check(recitedAt <= recordedAt + SKEW_MS, 'Recitation cannot be after it was recorded');
      }
      if ('mode' in changes) checkMode(changes.mode);
      if ('timePrecision' in changes && changes.timePrecision !== null) {
        check(changes.timePrecision === 'hour', 'Invalid time precision');
      }
      if ('durationMinutes' in changes && changes.durationMinutes !== null) {
        check(isDuration(changes.durationMinutes), 'Invalid duration');
      }
      if (reading) {
        if ('passages' in changes) checkReadPassages(changes.passages);
      } else if ('passages' in changes || 'mistakes' in changes) {
        checkContent(changes.passages, changes.mistakes);
        if (hasRecitations(changes.passages as AyahRange[])) {
          checkSessionContent(changes.passages, changes.mistakes);
          check(!('mode' in changes), 'Session review edits cannot have a mode');
        }
        // A content-free edit cannot identify its target's input version here.
        // Replay also checks changes against the logged target before applying them.
      }
      break;
    }
    case 'review.deleted':
      checkId(value.targetId, 'targetId');
      break;
    case 'coverage.added':
    case 'coverage.removed':
      check(
        Array.isArray(value.ranges) && value.ranges.length > 0 && value.ranges.length <= 2000,
        'Invalid ranges',
      );
      value.ranges.forEach(checkRange);
      checkBundle(value.referenceBundleId);
      break;
    case 'goal.set':
      checkGoalId(value.goalId);
      check(GOAL_KINDS.includes(value.kind as GoalKind), 'Invalid goal kind');
      check(
        Array.isArray(value.ranges) && value.ranges.length > 0 && value.ranges.length <= 100,
        'Invalid ranges',
      );
      value.ranges.forEach(checkRange);
      const amountOk = (amount: unknown) =>
        typeof amount === 'number' && Number.isFinite(amount) && amount > 0 && amount <= 10_000;
      const legacy = value.daily !== undefined;
      check(
        // The first builds' form stands alone: an amount every day.
        (legacy
          ? amountOk(value.daily) &&
            value.amount === undefined &&
            value.every === undefined &&
            value.any === undefined
          : true) &&
          (value.amount === undefined || amountOk(value.amount)) &&
          (value.any === undefined || (value.any === true && value.amount === undefined)),
        'Invalid goal amount',
      );
      check(
        value.every === undefined || GOAL_PERIODS.includes(value.every as GoalPeriod),
        'Invalid goal period',
      );
      check(
        value.everyCount === undefined ||
          (value.every !== undefined &&
            Number.isInteger(value.everyCount) &&
            (value.everyCount as number) >= 1 &&
            (value.everyCount as number) <= 1000),
        'Invalid goal period',
      );
      const repeats = value.every !== undefined || legacy;
      // Any amount only repeats; minutes are only ever an amount.
      check(value.any === undefined || repeats, 'Invalid goal amount');
      check(value.unit !== 'minute' || value.amount !== undefined, 'Invalid goal unit');
      // A goal with a last day has one; a goal that repeats may stop on one.
      check(
        value.by === undefined
          ? repeats
          : typeof value.by === 'string' &&
              GOAL_DAY.test(value.by) &&
              !Number.isNaN(Date.parse(value.by)),
        'Invalid goal day',
      );
      check(
        value.from === undefined ||
          (typeof value.from === 'string' &&
            GOAL_DAY.test(value.from) &&
            !Number.isNaN(Date.parse(value.from)) &&
            // Not after the last day; a goal that repeats may have a first day alone.
            (typeof value.by === 'string' ? value.from <= value.by : repeats)),
        'Invalid goal start',
      );
      check(
        value.name === undefined ||
          (typeof value.name === 'string' &&
            value.name.trim().length > 0 &&
            value.name.length <= GOAL_NAME_MAX),
        'Invalid goal name',
      );
      check(
        value.unit === undefined || GOAL_UNITS.includes(value.unit as GoalUnit),
        'Invalid goal unit',
      );
      checkBundle(value.referenceBundleId);
      break;
    case 'goal.removed':
      checkGoalId(value.goalId);
      break;
    case 'bookmark.set':
    case 'bookmark.removed':
      check(
        typeof value.ordinal === 'number' && isOrdinal(value.ordinal),
        'Invalid bookmarked ayah',
      );
      break;
    case 'understanding.attempted':
      check(isSurah(value.surah), 'Invalid surah');
      check(
        Number.isInteger(value.quizVersion) && (value.quizVersion as number) >= 1,
        'Invalid quiz version',
      );
      check(
        typeof value.contentVersion === 'string' &&
          value.contentVersion.length > 0 &&
          value.contentVersion.length <= 64,
        'Invalid content version',
      );
      check(
        Number.isInteger(value.seed) &&
          (value.seed as number) >= 0 &&
          (value.seed as number) <= 0xffffffff,
        'Invalid seed',
      );
      check(
        Number.isInteger(value.total) &&
          (value.total as number) >= 1 &&
          (value.total as number) <= 50,
        'Invalid total',
      );
      check(
        Number.isInteger(value.score) &&
          (value.score as number) >= 0 &&
          (value.score as number) <= (value.total as number),
        'Invalid score',
      );
      check(typeof value.passed === 'boolean', 'Invalid result');
      break;
    case 'reading.recorded':
      check(
        isMs(value.startedAt) && isMs(value.endedAt) && value.endedAt >= value.startedAt,
        'Invalid sitting time',
      );
      check(isMs(value.minutes), 'Invalid minutes');
      check(
        Array.isArray(value.spans) &&
          value.spans.length > 0 &&
          value.spans.length <= MAX_READ_SPANS &&
          value.spans.every(isOrdinalSpan),
        'Invalid pages read',
      );
      break;
    case 'settings.snapshot':
      check(
        isRecord(value.settings) && JSON.stringify(value.settings).length <= MAX_SETTINGS_LENGTH,
        'Invalid settings',
      );
      break;
    default:
      throw new EventError(`Unknown event type: ${String(value.type)}`);
  }
  return value as unknown as AppEvent;
}
