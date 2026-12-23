// Every tunable number of the memory model lives here, versioned together.
// They began as a prototype's values and were tuned on synthetic learners
// (npm run simulate, docs/engine.md). Transparent engineering assumptions, not
// calibrated constants. Changing any value after release requires a new
// MODEL_VERSION.

export const MODEL_VERSION = 'fouadi-strength-v5';

export interface ModelParams {
  /** H0 — half-life in days given by a first assessment. */
  readonly initialHalfLife: number;
  /** Hmin / Hmax — bounds on the half-life, in days. */
  readonly minHalfLife: number;
  readonly maxHalfLife: number;
  /** d_half — mistakes per 100 words at which observation quality halves. */
  readonly densityHalf: number;
  /** a — how strongly a successful, spaced assessment lengthens the half-life. */
  readonly growth: number;
  /** b — how strongly mistakes shorten the half-life. */
  readonly penalty: number;
  /** The score ceiling starts at 100 − ceilingGap and approaches 100 with evidence. */
  readonly ceilingGap: number;
}

export interface ScheduleParams {
  /** T — a passage is due once its strength falls to this value. */
  readonly dueThreshold: number;
  /**
   * The learner's review cycle: every memorized passage comes up at least this
   * often, however strong. A personal preference, not a rule; set in Settings.
   */
  readonly maxIntervalDays: number;
  /** Minimum hours after an assessment before the passage is suggested again. */
  readonly minGapHours: number;
  /** Below this half-life (days) a passage is still consolidating. */
  readonly consolidationHalfLife: number;
}

export const DEFAULT_MODEL: ModelParams = {
  initialHalfLife: 3,
  minHalfLife: 0.25,
  maxHalfLife: 180,
  // The prototype had 5 and 1.2. Softened so occasional slips slow progress
  // without trapping a passage in daily review.
  densityHalf: 10,
  growth: 0.8,
  penalty: 0.6,
  ceilingGap: 5,
};

export const DEFAULT_SCHEDULE: ScheduleParams = {
  dueThreshold: 75,
  // Memorization is never "finished": it always comes back for review. Default
  // cycle; the learner's own preference replaces it at runtime.
  maxIntervalDays: 30,
  minGapHours: 12,
  consolidationHalfLife: 7,
};
