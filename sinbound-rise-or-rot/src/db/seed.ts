/**
 * Seed catalogue: exercise library, achievements, and quests.
 * Titles and flavour follow spec §4, §5 and §11.
 */

import type { SQLiteDatabase } from 'expo-sqlite';

interface SeedExercise {
  name: string;
  category: string;
  muscle: string;
  equipment: string;
  instructions: string;
}

/** A starter library covering every muscle group in spec §5. */
export const SEED_EXERCISES: SeedExercise[] = [
  // ── Chest ──────────────────────────────────────────────────────
  { name: 'Barbell Bench Press', category: 'compound', muscle: 'chest', equipment: 'barbell', instructions: 'Lie flat, grip just outside shoulder width, lower to mid-chest, press to lockout.' },
  { name: 'Incline Dumbbell Press', category: 'compound', muscle: 'chest', equipment: 'dumbbell', instructions: 'Set bench to 30°. Press dumbbells from chest level to lockout above the sternum.' },
  { name: 'Cable Fly', category: 'isolation', muscle: 'chest', equipment: 'cable', instructions: 'Slight forward lean, sweep the handles together in front of the chest, squeeze.' },
  { name: 'Push-Up', category: 'compound', muscle: 'chest', equipment: 'bodyweight', instructions: 'Hands under shoulders, body rigid, lower until the chest nearly brushes the floor.' },
  { name: 'Dips', category: 'compound', muscle: 'chest', equipment: 'bodyweight', instructions: 'Lean forward slightly, lower until the shoulders break parallel, press back up.' },

  // ── Back ───────────────────────────────────────────────────────
  { name: 'Deadlift', category: 'compound', muscle: 'back', equipment: 'barbell', instructions: 'Hinge at the hips, flat back, bar over mid-foot, drive the floor away and lock out.' },
  { name: 'Barbell Row', category: 'compound', muscle: 'back', equipment: 'barbell', instructions: 'Hinge to ~45°, pull the bar to the lower ribs, control the descent.' },
  { name: 'Lat Pulldown', category: 'compound', muscle: 'back', equipment: 'cable', instructions: 'Grip wide, drive elbows down and back, pull to the upper chest.' },
  { name: 'Pull-Up', category: 'compound', muscle: 'back', equipment: 'bodyweight', instructions: 'Hang fully, pull the chest to the bar without swinging, lower under control.' },
  { name: 'Seated Cable Row', category: 'compound', muscle: 'back', equipment: 'cable', instructions: 'Sit tall, pull the handle to the navel, retract the shoulder blades.' },

  // ── Legs ───────────────────────────────────────────────────────
  { name: 'Back Squat', category: 'compound', muscle: 'legs', equipment: 'barbell', instructions: 'Bar on the upper traps, brace, sit between the hips to depth, drive up.' },
  { name: 'Front Squat', category: 'compound', muscle: 'legs', equipment: 'barbell', instructions: 'Bar on the front delts, elbows high, squat upright to depth.' },
  { name: 'Romanian Deadlift', category: 'compound', muscle: 'legs', equipment: 'barbell', instructions: 'Slight knee bend, push the hips back, feel the hamstring stretch, return.' },
  { name: 'Leg Press', category: 'compound', muscle: 'legs', equipment: 'machine', instructions: 'Feet shoulder width, lower to ~90° at the knee, press without locking hard.' },
  { name: 'Bulgarian Split Squat', category: 'compound', muscle: 'legs', equipment: 'dumbbell', instructions: 'Rear foot elevated, drop straight down on the front leg, drive up.' },
  { name: 'Standing Calf Raise', category: 'isolation', muscle: 'legs', equipment: 'machine', instructions: 'Full stretch at the bottom, rise onto the balls of the feet, pause at the top.' },

  // ── Shoulders ──────────────────────────────────────────────────
  { name: 'Overhead Press', category: 'compound', muscle: 'shoulders', equipment: 'barbell', instructions: 'Bar at the collarbone, brace the core, press overhead to lockout.' },
  { name: 'Seated Dumbbell Press', category: 'compound', muscle: 'shoulders', equipment: 'dumbbell', instructions: 'Press dumbbells overhead from ear height, keep the ribs down.' },
  { name: 'Lateral Raise', category: 'isolation', muscle: 'shoulders', equipment: 'dumbbell', instructions: 'Raise to shoulder height with a slight elbow bend, lead with the elbows.' },
  { name: 'Face Pull', category: 'isolation', muscle: 'shoulders', equipment: 'cable', instructions: 'Pull the rope toward the face, externally rotate, squeeze the rear delts.' },

  // ── Arms ───────────────────────────────────────────────────────
  { name: 'Barbell Curl', category: 'isolation', muscle: 'arms', equipment: 'barbell', instructions: 'Elbows pinned to the sides, curl to full contraction, lower slowly.' },
  { name: 'Dumbbell Curl', category: 'isolation', muscle: 'arms', equipment: 'dumbbell', instructions: 'Supinate as you curl, no swing, control the eccentric.' },
  { name: 'Hammer Curl', category: 'isolation', muscle: 'arms', equipment: 'dumbbell', instructions: 'Neutral grip throughout, curl to shoulder height.' },
  { name: 'Triceps Pushdown', category: 'isolation', muscle: 'arms', equipment: 'cable', instructions: 'Elbows fixed, extend fully, squeeze the triceps at the bottom.' },
  { name: 'Skull Crusher', category: 'isolation', muscle: 'arms', equipment: 'barbell', instructions: 'Lower the bar toward the forehead by bending the elbows, extend back up.' },
  { name: 'Close-Grip Bench Press', category: 'compound', muscle: 'arms', equipment: 'barbell', instructions: 'Shoulder-width grip, tuck the elbows, press to lockout.' },

  // ── Core ───────────────────────────────────────────────────────
  { name: 'Hanging Leg Raise', category: 'isolation', muscle: 'core', equipment: 'bodyweight', instructions: 'Hang with control, raise the legs to hip height or above, lower without swinging.' },
  { name: 'Cable Crunch', category: 'isolation', muscle: 'core', equipment: 'cable', instructions: 'Kneel, crunch the ribcage toward the pelvis, avoid pulling with the arms.' },
  { name: 'Plank', category: 'isolation', muscle: 'core', equipment: 'bodyweight', instructions: 'Elbows under shoulders, glutes tight, hold a rigid line.' },
  { name: 'Ab Wheel Rollout', category: 'compound', muscle: 'core', equipment: 'other', instructions: 'Roll out keeping the ribs down, extend as far as control allows, pull back.' },
];

