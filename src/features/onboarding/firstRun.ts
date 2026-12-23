// Whether the welcome comes first. A first run has no history and has not been
// through it; someone who already has history (a restored backup, an earlier
// version) has no need of it. Pure.

export function needsOnboarding(onboarded: boolean, eventCount: number): boolean {
  return !onboarded && eventCount === 0;
}
