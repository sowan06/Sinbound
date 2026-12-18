/**
 * Fitness science — TDEE, macro splitting, 1RM estimation and muscle levelling.
 * Spec §5 (Muscle Level System) and §7 (TDEE & Macro Calculation).
 */

export type Gender = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'very'
  | 'super';
export type Goal = 'cut' | 'maintain' | 'bulk';
export type MacroMethod =
  | 'balanced'
  | 'high_protein'
  | 'high_carb'
  | 'moderate_fat'
  | 'low_carb'
  | 'custom';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  super: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentary — throne-bound',
  light: 'Lightly active — 1-3 raids/week',
  moderate: 'Moderately active — 3-5 raids/week',
  very: 'Very active — 6-7 raids/week',
  super: 'Super active — twice daily torment',
};

export const GOAL_LABELS: Record<Goal, string> = {
  cut: 'Cut — shed the mortal shell',
  maintain: 'Maintain — hold the line',
  bulk: 'Bulk — grow monstrous',
};

/** Spec §7 Step 1 — Mifflin-St Jeor. */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  gender: Gender
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return Math.round(gender === 'male' ? base + 5 : base - 161);
}

/** Spec §7 Step 2. */
export function calculateTDEE(bmr: number, activity: ActivityLevel): number {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activity]);
}

/** Spec §7 Step 3 — cut 300-500 below, bulk 200-500 above. */
export function calculateCalorieTarget(tdee: number, goal: Goal): number {
  switch (goal) {
    case 'cut':
      return Math.round(tdee - 400);
    case 'bulk':
      return Math.round(tdee + 350);
    default:
      return Math.round(tdee);
  }
}

/** Protein g/kg by goal — spec §7 Step 4. */
const PROTEIN_PER_KG: Record<Goal, number> = {
  cut: 2.4,
  maintain: 2.0,
  bulk: 1.9,
};

/** Fat g/kg — spec §7 Step 5. Methods may override. */
const FAT_PER_KG: Record<Goal, number> = {
  cut: 0.9,
  maintain: 0.9,
  bulk: 1.0,
};

export interface MacroTargets {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

/**
 * Method overrides expressed as share of calories, applied on top of the
 * goal-derived protein/fat floors. Spec §7 Macro Methods.
 */
const METHOD_SPLIT: Partial<Record<MacroMethod, { p: number; f: number }>> = {
  balanced: { p: 0.3, f: 0.3 },
  high_protein: { p: 0.4, f: 0.25 },
  high_carb: { p: 0.25, f: 0.2 },
  moderate_fat: { p: 0.3, f: 0.35 },
  low_carb: { p: 0.35, f: 0.45 },
};

/**
 * Full macro breakdown. Protein and fat are anchored to bodyweight for the
 * goal, then the chosen method re-balances the split; carbs always fill the
 * remainder so the macros sum to the calorie target (spec §7 Step 6).
 */
export function calculateMacros(
  calorieTarget: number,
  weightKg: number,
  goal: Goal,
  method: MacroMethod = 'balanced',
  custom?: Partial<MacroTargets>
): MacroTargets {
  if (method === 'custom' && custom) {
    const protein = custom.protein ?? 0;
    const fats = custom.fats ?? 0;
    const carbs =
      custom.carbs ??
      Math.max(0, Math.round((calorieTarget - protein * 4 - fats * 9) / 4));
    return {
      calories: calorieTarget,
      protein: Math.round(protein),
      carbs: Math.round(carbs),
      fats: Math.round(fats),
    };
  }

  const split = METHOD_SPLIT[method] ?? METHOD_SPLIT.balanced!;

  // Bodyweight-anchored floors.
  let protein = weightKg * PROTEIN_PER_KG[goal];
  let fats = weightKg * FAT_PER_KG[goal];

  // Method share, expressed in grams.
  const methodProtein = (calorieTarget * split.p) / 4;
  const methodFats = (calorieTarget * split.f) / 9;

  // Use whichever is higher so we never dip below the science-based floor,
  // then let carbs absorb the remainder.
  protein = Math.max(protein, methodProtein);
  fats = Math.max(fats, methodFats);

  const remaining = calorieTarget - protein * 4 - fats * 9;
  let carbs = remaining / 4;

  // If the floors overshoot the target (very low calories), scale fat back
  // toward its floor before touching protein.
  if (carbs < 0) {
    const fatFloor = weightKg * 0.8;
    const overflow = -carbs * 4;
    const reducible = Math.max(0, (fats - fatFloor) * 9);
    const cut = Math.min(overflow, reducible);
    fats -= cut / 9;
    carbs = Math.max(0, (calorieTarget - protein * 4 - fats * 9) / 4);
  }

  return {
    calories: Math.round(calorieTarget),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fats: Math.round(fats),
  };
}

/** Spec §5 — Brzycki formula. */
export function estimate1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0;
  if (reps === 1) return weightKg;
  const denom = 1.0278 - 0.0278 * reps;
  if (denom <= 0) return 0; // reps > ~36 is outside the formula's domain
  return weightKg / denom;
}

/** Spec §5 — level thresholds as a multiple of bodyweight. */
export const MUSCLE_LEVEL_RATIOS = [
  0.0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5,
] as const;

/** Map an estimated 1RM + bodyweight + muscle multiplier to a muscle level (1-10). */
export function muscleLevelFrom1RM(
  estimated1RM: number,
  bodyweightKg: number,
  multiplier: number
): number {
  if (bodyweightKg <= 0) return 1;
  const ratio = (estimated1RM / bodyweightKg) * multiplier;
  let level = 1;
  for (let i = 1; i < MUSCLE_LEVEL_RATIOS.length; i++) {
    if (ratio >= MUSCLE_LEVEL_RATIOS[i]) level = i + 1;
  }
  return level;
}

/** Ratio that yields the *next* muscle level, for progress bars. */
export function nextMuscleRatio(level: number): number {
  const idx = Math.min(level, MUSCLE_LEVEL_RATIOS.length - 1);
  return MUSCLE_LEVEL_RATIOS[idx];
}

export function ageFromBirthDate(birthDate: string): number {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return Math.max(0, age);
}
