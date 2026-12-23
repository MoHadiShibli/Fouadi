// How a recitation is repeated for memorization. Simply: each ayah so many times, then the whole
// passage so many times; one and one is the passage once. Or, as its own advanced choice,
// Incremental: start with a few ayat and add more until the whole passage, each segment repeated; a
// new part can be heard alone before it joins, and a segment can be kept no longer than so many
// ayat, sliding forward, with the whole passage played at the end. No pause between repetitions.
// Pure: the player only walks the steps, and the panel shows what they add up to, timed by the
// reciter's own ayah timings.

/** The speeds offered. */
export const SPEEDS = [0.75, 1, 1.25] as const;

export interface RepeatSettings {
  /** How often each ayah plays, on its own, before the next (1: not repeated alone). */
  readonly each: number;
  /** How often the whole passage plays after (0: not, unless nothing else plays). */
  readonly passage: number;
  /** The advanced way instead of the two numbers. */
  readonly incremental: boolean;
  /** Incremental: how often each segment plays. */
  readonly times: number;
  /** Incremental: the ayat the first segment holds. */
  readonly start: number;
  /** Incremental: the ayat added each time. */
  readonly add: number;
  /** Incremental: how often a new part is heard alone before it joins (0: never). */
  readonly alone: number;
  /** Incremental: the longest segment, in ayat; null lets it grow to the whole passage. */
  readonly longest: number | null;
  /** One of SPEEDS. */
  readonly speed: number;
}

export const DEFAULT_REPEAT: RepeatSettings = {
  each: 1,
  passage: 1,
  incremental: false,
  times: 3,
  start: 3,
  add: 1,
  alone: 0,
  longest: null,
  speed: 1,
};

/**
 * Settings as kept on the device, read field by field: what is unknown or out of range takes the
 * default. Settings kept before the two numbers (a "way": once, the range, each ayah, incremental)
 * read as their equal, and what is no longer offered is dropped (the pause after each repetition,
 * since removed).
 */
export function settingsOf(saved: unknown): RepeatSettings {
  const value = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<
    string,
    unknown
  >;
  const whole = (key: keyof RepeatSettings, least: number) => {
    const n = value[key];
    return typeof n === 'number' && Number.isInteger(n) && n >= least
      ? n
      : (DEFAULT_REPEAT[key] as number);
  };
  const longest = value.longest;
  const read: RepeatSettings = {
    each: whole('each', 1),
    passage: whole('passage', 0),
    incremental: value.incremental === true,
    times: whole('times', 1),
    start: whole('start', 1),
    add: whole('add', 1),
    alone: whole('alone', 0),
    longest:
      typeof longest === 'number' && Number.isInteger(longest) && longest >= 1 ? longest : null,
    speed: (SPEEDS as readonly number[]).includes(value.speed as number)
      ? (value.speed as number)
      : DEFAULT_REPEAT.speed,
  };
  switch (value.way) {
    case 'once':
      return { ...read, each: 1, passage: 1, incremental: false };
    case 'range':
      return { ...read, each: 1, passage: read.times, incremental: false };
    case 'each':
      return { ...read, each: read.times, passage: 0, incremental: false };
    case 'incremental':
      return { ...read, incremental: true };
    default:
      return read;
  }
}

/** Ayat as mushaf ordinals (0 = 1:1), both ends included. */
export interface AyahSpan {
  readonly from: number;
  readonly to: number;
}

export interface RepeatStep extends AyahSpan {
  readonly times: number;
  /** A new part heard alone before it joins the segment. */
  readonly alone: boolean;
}

/** A whole number of at least `least`. */
const count = (value: number, least: number) =>
  Number.isFinite(value) ? Math.max(least, Math.floor(value)) : least;

/** The steps that play `range` as `settings` ask, in order. */
export function planSteps(range: AyahSpan, settings: RepeatSettings): RepeatStep[] {
  const { from, to } = range;
  if (to < from) return [];
  if (settings.incremental) return incrementalSteps(range, settings);
  const each = count(settings.each, 1);
  const passage = count(settings.passage, 0);
  const steps: RepeatStep[] =
    each > 1
      ? Array.from({ length: to - from + 1 }, (_, i) => ({
          from: from + i,
          to: from + i,
          times: each,
          alone: false,
        }))
      : [];
  // With nothing repeated alone, the passage plays at least once.
  const whole = each > 1 ? passage : Math.max(passage, 1);
  if (whole > 0) steps.push({ from, to, times: whole, alone: false });
  return steps;
}

function incrementalSteps(range: AyahSpan, settings: RepeatSettings): RepeatStep[] {
  const { from, to } = range;
  const times = count(settings.times, 1);
  const longest = settings.longest === null ? Infinity : count(settings.longest, 1);
  const add = count(settings.add, 1);
  const alone = count(settings.alone, 0);
  let end = from + Math.min(count(settings.start, 1), longest, to - from + 1) - 1;
  const steps: RepeatStep[] = [{ from, to: end, times, alone: false }];
  while (end < to) {
    const added = { from: end + 1, to: Math.min(end + add, to) };
    if (alone > 0) steps.push({ ...added, times: alone, alone: true });
    end = added.to;
    steps.push({ from: Math.max(from, end - longest + 1), to: end, times, alone: false });
  }
  // A segment that slid away from the start: the whole passage ties it together at the end.
  if (steps.at(-1)!.from > from) steps.push({ from, to, times, alone: false });
  return steps;
}

/** What the steps add up to, for the plain line under the numbers: how many playings in all. */
export function repeatSummary(steps: readonly RepeatStep[]): { plays: number } {
  return { plays: steps.reduce((sum, step) => sum + step.times, 0) };
}

export interface Timings {
  /** How long an ayah's recitation lasts, in milliseconds. */
  readonly durationOf: (ordinal: number) => number;
  /** What plays before the ayah, in milliseconds: the basmala before a surah's first, else 0. */
  readonly before: (ordinal: number) => number;
}

/** One playing of `span` at the chosen speed, in milliseconds. */
export function playTime(span: AyahSpan, settings: RepeatSettings, timings: Timings): number {
  let ms = 0;
  for (let ordinal = span.from; ordinal <= span.to; ordinal += 1)
    ms += timings.before(ordinal) + timings.durationOf(ordinal);
  return ms / settings.speed;
}

/** How long the whole plan takes, in milliseconds. */
export function planTime(
  steps: readonly RepeatStep[],
  settings: RepeatSettings,
  timings: Timings,
): number {
  return steps.reduce((sum, step) => sum + step.times * playTime(step, settings, timings), 0);
}

/** Where a long plan was left: the step, and the repetition of it, both from 0. */
export interface RepeatPosition {
  readonly step: number;
  readonly repetition: number;
}

/** The repetition after `position`, or null when the plan is done. */
export function nextPosition(
  steps: readonly RepeatStep[],
  position: RepeatPosition,
): RepeatPosition | null {
  const step = steps[position.step];
  if (!step) return null;
  if (position.repetition + 1 < step.times)
    return { step: position.step, repetition: position.repetition + 1 };
  return position.step + 1 < steps.length ? { step: position.step + 1, repetition: 0 } : null;
}
