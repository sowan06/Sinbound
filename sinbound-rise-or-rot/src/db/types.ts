/**
 * Typed row shapes mirroring the schema in spec §8.
 */

export interface UserProfile {
  id: number;
  name: string | null;
  gender: 'male' | 'female' | null;
  birth_date: string | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  activity_level: string | null;
  goal: string | null;
  macro_method: string | null;
  tdee_kcal: number | null;
  calorie_target_kcal: number | null;
  created_at: string;
  updated_at: string;
}

export interface UserGoal {
  id: number;
  user_id: number;
  calorie_target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  is_active: number;
  effective_date: string;
}

export interface WorkoutSession {
  id: number;
  user_id: number;
  name: string;
  template_id: number | null;
  date: string;
  start_time: string | null;
  end_time: string | null;
  duration_seconds: number | null;
  total_volume: number | null;
  total_sets: number;
  notes: string | null;
  xp_earned: number;
  created_at: string;
}

export interface WorkoutTemplate {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  muscle_groups: string | null;
  is_active: number;
  sort_order: number;
  created_at: string;
}

export interface TemplateExercise {
  id: number;
  template_id: number;
  exercise_id: number;
  sets: number;
  reps: string | null;
  rest_seconds: number;
  sort_order: number;
}

export interface Exercise {
  id: number;
  name: string;
  category: string | null;
  muscle_group: string | null;
  equipment: string | null;
  instructions: string | null;
  is_custom: number;
  created_by_user_id: number;
  created_at: string;
}

export interface WorkoutSet {
  id: number;
  workout_session_id: number;
  exercise_id: number;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  is_warmup: number;
  is_pr: number;
  volume: number | null;
  completed_at: string | null;
}

export interface Food {
  id: number;
  name: string;
  brand: string | null;
  barcode: string | null;
  source: string | null;
  serving_size_g: number | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fats_per_100g: number;
  is_custom: number;
  created_at: string;
}

export interface FoodEntry {
  id: number;
  user_id: number;
  food_id: number | null;
  date: string;
  meal_type: string | null;
  name: string | null;
  quantity_g: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  logged_at: string;
}

export interface WeightLog {
  id: number;
  user_id: number;
  weight_kg: number;
  date: string;
  logged_at: string;
}

export interface MuscleGroup {
  id: number;
  key: string;
  name: string;
  level_multiplier: number;
  icon: string | null;
}

export interface MuscleLevel {
  id: number;
  user_id: number;
  muscle_group_id: number;
  level: number;
  estimated_1rm: number;
  ratio_to_bodyweight: number;
  calculated_at: string;
}

export interface UserProgress {
  id: number;
  user_id: number;
  total_xp: number;
  activity_xp: number;
  activity_rank: string;
  current_level: number;
  main_level_title: string;
  workout_streak: number;
  logging_streak: number;
  last_workout_date: string | null;
  last_log_date: string | null;
}

export interface Achievement {
  id: number;
  name: string;
  description: string | null;
  icon: string | null;
  condition_type: string | null;
  condition_value: number | null;
  xp_reward: number;
}

export interface UserAchievement {
  id: number;
  user_id: number;
  achievement_id: number;
  unlocked_at: string;
}

export interface Quest {
  id: number;
  title: string;
  description: string | null;
  quest_type: string | null;
  condition_type: string | null;
  condition_value: number | null;
  xp_reward: number;
}

export interface UserQuest {
  id: number;
  user_id: number;
  quest_id: number;
  target_date: string | null;
  completed: number;
  completed_at: string | null;
}

/** Meal slots used across the Feast screens. */
export const MEAL_TYPES = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
] as const;

export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_LABELS: Record<string, string> = {
  breakfast: 'Morning Offering',
  lunch: 'Midday Feast',
  dinner: 'Nightfall Ritual',
  snack: 'Stray Carrion',
};
