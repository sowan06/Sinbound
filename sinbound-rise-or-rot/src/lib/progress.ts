/**
 * Gamification side-effects: awarding XP, recalculating level titles and
 * maintaining streaks. Called from logging flows so screens stay thin.
 */

import type { SQLiteDatabase } from 'expo-sqlite';
import {
  XP_REWARDS,
  activityRankForTier,
  activityTierFromXp,
  levelFromXp,
  mainTitleForLevel,
  type XpSource,
} from './gamification';
import * as q from '../db/queries';

export interface XpResult {
  awarded: number;
  totalXp: number;
  level: number;
  title: string;
  levelledUp: boolean;
  newTitle: string | null;
}

/**
 * Award XP for a single source and refresh the derived progress fields.
 * Returns a summary the caller can use to show a level-up flourish.
 */
export async function awardXp(
  db: SQLiteDatabase,
  source: XpSource,
  options: { activity?: boolean; multiplier?: number } = {}
): Promise<XpResult> {
  const amount = Math.round(XP_REWARDS[source] * (options.multiplier ?? 1));
  const before = await q.getProgress(db);
  const prevTotal = before?.total_xp ?? 0;
  const prevLevel = levelFromXp(prevTotal);

  await q.addXp(db, amount, { awardActivity: options.activity ?? true });

  const after = await q.getProgress(db);
  const total = after?.total_xp ?? prevTotal + amount;
  const activityXp = after?.activity_xp ?? 0;
  const level = levelFromXp(total);
  const title = mainTitleForLevel(level);
  const tier = activityTierFromXp(activityXp);

  await q.setProgressFields(db, {
    current_level: level,
    main_level_title: title,
    activity_rank: activityRankForTier(tier),
  });

  return {
    awarded: amount,
    totalXp: total,
    level,
    title,
    levelledUp: level > prevLevel,
    newTitle: level > prevLevel ? title : null,
  };
}

/** Update the workout streak based on the last recorded workout date. */
export async function touchWorkoutStreak(
  db: SQLiteDatabase,
  date: string
): Promise<number> {
  const progress = await q.getProgress(db);
  const last = progress?.last_workout_date ?? null;
  let streak = progress?.workout_streak ?? 0;

  if (last === date) {
    // Already counted today.
    return streak;
  }
  if (last && q.shiftISO(last, 1) === date) {
    streak += 1;
  } else if (last && q.shiftISO(last, -1) === date) {
    // Logging for yesterday after the fact — don't break the chain.
    streak = Math.max(1, streak);
  } else {
    streak = 1;
  }

  await q.setProgressFields(db, { workout_streak: streak, last_workout_date: date });
  return streak;
}

/** Update the nutrition/weight logging streak. */
export async function touchLoggingStreak(
  db: SQLiteDatabase,
  date: string
): Promise<number> {
  const progress = await q.getProgress(db);
  const last = progress?.last_log_date ?? null;
  let streak = progress?.logging_streak ?? 0;

  if (last === date) return streak;
  if (last && q.shiftISO(last, 1) === date) {
    streak += 1;
  } else {
    streak = 1;
  }

  await q.setProgressFields(db, { logging_streak: streak, last_log_date: date });
  return streak;
}

/**
 * Best-effort achievement sweep. Unlocks anything whose condition is met and
 * returns the newly unlocked rows so the UI can celebrate them.
 */
export async function sweepAchievements(db: SQLiteDatabase) {
  const all = await q.getAchievements(db);
  const locked = all.filter((a) => !a.unlocked_at);
  if (locked.length === 0) return [];

  const sessions = await q.getRecentSessions(db, 1000);
  const progress = await q.getProgress(db);
  const prs = await q.getPersonalRecords(db);

  const weights = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM weight_logs WHERE user_id = 1'
  );
  const meals = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM food_entries WHERE user_id = 1'
  );

  const metrics: Record<string, number> = {
    workouts: sessions.length,
    meals: meals?.n ?? 0,
    streak: progress?.workout_streak ?? 0,
    prs: prs.length,
    weighins: weights?.n ?? 0,
    xp: progress?.total_xp ?? 0,
  };

  const unlocked = [];
  for (const a of locked) {
    const type = a.condition_type ?? '';
    const target = a.condition_value ?? 0;
    const current = metrics[type] ?? 0;
    if (current >= target) {
      const fresh = await q.unlockAchievement(db, a.id);
      if (fresh) {
        unlocked.push(a);
        if (a.xp_reward > 0) {
          // Achievement XP is a bonus, not activity XP.
          await q.addXp(db, a.xp_reward, { awardActivity: false });
        }
      }
    }
  }
  return unlocked;
}
