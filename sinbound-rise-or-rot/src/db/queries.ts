/**
 * Data access layer. Every function takes an explicit `SQLiteDatabase` so the
 * caller controls the transaction boundary and we stay decoupled from React.
 */

import type { SQLiteDatabase } from 'expo-sqlite';
import type {
  Achievement,
  Exercise,
  Food,
  FoodEntry,
  MuscleGroup,
  MuscleLevel,
  Quest,
  TemplateExercise,
  UserGoal,
  UserProfile,
  UserProgress,
  WeightLog,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from './types';
import { ACTIVITY_MULTIPLIERS } from '../lib/fitness';

const USER_ID = 1;

/** Local calendar day (not UTC) as YYYY-MM-DD. */
export function todayISO(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function shiftISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}

/* ─────────────────────────── Profile ─────────────────────────── */

export async function getProfile(db: SQLiteDatabase): Promise<UserProfile | null> {
  return db.getFirstAsync<UserProfile>(
    'SELECT * FROM user_profile WHERE id = ?',
    USER_ID
  );
}

export interface ProfileInput {
  name: string;
  gender: 'male' | 'female';
  birth_date: string;
  height_cm: number;
  current_weight_kg: number;
  activity_level: string;
  goal: string;
  macro_method: string;
  tdee_kcal: number;
  calorie_target_kcal: number;
}

export async function saveProfile(
  db: SQLiteDatabase,
  input: ProfileInput
): Promise<void> {
  const existing = await getProfile(db);
  if (existing) {
    await db.runAsync(
      `UPDATE user_profile SET
         name = ?, gender = ?, birth_date = ?, height_cm = ?, current_weight_kg = ?,
         activity_level = ?, goal = ?, macro_method = ?, tdee_kcal = ?,
         calorie_target_kcal = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        input.name,
        input.gender,
        input.birth_date,
        input.height_cm,
        input.current_weight_kg,
        input.activity_level,
        input.goal,
        input.macro_method,
        input.tdee_kcal,
        input.calorie_target_kcal,
        USER_ID,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO user_profile
         (id, name, gender, birth_date, height_cm, current_weight_kg, activity_level,
          goal, macro_method, tdee_kcal, calorie_target_kcal)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        USER_ID,
        input.name,
        input.gender,
        input.birth_date,
        input.height_cm,
        input.current_weight_kg,
        input.activity_level,
        input.goal,
        input.macro_method,
        input.tdee_kcal,
        input.calorie_target_kcal,
      ]
    );
  }
}

export async function updateProfileWeight(
  db: SQLiteDatabase,
  weightKg: number
): Promise<void> {
  await db.runAsync(
    'UPDATE user_profile SET current_weight_kg = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    [weightKg, USER_ID]
  );
}

export async function hasProfile(db: SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM user_profile'
  );
  return (row?.n ?? 0) > 0;
}

/* ─────────────────────────── Goals ─────────────────────────── */

export async function getActiveGoal(db: SQLiteDatabase): Promise<UserGoal | null> {
  return db.getFirstAsync<UserGoal>(
    'SELECT * FROM user_goals WHERE user_id = ? AND is_active = 1 ORDER BY effective_date DESC LIMIT 1',
    USER_ID
  );
}

export async function setActiveGoal(
  db: SQLiteDatabase,
  goal: { calories: number; protein: number; carbs: number; fats: number }
): Promise<void> {
  await db.runAsync('UPDATE user_goals SET is_active = 0 WHERE user_id = ?', USER_ID);
  await db.runAsync(
    `INSERT INTO user_goals (user_id, calorie_target_kcal, protein_g, carbs_g, fats_g, is_active)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [USER_ID, goal.calories, goal.protein, goal.carbs, goal.fats]
  );
}

/* ─────────────────────────── Weight ─────────────────────────── */

export async function getWeightLogs(
  db: SQLiteDatabase,
  limit = 90
): Promise<WeightLog[]> {
  return db.getAllAsync<WeightLog>(
    'SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date DESC LIMIT ?',
    [USER_ID, limit]
  );
}

/** Ascending series for charts. */
export async function getWeightSeries(
  db: SQLiteDatabase,
  days = 30
): Promise<WeightLog[]> {
  return db.getAllAsync<WeightLog>(
    `SELECT * FROM weight_logs WHERE user_id = ?
     ORDER BY date DESC LIMIT ?`,
    [USER_ID, days]
  );
}

export async function getLatestWeight(db: SQLiteDatabase): Promise<WeightLog | null> {
  return db.getFirstAsync<WeightLog>(
    'SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 1',
    USER_ID
  );
}

export async function logWeight(
  db: SQLiteDatabase,
  weightKg: number,
  date: string
): Promise<void> {
  // One entry per day — replace rather than accumulate.
  await db.runAsync('DELETE FROM weight_logs WHERE user_id = ? AND date = ?', [
    USER_ID,
    date,
  ]);
  await db.runAsync(
    'INSERT INTO weight_logs (user_id, weight_kg, date) VALUES (?, ?, ?)',
    [USER_ID, weightKg, date]
  );
  await updateProfileWeight(db, weightKg);
}

export async function deleteWeightLog(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM weight_logs WHERE id = ?', id);
}

/* ─────────────────────────── Food ─────────────────────────── */

export async function searchFoods(
  db: SQLiteDatabase,
  query: string,
  limit = 40
): Promise<Food[]> {
  const q = query.trim();
  if (!q) {
    return db.getAllAsync<Food>(
      'SELECT * FROM foods ORDER BY name LIMIT ?',
      [limit]
    );
  }
  return db.getAllAsync<Food>(
    `SELECT * FROM foods
     WHERE name LIKE ? OR brand LIKE ? OR barcode = ?
     ORDER BY name LIMIT ?`,
    [`%${q}%`, `%${q}%`, q, limit]
  );
}

export async function getFood(db: SQLiteDatabase, id: number): Promise<Food | null> {
  return db.getFirstAsync<Food>('SELECT * FROM foods WHERE id = ?', id);
}

export async function insertFood(
  db: SQLiteDatabase,
  food: Omit<Food, 'id' | 'created_at'>
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO foods (name, brand, barcode, source, serving_size_g,
       calories_per_100g, protein_per_100g, carbs_per_100g, fats_per_100g, is_custom)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      food.name,
      food.brand,
      food.barcode,
      food.source,
      food.serving_size_g,
      food.calories_per_100g,
      food.protein_per_100g,
      food.carbs_per_100g,
      food.fats_per_100g,
      food.is_custom,
    ]
  );
  return res.lastInsertRowId;
}

