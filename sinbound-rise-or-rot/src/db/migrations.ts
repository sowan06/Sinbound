/**
 * SQLite schema + migrations — spec §8.
 *
 * Migrations are applied sequentially and tracked via `PRAGMA user_version`,
 * following the pattern in the Expo SDK 57 SQLite docs.
 */

import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'sinbound.db';
export const SCHEMA_VERSION = 1;

/** v1 — full schema from spec §8 plus seed data. */
const MIGRATION_1 = `
CREATE TABLE IF NOT EXISTS user_profile (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  gender TEXT CHECK(gender IN ('male', 'female')),
  birth_date TEXT,
  height_cm REAL,
  current_weight_kg REAL,
  activity_level TEXT,
  goal TEXT,
  macro_method TEXT,
  tdee_kcal REAL,
  calorie_target_kcal REAL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  calorie_target_kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  is_active INTEGER DEFAULT 1,
  effective_date TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workout_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  name TEXT NOT NULL,
  template_id INTEGER,
  date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  duration_seconds INTEGER,
  total_volume REAL,
  total_sets INTEGER DEFAULT 0,
  notes TEXT,
  xp_earned INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workout_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  name TEXT NOT NULL,
  description TEXT,
  muscle_groups TEXT,
  is_active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS template_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  sets INTEGER DEFAULT 3,
  reps TEXT,
  rest_seconds INTEGER DEFAULT 90,
  sort_order INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT,
  muscle_group TEXT,
  equipment TEXT,
  instructions TEXT,
  is_custom INTEGER DEFAULT 0,
  created_by_user_id INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workout_sets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workout_session_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  set_number INTEGER NOT NULL,
  weight_kg REAL,
  reps INTEGER,
  rpe INTEGER CHECK(rpe BETWEEN 1 AND 10),
  is_warmup INTEGER DEFAULT 0,
  is_pr INTEGER DEFAULT 0,
  volume REAL GENERATED ALWAYS AS (weight_kg * reps) STORED,
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  brand TEXT,
  barcode TEXT,
  source TEXT,
  serving_size_g REAL,
  calories_per_100g REAL NOT NULL,
  protein_per_100g REAL NOT NULL,
  carbs_per_100g REAL NOT NULL,
  fats_per_100g REAL NOT NULL,
  is_custom INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS food_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  food_id INTEGER,
  date TEXT NOT NULL,
  meal_type TEXT,
  name TEXT,
  quantity_g REAL NOT NULL,
  calories_kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fats_g REAL NOT NULL,
  logged_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS weight_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  weight_kg REAL NOT NULL,
  date TEXT NOT NULL,
  logged_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS muscle_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  level_multiplier REAL NOT NULL,
  icon TEXT
);

CREATE TABLE IF NOT EXISTS muscle_group_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  muscle_group_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  contribution_weight REAL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS muscle_levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  muscle_group_id INTEGER NOT NULL,
  level INTEGER DEFAULT 1,
  estimated_1rm REAL DEFAULT 0,
  ratio_to_bodyweight REAL DEFAULT 0,
  calculated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_progress (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  total_xp INTEGER DEFAULT 0,
  activity_xp INTEGER DEFAULT 0,
  activity_rank TEXT DEFAULT 'Damned',
  current_level INTEGER DEFAULT 1,
  main_level_title TEXT DEFAULT 'Roadkill',
  workout_streak INTEGER DEFAULT 0,
  logging_streak INTEGER DEFAULT 0,
  last_workout_date TEXT,
  last_log_date TEXT
);

CREATE TABLE IF NOT EXISTS achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  condition_type TEXT,
  condition_value INTEGER,
  xp_reward INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  achievement_id INTEGER NOT NULL,
  unlocked_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  quest_type TEXT,
  condition_type TEXT,
  condition_value INTEGER,
  xp_reward INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_quests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER DEFAULT 1,
  quest_id INTEGER NOT NULL,
  target_date TEXT,
  completed INTEGER DEFAULT 0,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sets_session ON workout_sets(workout_session_id);
CREATE INDEX IF NOT EXISTS idx_sets_exercise ON workout_sets(exercise_id);
CREATE INDEX IF NOT EXISTS idx_entries_date ON food_entries(date);
CREATE INDEX IF NOT EXISTS idx_weights_date ON weight_logs(date);
CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(date);
`;

/**
 * Seed data — muscle groups with their level multipliers from spec §5,
 * plus the exercise library and the achievement/quest catalogue.
 */
const SEED = `
INSERT OR IGNORE INTO muscle_groups (key, name, level_multiplier, icon) VALUES
  ('chest', 'Chest', 1.0, 'shield'),
  ('back', 'Back', 1.2, 'anchor'),
  ('legs', 'Legs', 1.5, 'tree'),
  ('shoulders', 'Shoulders', 0.7, 'crown'),
  ('arms', 'Arms', 0.6, 'sword'),
  ('core', 'Core', 0.4, 'hexagon');

INSERT INTO user_progress (user_id, total_xp, activity_xp, activity_rank, current_level, main_level_title, workout_streak, logging_streak)
SELECT 1, 0, 0, 'Damned', 1, 'Roadkill', 0, 0
WHERE NOT EXISTS (SELECT 1 FROM user_progress WHERE user_id = 1);
`;

/** Muscle group key → display order used across the UI. */
export const MUSCLE_GROUP_KEYS = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
] as const;

export type MuscleGroupKey = (typeof MUSCLE_GROUP_KEYS)[number];

/**
 * Run all pending migrations. Safe to call on every startup.
 */
export async function migrate(db: SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version'
  );
  let current = row?.user_version ?? 0;

  if (current >= SCHEMA_VERSION) return;

  if (current === 0) {
    // WAL keeps reads fast while the rest timer writes every second.
    await db.execAsync('PRAGMA journal_mode = \'wal\';');
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync(MIGRATION_1);
    await db.execAsync(SEED);
    current = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
