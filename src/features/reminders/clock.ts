// A time of day, in minutes after midnight, as a 12-hour clock's parts. Pure;
// the words around them (the period, the digits) are the interface's.

export const STEP_MINUTES = 15;
export const LAST_STEP = (24 * 60) / STEP_MINUTES - 1;

export interface ClockParts {
  /** 1–12. */
  readonly hour: number;
  /** 0–59. */
  readonly minute: number;
  readonly pm: boolean;
}

export function clockParts(minutes: number): ClockParts {
  const hour24 = Math.floor(minutes / 60);
  return { hour: hour24 % 12 || 12, minute: minutes % 60, pm: hour24 >= 12 };
}

/** The time a number of steps after midnight, clamped to the day. */
export function timeOfStep(step: number): number {
  return Math.min(LAST_STEP, Math.max(0, Math.round(step))) * STEP_MINUTES;
}