export async function getFoodEntries(
  db: SQLiteDatabase,
  date: string
): Promise<FoodEntry[]> {
  return db.getAllAsync<FoodEntry>(
    'SELECT * FROM food_entries WHERE user_id = ? AND date = ? ORDER BY logged_at ASC',
    [USER_ID, date]
  );
}

export interface NewFoodEntry {
  food_id: number | null;
  date: string;
  meal_type: string;
  name: string;
  quantity_g: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
}

export async function logFoodEntry(
  db: SQLiteDatabase,
  entry: NewFoodEntry
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO food_entries
       (user_id, food_id, date, meal_type, name, quantity_g, calories_kcal, protein_g, carbs_g, fats_g)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      USER_ID,
      entry.food_id,
      entry.date,
      entry.meal_type,
      entry.name,
      entry.quantity_g,
      entry.calories_kcal,
      entry.protein_g,
      entry.carbs_g,
      entry.fats_g,
    ]
  );
  return res.lastInsertRowId;
}

export async function deleteFoodEntry(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM food_entries WHERE id = ?', id);
}

export interface DailyNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

export async function getDailyNutrition(
  db: SQLiteDatabase,
  date: string
): Promise<DailyNutrition> {
  const row = await db.getFirstAsync<DailyNutrition>(
    `SELECT
       COALESCE(SUM(calories_kcal), 0) AS calories,
       COALESCE(SUM(protein_g), 0) AS protein,
       COALESCE(SUM(carbs_g), 0) AS carbs,
       COALESCE(SUM(fats_g), 0) AS fats
     FROM food_entries WHERE user_id = ? AND date = ?`,
    [USER_ID, date]
  );
  return row ?? { calories: 0, protein: 0, carbs: 0, fats: 0 };
}

export interface NutritionDay extends DailyNutrition {
  date: string;
}

export async function getNutritionTrend(
  db: SQLiteDatabase,
  days = 14
): Promise<NutritionDay[]> {
  const from = shiftISO(todayISO(), -(days - 1));
  return db.getAllAsync<NutritionDay>(
    `SELECT date,
       COALESCE(SUM(calories_kcal), 0) AS calories,
       COALESCE(SUM(protein_g), 0) AS protein,
       COALESCE(SUM(carbs_g), 0) AS carbs,
       COALESCE(SUM(fats_g), 0) AS fats
     FROM food_entries
     WHERE user_id = ? AND date >= ?
     GROUP BY date ORDER BY date ASC`,
    [USER_ID, from]
  );
}

/* ─────────────────────────── Exercises ─────────────────────────── */

export async function getExercises(
  db: SQLiteDatabase,
  filter?: { muscle?: string; query?: string }
): Promise<Exercise[]> {
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.muscle && filter.muscle !== 'all') {
    clauses.push('muscle_group = ?');
    params.push(filter.muscle);
  }
  if (filter?.query?.trim()) {
    clauses.push('name LIKE ?');
    params.push(`%${filter.query.trim()}%`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db.getAllAsync<Exercise>(
    `SELECT * FROM exercises ${where} ORDER BY muscle_group, name`,
    params
  );
}

export async function getExercise(
  db: SQLiteDatabase,
  id: number
): Promise<Exercise | null> {
  return db.getFirstAsync<Exercise>('SELECT * FROM exercises WHERE id = ?', id);
}

export async function insertExercise(
  db: SQLiteDatabase,
  ex: Omit<Exercise, 'id' | 'created_at'>
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO exercises (name, category, muscle_group, equipment, instructions, is_custom, created_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      ex.name,
      ex.category,
      ex.muscle_group,
      ex.equipment,
      ex.instructions,
      ex.is_custom,
      ex.created_by_user_id,
    ]
  );
  return res.lastInsertRowId;
}

