/**
 * Flavor text — spec §11. The app's voice: growling, theatrical, metal.
 */

export const FLAVOR = {
  startWorkout: 'Descend into the Raid Pit',
  restTimer: 'Recover your cursed flesh',
  prHit: 'A SOUL HAS BEEN CLAIMED. NEW RECORD.',
  workoutComplete: 'The raid is done. The iron is sated.',
  calorieGoal: 'Your feast has pleased the Blood God.',
  streakBroken: 'The flame dies. The abyss remembers.',
  weightLogged: 'The scales remember your mass.',
  mealLogged: 'Flesh consumed. Power claimed.',
  questComplete: 'The contract is sealed. Blood paid.',
  achievement: 'A trophy of the damned is yours.',
} as const;

/** Spec §11 — weak muscle warning. */
export function weakMuscleWarning(muscleName: string, title: string): string {
  return `Your ${muscleName} rot in filth. The ${title} must ascend.`;
}

/** Rotating taunts shown on the dashboard for empty/neglected days. */
export const IDLE_TAUNTS = [
  'The iron grows cold. It does not forgive.',
  'Your enemies train while you rot.',
  'Every skipped day is a debt the abyss collects.',
  'The Pit is silent. It waits for your offering.',
  'Weakness is a choice you keep making.',
] as const;

export function tauntForDay(seed: number): string {
  const len = IDLE_TAUNTS.length;
  const idx = ((Math.trunc(seed) % len) + len) % len;
  return IDLE_TAUNTS[idx];
}

/** Greeting by hour — sets the tone on the Lair screen. */
export function ritualGreeting(hour: number): string {
  if (hour < 5) return 'The witching hour. Why do you still wake?';
  if (hour < 12) return 'Dawn breaks. Sharpen your teeth.';
  if (hour < 18) return 'The sun climbs. So must your numbers.';
  if (hour < 22) return 'Night falls. The Pit opens.';
  return 'Late. The abyss is listening.';
}