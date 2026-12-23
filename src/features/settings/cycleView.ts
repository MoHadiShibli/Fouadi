// What a review cycle asks of the learner, so the setting shows its own
// consequence before it applies. Amounts are in the portion's unit. Pure.

export interface CycleEffect {
  /** How much to review each day to bring everything round once per cycle. */
  readonly perDay: number;
  /** Whether the learner's daily portion covers that. */
  readonly enough: boolean;
}

export function cycleEffect(memorized: number, cycleDays: number, portion: number): CycleEffect {
  const perDay = cycleDays > 0 ? memorized / cycleDays : 0;
  // A tenth either way is within what a learner can tell.
  return { perDay, enough: portion + 0.1 >= perDay };
}