/* ─────────────────────────── Templates ─────────────────────────── */

export async function getTemplates(db: SQLiteDatabase): Promise<WorkoutTemplate[]> {
  return db.getAllAsync<WorkoutTemplate>(
    'SELECT * FROM workout_templates WHERE user_id = ? AND is_active = 1 ORDER BY sort_order, name',
    USER_ID
  );
}

export async function getTemplate(
  db: SQLiteDatabase,
  id: number
): Promise<WorkoutTemplate | null> {
  return db.getFirstAsync<WorkoutTemplate>(
    'SELECT * FROM workout_templates WHERE id = ?',
    id
  );
}

export interface TemplateExerciseRow extends TemplateExercise {
  exercise_name: string;
  muscle_group: string | null;
}

export async function getTemplateExercises(
  db: SQLiteDatabase,
  templateId: number
): Promise<TemplateExerciseRow[]> {
  return db.getAllAsync<TemplateExerciseRow>(
    `SELECT te.*, e.name AS exercise_name, e.muscle_group
     FROM template_exercises te
     JOIN exercises e ON e.id = te.exercise_id
     WHERE te.template_id = ?
     ORDER BY te.sort_order, te.id`,
    [templateId]
  );
}

export async function createTemplate(
  db: SQLiteDatabase,
  t: { name: string; description: string | null; muscle_groups: string | null }
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO workout_templates (user_id, name, description, muscle_groups)
     VALUES (?, ?, ?, ?)`,
    [USER_ID, t.name, t.description, t.muscle_groups]
  );
  return res.lastInsertRowId;
}

export async function addTemplateExercise(
  db: SQLiteDatabase,
  templateId: number,
  ex: { exercise_id: number; sets: number; reps: string; rest_seconds: number }
): Promise<void> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM template_exercises WHERE template_id = ?',
    templateId
  );
  await db.runAsync(
    `INSERT INTO template_exercises (template_id, exercise_id, sets, reps, rest_seconds, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [templateId, ex.exercise_id, ex.sets, ex.reps, ex.rest_seconds, row?.n ?? 0]
  );
}

export async function deleteTemplateExercise(
  db: SQLiteDatabase,
  id: number
): Promise<void> {
  await db.runAsync('DELETE FROM template_exercises WHERE id = ?', id);
}

export async function archiveTemplate(
  db: SQLiteDatabase,
  id: number
): Promise<void> {
  await db.runAsync('UPDATE workout_templates SET is_active = 0 WHERE id = ?', id);
}

/* ─────────────────────────── Sessions & sets ─────────────────────────── */

export interface NewSession {
  name: string;
  template_id: number | null;
  date: string;
}

export async function startSession(
  db: SQLiteDatabase,
  s: NewSession
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO workout_sessions (user_id, name, template_id, date, start_time)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [USER_ID, s.name, s.template_id, s.date]
  );
  return res.lastInsertRowId;
}

export async function getSession(
  db: SQLiteDatabase,
  id: number
): Promise<WorkoutSession | null> {
  return db.getFirstAsync<WorkoutSession>(
    'SELECT * FROM workout_sessions WHERE id = ?',
    id
  );
}

export async function getSessionSets(
  db: SQLiteDatabase,
  sessionId: number
): Promise<WorkoutSet[]> {
  return db.getAllAsync<WorkoutSet>(
    'SELECT * FROM workout_sets WHERE workout_session_id = ? ORDER BY exercise_id, set_number',
    sessionId
  );
}

export interface SetWithExercise extends WorkoutSet {
  exercise_name: string;
  muscle_group: string | null;
}

export async function getSessionSetsDetailed(
  db: SQLiteDatabase,
  sessionId: number
): Promise<SetWithExercise[]> {
  return db.getAllAsync<SetWithExercise>(
    `SELECT ws.*, e.name AS exercise_name, e.muscle_group
     FROM workout_sets ws
     JOIN exercises e ON e.id = ws.exercise_id
     WHERE ws.workout_session_id = ?
     ORDER BY ws.exercise_id, ws.set_number`,
    [sessionId]
  );
}