const SEED_ACHIEVEMENTS: {
  name: string;
  description: string;
  icon: string;
  condition_type: string;
  condition_value: number;
  xp_reward: number;
}[] = [
  { name: 'First Blood', description: 'Complete your first raid.', icon: 'droplet', condition_type: 'workouts', condition_value: 1, xp_reward: 50 },
  { name: 'Ten Riots', description: 'Complete 10 workouts.', icon: 'flame', condition_type: 'workouts', condition_value: 10, xp_reward: 100 },
  { name: 'Fifty Fathoms', description: 'Complete 50 workouts.', icon: 'skull', condition_type: 'workouts', condition_value: 50, xp_reward: 300 },
  { name: 'Century of Rot', description: 'Complete 100 workouts.', icon: 'crown', condition_type: 'workouts', condition_value: 100, xp_reward: 750 },
  { name: 'Steel Ledger', description: 'Log 100 meals.', icon: 'scroll', condition_type: 'meals', condition_value: 100, xp_reward: 150 },
  { name: 'Blood Debt', description: 'Reach a 7-day streak.', icon: 'flame', condition_type: 'streak', condition_value: 7, xp_reward: 100 },
  { name: 'Unbroken', description: 'Reach a 30-day streak.', icon: 'shield', condition_type: 'streak', condition_value: 30, xp_reward: 400 },
  { name: 'Iron Ascension', description: 'Claim 10 personal records.', icon: 'sword', condition_type: 'prs', condition_value: 10, xp_reward: 250 },
  { name: 'Scales of Fate', description: 'Log your weight 30 times.', icon: 'scales', condition_type: 'weighins', condition_value: 30, xp_reward: 150 },
  { name: 'Acolyte Rising', description: 'Reach 1,000 total XP.', icon: 'star', condition_type: 'xp', condition_value: 1000, xp_reward: 0 },
];

const SEED_QUESTS: {
  title: string;
  description: string;
  quest_type: string;
  condition_type: string;
  condition_value: number;
  xp_reward: number;
}[] = [
  { title: 'The Iron Tithe', description: 'Complete one raid today.', quest_type: 'daily', condition_type: 'workouts_today', condition_value: 1, xp_reward: 30 },
  { title: 'Feast of Flesh', description: 'Log 3 meals today.', quest_type: 'daily', condition_type: 'meals_today', condition_value: 3, xp_reward: 30 },
  { title: 'Blood Remembered', description: 'Log your weight today.', quest_type: 'daily', condition_type: 'weighin_today', condition_value: 1, xp_reward: 20 },
  { title: 'Sate the Blood God', description: 'Hit your calorie target today.', quest_type: 'daily', condition_type: 'calorie_goal', condition_value: 1, xp_reward: 30 },
  { title: 'Tithe of Protein', description: 'Hit your protein target today.', quest_type: 'daily', condition_type: 'protein_goal', condition_value: 1, xp_reward: 30 },
  { title: 'Four Rites', description: 'Complete 4 raids this week.', quest_type: 'weekly', condition_type: 'workouts_week', condition_value: 4, xp_reward: 60 },
];

/**
 * Seed exercises, achievements and quests.
 * Idempotent: each block checks for existing rows first.
 */
export async function seedCatalogues(db: SQLiteDatabase): Promise<void> {
  const exCount = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM exercises'
  );
  if ((exCount?.n ?? 0) === 0) {
    for (const e of SEED_EXERCISES) {
      await db.runAsync(
        `INSERT INTO exercises (name, category, muscle_group, equipment, instructions, is_custom, created_by_user_id)
         VALUES (?, ?, ?, ?, ?, 0, 0)`,
        [e.name, e.category, e.muscle, e.equipment, e.instructions]
      );
    }
  }

  const achCount = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM achievements'
  );
  if ((achCount?.n ?? 0) === 0) {
    for (const a of SEED_ACHIEVEMENTS) {
      await db.runAsync(
        `INSERT INTO achievements (name, description, icon, condition_type, condition_value, xp_reward)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [a.name, a.description, a.icon, a.condition_type, a.condition_value, a.xp_reward]
      );
    }
  }

  const questCount = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM quests'
  );
  if ((questCount?.n ?? 0) === 0) {
    for (const q of SEED_QUESTS) {
      await db.runAsync(
        `INSERT INTO quests (title, description, quest_type, condition_type, condition_value, xp_reward)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [q.title, q.description, q.quest_type, q.condition_type, q.condition_value, q.xp_reward]
      );
    }
  }
}
