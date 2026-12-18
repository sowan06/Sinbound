/**
 * Gamification domain constants — spec §4.
 * Pure data + lookup helpers, no React.
 */

export const MAIN_LEVEL_TITLES = [
  'Roadkill',
  'Carrion',
  'Headbanger',
  'Mosher',
  'Shredder',
  'Warmonger',
  'Deathbringer',
  'Doom Herald',
  'Blood God',
  'Eternal Tormentor',
] as const;

export const MUSCLE_LEVEL_TITLES = [
  'Maggotborn',
  'Imp',
  'Wretch',
  'Ghoul',
  'Fiend',
  'Abomination',
  'Soulflayer',
  'Blood Lord',
  'Archfiend',
  'Eldritch Tyrant',
] as const;

export const ACTIVITY_RANKS = [
  'Damned',
  'Acolyte',
  'Cultist',
  'Ritualist',
  'Blood Priest',
  'High Inquisitor',
  'Grand Harbinger',
] as const;

export const XP_REWARDS = {
  workout_complete: 50,
  meal_logged: 10,
  calorie_goal: 20,
  protein_goal: 20,
  weight_logged: 10,
  new_pr: 30,
  streak_7day: 50,
  quest_complete: 30,
} as const;

export type XpSource = keyof typeof XP_REWARDS;

/** Total XP required to reach a given character level (1-indexed, compounding). */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  // Quadratic-ish curve: each level costs progressively more.
  return Math.round(250 * Math.pow(level - 1, 1.5));
}

/** Resolve a character level (1..10) from cumulative XP. */
export function levelFromXp(totalXp: number): number {
  let level = 1;
  while (level < 10 && totalXp >= xpForLevel(level + 1)) level++;
  return level;
}

export function mainTitleForLevel(level: number): string {
  const idx = clampIndex(level - 1, MAIN_LEVEL_TITLES.length);
  return MAIN_LEVEL_TITLES[idx];
}

export function muscleTitleForLevel(level: number): string {
  const idx = clampIndex(level - 1, MUSCLE_LEVEL_TITLES.length);
  return MUSCLE_LEVEL_TITLES[idx];
}

export function activityRankForTier(tier: number): string {
  return ACTIVITY_RANKS[clampIndex(tier, ACTIVITY_RANKS.length)];
}

/** Spec §4 tiers by cumulative activity XP. */
export const ACTIVITY_TIER_THRESHOLDS = [0, 500, 1500, 3500, 7000, 12000, 20000] as const;

export function activityTierFromXp(activityXp: number): number {
  let tier = 0;
  for (let i = 0; i < ACTIVITY_TIER_THRESHOLDS.length; i++) {
    if (activityXp >= ACTIVITY_TIER_THRESHOLDS[i]) tier = i;
  }
  return tier;
}

function clampIndex(i: number, len: number): number {
  return Math.max(0, Math.min(len - 1, i));
}

/** Progressive XP bar within the current level. */
export function xpProgress(totalXp: number): {
  level: number;
  intoLevel: number;
  levelSpan: number;
  ratio: number;
} {
  const level = levelFromXp(totalXp);
  const floor = xpForLevel(level);
  const ceiling = level >= 10 ? floor : xpForLevel(level + 1);
  const span = Math.max(1, ceiling - floor);
  const into = Math.max(0, totalXp - floor);
  return {
    level,
    intoLevel: into,
    levelSpan: span,
    ratio: level >= 10 ? 1 : Math.min(1, into / span),
  };
}