export async function logSet(
  db: SQLiteDatabase,
  set: {
    sessionId: number;
    exerciseId: number;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number | null;
    isWarmup: boolean;
    isPr: boolean;
  }
): Promise<number> {
  const res = await db.runAsync(
    `INSERT INTO workout_sets
       (workout_session_id, exercise_id, set_number, weight_kg, reps, rpe, is_warmup, is_pr, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
    [
      set.sessionId,
      set.exerciseId,
      set.setNumber,
      set.weightKg,
      set.reps,
      set.rpe,
      set.isWarmup ? 1 : 0,
      set.isPr ? 1 : 0,
    ]
  );
  return res.lastInsertRowId;
}

export async function deleteSet(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM workout_sets WHERE id = ?', id);
}

export async function finishSession(
  db: SQLiteDatabase,
  sessionId: number,
  summary: { durationSeconds: number; xpEarned: number; notes?: string | null }
): Promise<void> {
  const totals = await db.getFirstAsync<{ volume: number; sets: number }>(
    `SELECT COALESCE(SUM(volume), 0) AS volume, COUNT(*) AS sets
     FROM workout_sets WHERE workout_session_id = ? AND is_warmup = 0`,
    sessionId
  );
  await db.runAsync(
    `UPDATE workout_sessions SET
       end_time = CURRENT_TIMESTAMP,
       duration_seconds = ?,
       total_volume = ?,
       total_sets = ?,
       xp_earned = ?,
       notes = COALESCE(?, notes)
     WHERE id = ?`,
    [
      summary.durationSeconds,
      totals?.volume ?? 0,
      totals?.sets ?? 0,
      summary.xpEarned,
      summary.notes ?? null,
      sessionId,
    ]
  );
}

export async function getRecentSessions(
  db: SQLiteDatabase,
  limit = 30
): Promise<WorkoutSession[]> {
  return db.getAllAsync<WorkoutSession>(
    `SELECT * FROM workout_sessions
     WHERE end_time IS NOT NULL
     ORDER BY date DESC, start_time DESC LIMIT ?`,
    [limit]
  );
}

export async function getSessionsForMonth(
  db: SQLiteDatabase,
  monthPrefix: string
): Promise<WorkoutSession[]> {
  return db.getAllAsync<WorkoutSession>(
    `SELECT * FROM workout_sessions
     WHERE date LIKE ? AND end_time IS NOT NULL
     ORDER BY date ASC`,
    [`${monthPrefix}%`]
  );
}

/**
 * Per-day training intensity for a date range, used by the activity heatmap.
 *
 * Returns one row per day that has at least one completed session. Days with
 * nothing logged are deliberately absent — the heatmap treats "no row" as zero
 * rather than inventing empty entries, which keeps the query cheap and the
 * meaning unambiguous.
 */
export async function getDailyActivity(
  db: SQLiteDatabase,
  sinceDate: string
): Promise<{ date: string; sessions: number; volume: number }[]> {
  return db.getAllAsync<{ date: string; sessions: number; volume: number }>(
    `SELECT date, COUNT(*) AS sessions, COALESCE(SUM(total_volume), 0) AS volume
     FROM workout_sessions
     WHERE date >= ? AND end_time IS NOT NULL
     GROUP BY date
     ORDER BY date ASC`,
    [sinceDate]
  );
}

export async function getSessionsOnDate(
  db: SQLiteDatabase,
  date: string
): Promise<WorkoutSession[]> {
  return db.getAllAsync<WorkoutSession>(
    'SELECT * FROM workout_sessions WHERE date = ? ORDER BY start_time ASC',
    [date]
  );
}

/** Most recent sets for an exercise, for PR detection + progression charts. */
export async function getExerciseHistory(
  db: SQLiteDatabase,
  exerciseId: number,
  limit = 60
): Promise<(WorkoutSet & { date: string })[]> {
  return db.getAllAsync<WorkoutSet & { date: string }>(
    `SELECT ws.*, s.date AS date
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     WHERE ws.exercise_id = ? AND ws.is_warmup = 0 AND s.end_time IS NOT NULL
     ORDER BY s.date DESC, ws.set_number ASC LIMIT ?`,
    [exerciseId, limit]
  );
}

/** Every non-warmup set for an exercise, ascending, for charting. */
export async function getExerciseSeries(
  db: SQLiteDatabase,
  exerciseId: number
): Promise<{ date: string; weight_kg: number; reps: number }[]> {
  return db.getAllAsync<{ date: string; weight_kg: number; reps: number }>(
    `SELECT s.date AS date, ws.weight_kg AS weight_kg, ws.reps AS reps
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     WHERE ws.exercise_id = ? AND ws.is_warmup = 0 AND s.end_time IS NOT NULL
     ORDER BY s.date ASC, ws.set_number ASC`,
    [exerciseId]
  );
}

/* ─────────────────────── Volume drill-down (Raid) ─────────────────────── */

/**
 * One level of the Raid drill-down: aggregate training work.
 *
 * `key`/`label` identify the row; `sets`/`reps`/`topWeight`/`volume` are the
 * four measures the chart exposes. `estimated1rm` is the best Brzycki estimate
 * among the underlying sets, which is what the weight chart actually plots.
 */
export interface VolumeRow {
  key: string;
  label: string;
  muscle_group: string | null;
  /** Non-warmup sets performed. */
  sets: number;
  /** Total reps across those sets. */
  reps: number;
  /** Heaviest single set (kg). */
  topWeight: number;
  /** Σ weight × reps. */
  volume: number;
  /** Best estimated 1RM among the sets (kg). */
  estimated1rm: number;
}

interface VolumeAggRow {
  key: string;
  label: string;
  muscle_group: string | null;
  sets: number;
  reps: number;
  top_weight: number;
  volume: number;
  weight_kg: number;
  set_reps: number;
}

/** Fold raw set rows into VolumeRows, keeping the best 1RM per key. */
function foldVolumeRows(rows: VolumeAggRow[]): VolumeRow[] {
  const byKey = new Map<string, VolumeRow>();
  for (const r of rows) {
    const denom = 1.0278 - 0.0278 * r.set_reps;
    const oneRm = denom > 0 ? r.weight_kg / denom : r.weight_kg;
    const prev = byKey.get(r.key);
    if (!prev) {
      byKey.set(r.key, {
        key: r.key,
        label: r.label,
        muscle_group: r.muscle_group,
        sets: r.sets,
        reps: r.reps,
        topWeight: r.top_weight,
        volume: r.volume,
        estimated1rm: Math.round(oneRm * 10) / 10,
      });
    } else if (oneRm > prev.estimated1rm) {
      prev.estimated1rm = Math.round(oneRm * 10) / 10;
    }
  }
  return [...byKey.values()];
}

/**
 * Volume by muscle group over a window. `exercises.muscle_group` is free text,
 * so groups are bucketed on the trimmed lowercase value and labelled with the
 * first spelling seen.
 */
export async function getVolumeByMuscleGroup(
  db: SQLiteDatabase,
  sinceISO?: string
): Promise<VolumeRow[]> {
  const where = [
    'ws.is_warmup = 0',
    's.end_time IS NOT NULL',
    'ws.weight_kg > 0',
    'ws.reps > 0',
    "COALESCE(NULLIF(TRIM(e.muscle_group), ''), 'other') IS NOT NULL",
  ];
  const params: (string | number)[] = [];
  if (sinceISO) {
    where.push('s.date >= ?');
    params.push(sinceISO);
  }

  const rows = await db.getAllAsync<VolumeAggRow>(
    `SELECT LOWER(TRIM(COALESCE(NULLIF(e.muscle_group, ''), 'other'))) AS key,
            MIN(COALESCE(NULLIF(e.muscle_group, ''), 'other'))              AS label,
            COALESCE(NULLIF(e.muscle_group, ''), 'other')                  AS muscle_group,
            COUNT(*)                                                       AS sets,
            SUM(ws.reps)                                                   AS reps,
            MAX(ws.weight_kg)                                              AS top_weight,
            SUM(ws.weight_kg * ws.reps)                                    AS volume,
            ws.weight_kg                                                   AS weight_kg,
            ws.reps                                                        AS set_reps
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     JOIN exercises e ON e.id = ws.exercise_id
     WHERE ${where.join(' AND ')}
     GROUP BY key, ws.weight_kg, ws.reps
     ORDER BY volume DESC`,
    params
  );

  return foldVolumeRows(rows).sort((a, b) => b.volume - a.volume);
}

/**
 * Per-exercise breakdown inside one muscle group (the drill's second level).
 * Matches on the same normalised muscle key used by `getVolumeByMuscleGroup`.
 */
export async function getMuscleGroupExercises(
  db: SQLiteDatabase,
  muscleKey: string,
  sinceISO?: string
): Promise<VolumeRow[]> {
  const where = [
    'ws.is_warmup = 0',
    's.end_time IS NOT NULL',
    'ws.weight_kg > 0',
    'ws.reps > 0',
    "LOWER(TRIM(COALESCE(NULLIF(e.muscle_group, ''), 'other'))) = ?",
  ];
  const params: (string | number)[] = [muscleKey];
  if (sinceISO) {
    where.push('s.date >= ?');
    params.push(sinceISO);
  }

  const rows = await db.getAllAsync<VolumeAggRow>(
    `SELECT CAST(e.id AS TEXT)          AS key,
            e.name                      AS label,
            e.muscle_group              AS muscle_group,
            COUNT(*)                    AS sets,
            SUM(ws.reps)                AS reps,
            MAX(ws.weight_kg)           AS top_weight,
            SUM(ws.weight_kg * ws.reps) AS volume,
            ws.weight_kg                AS weight_kg,
            ws.reps                     AS set_reps
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     JOIN exercises e ON e.id = ws.exercise_id
     WHERE ${where.join(' AND ')}
     GROUP BY e.id, ws.weight_kg, ws.reps
     ORDER BY volume DESC`,
    params
  );

  return foldVolumeRows(rows).sort((a, b) => b.volume - a.volume);
}

/** One session's roll-up for a single exercise — a point on the weight chart. */
export interface ExerciseSessionPoint {
  date: string;
  /** Heaviest set that session (kg). */
  topWeight: number;
  /** Best estimated 1RM that session (kg) — the plotted series. */
  estimated1rm: number;
  sets: number;
  reps: number;
}

/**
 * Per-session progression for one exercise, ascending by date. This is the
 * smallest level of the drill: the "weights & reps" chart at the bottom.
 */
export async function getExerciseProgression(
  db: SQLiteDatabase,
  exerciseId: number,
  sinceISO?: string
): Promise<ExerciseSessionPoint[]> {
  const where = [
    'ws.exercise_id = ?',
    'ws.is_warmup = 0',
    's.end_time IS NOT NULL',
    'ws.weight_kg > 0',
    'ws.reps > 0',
  ];
  const params: (string | number)[] = [exerciseId];
  if (sinceISO) {
    where.push('s.date >= ?');
    params.push(sinceISO);
  }

  const rows = await db.getAllAsync<{
    date: string;
    weight_kg: number;
    reps: number;
  }>(
    `SELECT s.date AS date, ws.weight_kg AS weight_kg, ws.reps AS reps
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     WHERE ${where.join(' AND ')}
     ORDER BY s.date ASC, ws.set_number ASC`,
    params
  );

  const byDate = new Map<string, ExerciseSessionPoint>();
  for (const r of rows) {
    const denom = 1.0278 - 0.0278 * r.reps;
    const oneRm = denom > 0 ? r.weight_kg / denom : r.weight_kg;
    const prev = byDate.get(r.date);
    if (!prev) {
      byDate.set(r.date, {
        date: r.date,
        topWeight: r.weight_kg,
        estimated1rm: Math.round(oneRm * 10) / 10,
        sets: 1,
        reps: r.reps,
      });
    } else {
      prev.sets += 1;
      prev.reps += r.reps;
      if (r.weight_kg > prev.topWeight) prev.topWeight = r.weight_kg;
      if (oneRm > prev.estimated1rm) prev.estimated1rm = Math.round(oneRm * 10) / 10;
    }
  }
  return [...byDate.values()];
}

/**
 * One bucket on the volume-over-time line: a week's total work.
 *
 * The Raid's chart is a *line* at every level (all groups → one group → one
 * exercise), so progress reads as a trend rather than a ranking. All three
 * levels share this shape, which is why one query with optional filters covers
 * them.
 */
export interface VolumeTrendPoint {
  /** ISO week start (YYYY-MM-DD, the Monday), for a stable x-order. */
  weekStart: string;
  /** Short label for the axis, e.g. "Sep 08". */
  label: string;
  /** kg lifted in the week (Σ weight × reps). */
  volume: number;
  sets: number;
  reps: number;
  /** Heaviest single set in the week (kg). */
  topWeight: number;
  /** Best estimated 1RM in the week (kg). */
  estimated1rm: number;
}

/** Monday of the week containing an ISO date, as YYYY-MM-DD. */
function mondayOf(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const day = d.getDay(); // 0 Sun .. 6 Sat
  const delta = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function shortLabel(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Volume per week, filtered to a muscle group and/or a single exercise.
 *
 * Filtering is done in SQL rather than by filtering a bigger result, so the
 * buckets are always correct: a week with no matching sets is simply absent
 * (the chart's job is to plot what exists, not to invent zero weeks).
 */
export async function getVolumeTrend(
  db: SQLiteDatabase,
  opts: { sinceISO?: string; muscleKey?: string; exerciseId?: number } = {}
): Promise<VolumeTrendPoint[]> {
  const where = [
    'ws.is_warmup = 0',
    's.end_time IS NOT NULL',
    'ws.weight_kg > 0',
    'ws.reps > 0',
  ];
  const params: (string | number)[] = [];
  if (opts.sinceISO) {
    where.push('s.date >= ?');
    params.push(opts.sinceISO);
  }
  if (opts.muscleKey) {
    where.push("LOWER(TRIM(COALESCE(NULLIF(e.muscle_group, ''), 'other'))) = ?");
    params.push(opts.muscleKey);
  }
  if (opts.exerciseId) {
    where.push('ws.exercise_id = ?');
    params.push(opts.exerciseId);
  }

  const rows = await db.getAllAsync<{
    date: string;
    weight_kg: number;
    reps: number;
  }>(
    `SELECT s.date AS date, ws.weight_kg AS weight_kg, ws.reps AS reps
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     JOIN exercises e ON e.id = ws.exercise_id
     WHERE ${where.join(' AND ')}
     ORDER BY s.date ASC`,
    params
  );

  const byWeek = new Map<string, VolumeTrendPoint>();
  for (const r of rows) {
    const week = mondayOf(r.date);
    const denom = 1.0278 - 0.0278 * r.reps;
    const oneRm = denom > 0 ? r.weight_kg / denom : r.weight_kg;
    const prev = byWeek.get(week);
    if (!prev) {
      byWeek.set(week, {
        weekStart: week,
        label: shortLabel(week),
        volume: r.weight_kg * r.reps,
        sets: 1,
        reps: r.reps,
        topWeight: r.weight_kg,
        estimated1rm: Math.round(oneRm * 10) / 10,
      });
    } else {
      prev.volume += r.weight_kg * r.reps;
      prev.sets += 1;
      prev.reps += r.reps;
      if (r.weight_kg > prev.topWeight) prev.topWeight = r.weight_kg;
      if (oneRm > prev.estimated1rm) prev.estimated1rm = Math.round(oneRm * 10) / 10;
    }
  }
  return [...byWeek.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

/* ─────────────────────────── PRs ─────────────────────────── */

export interface PersonalRecord {
  exercise_id: number;
  exercise_name: string;
  muscle_group: string | null;
  weight_kg: number;
  reps: number;
  estimated_1rm: number;
  date: string;
}

/**
 * Best estimated-1RM set per exercise across all history.
 * Computed in SQL is awkward for Brzycki, so we fold in JS.
 */
export async function getPersonalRecords(db: SQLiteDatabase): Promise<PersonalRecord[]> {
  const rows = await db.getAllAsync<{
    exercise_id: number;
    exercise_name: string;
    muscle_group: string | null;
    weight_kg: number;
    reps: number;
    date: string;
  }>(
    `SELECT ws.exercise_id, e.name AS exercise_name, e.muscle_group,
            ws.weight_kg, ws.reps, s.date AS date
     FROM workout_sets ws
     JOIN exercises e ON e.id = ws.exercise_id
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     WHERE ws.is_warmup = 0 AND ws.weight_kg > 0 AND ws.reps > 0
       AND s.end_time IS NOT NULL`
  );

  const best = new Map<number, PersonalRecord>();
  for (const r of rows) {
    const denom = 1.0278 - 0.0278 * r.reps;
    const oneRm = denom > 0 ? r.weight_kg / denom : r.weight_kg;
    const prev = best.get(r.exercise_id);
    if (!prev || oneRm > prev.estimated_1rm) {
      best.set(r.exercise_id, {
        exercise_id: r.exercise_id,
        exercise_name: r.exercise_name,
        muscle_group: r.muscle_group,
        weight_kg: r.weight_kg,
        reps: r.reps,
        estimated_1rm: Math.round(oneRm * 10) / 10,
        date: r.date,
      });
    }
  }
  return [...best.values()].sort((a, b) => b.estimated_1rm - a.estimated_1rm);
}

/** Highest estimated 1RM ever recorded for one exercise. */
export async function getBest1RM(
  db: SQLiteDatabase,
  exerciseId: number
): Promise<number> {
  const rows = await db.getAllAsync<{ weight_kg: number; reps: number }>(
    `SELECT ws.weight_kg, ws.reps FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.workout_session_id
     WHERE ws.exercise_id = ? AND ws.is_warmup = 0 AND ws.weight_kg > 0 AND ws.reps > 0
       AND s.end_time IS NOT NULL`,
    [exerciseId]
  );
  let best = 0;
  for (const r of rows) {
    const denom = 1.0278 - 0.0278 * r.reps;
    const oneRm = denom > 0 ? r.weight_kg / denom : r.weight_kg;
    if (oneRm > best) best = oneRm;
  }
  return best;
}

/* ─────────────────────────── Muscle levels ─────────────────────────── */

export async function getMuscleGroups(db: SQLiteDatabase): Promise<MuscleGroup[]> {
  return db.getAllAsync<MuscleGroup>(
    'SELECT * FROM muscle_groups ORDER BY level_multiplier DESC, id ASC'
  );
}

export interface MuscleLevelView {
  group: MuscleGroup;
  level: number;
  estimated_1rm: number;
  ratio: number;
  /** ratio required to reach the next level, for progress display */
  nextRatio: number;
}

/**
 * Recompute every muscle group's level from the best 1RM on its exercises.
 * Falls back to the stored value when an exercise has no mapped contribution.
 */
export async function getMuscleLevelViews(
  db: SQLiteDatabase,
  bodyweightKg: number
): Promise<MuscleLevelView[]> {
  const groups = await getMuscleGroups(db);
  const stored = await db.getAllAsync<MuscleLevel>(
    'SELECT * FROM muscle_levels WHERE user_id = ?',
    [USER_ID]
  );
  const byGroupId = new Map(stored.map((s) => [s.muscle_group_id, s]));

  const ratios = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5];

  // Personal records are recomputed once and shared across every group.
  const prs = await getPersonalRecords(db);

  const out: MuscleLevelView[] = [];
  for (const g of groups) {
    const relevant = prs.filter((p) => p.muscle_group === g.key);
    const best1rm = relevant.reduce((m, p) => Math.max(m, p.estimated_1rm), 0);

    const storedRow = byGroupId.get(g.id);
    const est1rm = best1rm > 0 ? best1rm : storedRow?.estimated_1rm ?? 0;
    const ratio =
      bodyweightKg > 0 ? (est1rm / bodyweightKg) * g.level_multiplier : 0;

    let level = 1;
    for (let i = 1; i < ratios.length; i++) {
      if (ratio >= ratios[i]) level = i + 1;
    }
    const nextRatio = ratios[Math.min(level, ratios.length - 1)];

    out.push({
      group: g,
      level,
      estimated_1rm: Math.round(est1rm * 10) / 10,
      ratio: Math.round(ratio * 1000) / 1000,
      nextRatio,
    });
  }
  return out;
}

/** Main level = rounded average of all muscle levels (spec §5). */
export function mainLevelFromMuscleLevels(levels: MuscleLevelView[]): number {
  if (levels.length === 0) return 1;
  const sum = levels.reduce((s, l) => s + l.level, 0);
  return Math.max(1, Math.round(sum / levels.length));
}

/* ─────────────────────────── Progress / XP ─────────────────────────── */

export async function getProgress(db: SQLiteDatabase): Promise<UserProgress | null> {
  return db.getFirstAsync<UserProgress>(
    'SELECT * FROM user_progress WHERE user_id = ?',
    USER_ID
  );
}

export async function addXp(
  db: SQLiteDatabase,
  amount: number,
  options: { awardActivity?: boolean } = {}
): Promise<void> {
  const awardActivity = options.awardActivity ?? true;
  await db.runAsync(
    `UPDATE user_progress SET
       total_xp = total_xp + ?,
       activity_xp = activity_xp + ?
     WHERE user_id = ?`,
    [amount, awardActivity ? amount : 0, USER_ID]
  );
}

export async function setProgressFields(
  db: SQLiteDatabase,
  fields: Partial<Omit<UserProgress, 'id' | 'user_id'>>
): Promise<void> {
  const keys = Object.keys(fields) as (keyof typeof fields)[];
  if (keys.length === 0) return;
  const assignments = keys.map((k) => `${String(k)} = ?`).join(', ');
  const values = keys.map((k) => fields[k] as string | number | null);
  await db.runAsync(
    `UPDATE user_progress SET ${assignments} WHERE user_id = ?`,
    [...values, USER_ID]
  );
}

/* ─────────────────────────── Achievements & quests ─────────────────────────── */

export interface AchievementView extends Achievement {
  unlocked_at: string | null;
}

export async function getAchievements(
  db: SQLiteDatabase
): Promise<AchievementView[]> {
  return db.getAllAsync<AchievementView>(
    `SELECT a.*, ua.unlocked_at
     FROM achievements a
     LEFT JOIN user_achievements ua
       ON ua.achievement_id = a.id AND ua.user_id = ?
     ORDER BY (ua.unlocked_at IS NULL), a.id`,
    [USER_ID]
  );
}

export async function unlockAchievement(
  db: SQLiteDatabase,
  achievementId: number
): Promise<boolean> {
  const existing = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM user_achievements WHERE user_id = ? AND achievement_id = ?',
    [USER_ID, achievementId]
  );
  if ((existing?.n ?? 0) > 0) return false;
  await db.runAsync(
    'INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, ?)',
    [USER_ID, achievementId]
  );
  return true;
}

export interface QuestView extends Quest {
  target_date: string | null;
  completed: number;
  completed_at: string | null;
  user_quest_id: number | null;
}

export async function getTodaysQuests(
  db: SQLiteDatabase,
  date: string
): Promise<QuestView[]> {
  return db.getAllAsync<QuestView>(
    `SELECT q.*, uq.target_date, COALESCE(uq.completed, 0) AS completed,
            uq.completed_at, uq.id AS user_quest_id
     FROM quests q
     LEFT JOIN user_quests uq
       ON uq.quest_id = q.id AND uq.user_id = ? AND uq.target_date = ?
     ORDER BY COALESCE(uq.completed, 0) ASC, q.id ASC`,
    [USER_ID, date]
  );
}

export async function completeQuest(
  db: SQLiteDatabase,
  questId: number,
  date: string
): Promise<void> {
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM user_quests WHERE user_id = ? AND quest_id = ? AND target_date = ?',
    [USER_ID, questId, date]
  );
  if (existing) {
    await db.runAsync(
      'UPDATE user_quests SET completed = 1, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
      [existing.id]
    );
  } else {
    await db.runAsync(
      `INSERT INTO user_quests (user_id, quest_id, target_date, completed, completed_at)
       VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)`,
      [USER_ID, questId, date]
    );
  }
}

/* ─────────────────────────── Aggregates for the Lair ─────────────────────────── */

export interface DashboardStats {
  caloriesToday: number;
  proteinToday: number;
  latestWeight: number | null;
  workoutsThisWeek: number;
  volumeThisWeek: number;
  lastWorkout: WorkoutSession | null;
}

export async function getDashboardStats(
  db: SQLiteDatabase,
  date: string
): Promise<DashboardStats> {
  const nutrition = await getDailyNutrition(db, date);
  const weight = await getLatestWeight(db);

  const weekStart = shiftISO(date, -6);
  const week = await db.getFirstAsync<{ n: number; volume: number }>(
    `SELECT COUNT(*) AS n, COALESCE(SUM(total_volume), 0) AS volume
     FROM workout_sessions
     WHERE user_id = ? AND date >= ? AND date <= ? AND end_time IS NOT NULL`,
    [USER_ID, weekStart, date]
  );

  const last = await db.getFirstAsync<WorkoutSession>(
    `SELECT * FROM workout_sessions WHERE end_time IS NOT NULL
     ORDER BY date DESC, start_time DESC LIMIT 1`
  );

  return {
    caloriesToday: nutrition.calories,
    proteinToday: nutrition.protein,
    latestWeight: weight?.weight_kg ?? null,
    workoutsThisWeek: week?.n ?? 0,
    volumeThisWeek: Math.round(week?.volume ?? 0),
    lastWorkout: last,
  };
}

export const ACTIVITY_MULTIPLIER_MAP = ACTIVITY_MULTIPLIERS;
