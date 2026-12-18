/**
 * Lair — the dashboard (spec §6).
 *
 * Surfaces the day at a glance: character level + XP, today's fuel, weight
 * trend, streak, quests, and an entry point into a raid.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, ProgressBar, Chip } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { CharacterCard } from '../../components/CharacterCard';
import { MacroBar, SectionHeader, StatCard } from '../../components/Stats';
import { WeightTrend } from '../../components/WeightTrend';
import { ChronicleCard } from '../../components/ChronicleCard';
import { useQuery } from '../../hooks/useQuery';
import {
  getActiveGoal,
  getDashboardStats,
  getProgress,
  getProfile,
  getTodaysQuests,
  todayISO,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { ritualGreeting, tauntForDay } from '../../lib/flavor';
import { xpProgress, muscleTitleForLevel } from '../../lib/gamification';

export default function LairScreen() {
  const date = todayISO();

  const { data, loading } = useQuery(
    async (db) => {
      const [profile, goal, progress, stats, quests] = await Promise.all([
        getProfile(db),
        getActiveGoal(db),
        getProgress(db),
        getDashboardStats(db, date),
        getTodaysQuests(db, date),
      ]);
      return { profile, goal, progress, stats, quests };
    },
    {
      profile: null as Awaited<ReturnType<typeof getProfile>>,
      goal: null as Awaited<ReturnType<typeof getActiveGoal>>,
      progress: null as Awaited<ReturnType<typeof getProgress>>,
      stats: null as Awaited<ReturnType<typeof getDashboardStats>> | null,
      quests: [] as Awaited<ReturnType<typeof getTodaysQuests>>,
    },
    [date]
  );

  const hour = new Date().getHours();
  const greeting = ritualGreeting(hour);

  const xp = useMemo(
    () => xpProgress(data.progress?.total_xp ?? 0),
    [data.progress?.total_xp]
  );

  const calorieTarget =
    data.goal?.calorie_target_kcal ?? data.profile?.calorie_target_kcal ?? 0;
  const calorieRatio =
    calorieTarget > 0 ? data.stats?.caloriesToday ?? 0 : 0;

  const openQuests = data.quests.filter((q) => !q.completed);
  const doneQuests = data.quests.filter((q) => q.completed);

  if (loading || !data.profile) {
    return (
      <Screen title="The Lair" subtitle="Stirring…">
        <Panel accent={colors.tombGrey}>
          <AppText variant="bodyMuted">Reading the bones…</AppText>
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen
      title={data.profile.name ? `Hail, ${data.profile.name}` : 'The Lair'}
      subtitle={greeting}
      decorKey="LAIR"
      hud={{
        level: xp.level,
        xpInto: xp.intoLevel,
        xpSpan: xp.levelSpan,
        streak: data.progress?.workout_streak ?? 0,
        tag: 'LAIR',
      }}
    >
      {/* ── Character profile (refs example9–11) ─────────────────────
          The framed portrait + labelled stat sheet replaces the old banner:
          same footprint, but it states *who* the character is (rank, streak,
          body, goal) rather than only level + XP. Taps through to Avatar,
          which is where those fields are edited. */}
      <CharacterCard
        name={data.profile.name ?? ''}
        level={xp.level}
        title={data.progress?.main_level_title ?? 'Roadkill'}
        rank={data.progress?.activity_rank ?? 'Damned'}
        totalXp={data.progress?.total_xp ?? 0}
        xpIntoLevel={xp.intoLevel}
        xpLevelSpan={xp.levelSpan}
        xpRatio={xp.ratio}
        streak={data.progress?.workout_streak ?? 0}
        nextTitle={xp.level < 10 ? muscleTitleForLevel(xp.level + 1) : null}
        heightCm={data.profile.height_cm}
        weightKg={data.profile.current_weight_kg}
        goal={data.profile.goal}
      />

      {/* ── Vitals ───────────────────────────────────────────────── */}
      <SectionHeader title="Vitals" />
      <View style={styles.statRow}>
        <StatCard
          label="Raids 7d"
          value={data.stats?.workoutsThisWeek ?? 0}
          accent={colors.toxicGreen}
          hint={`${(data.stats?.volumeThisWeek ?? 0).toLocaleString()} kg moved`}
        />
        <StatCard
          label="Streak"
          value={data.progress?.workout_streak ?? 0}
          unit="days"
          accent={colors.rustOrange}
          hint={
            (data.progress?.workout_streak ?? 0) > 0
              ? 'keep the chain'
              : 'no chain yet'
          }
        />
      </View>

      {/* ── Body ─────────────────────────────────────────────────── */}
      <SectionHeader title="Body" />
      <WeightTrend />

      {/* ── Time ─────────────────────────────────────────────────── */}
      <SectionHeader title="Time" />
      <ChronicleCard />

      {/* ── Today's fuel ─────────────────────────────────────────── */}
      <SectionHeader
        title="Feast Status"
        action={
          <PixelButton
            label="Log"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/nutrition/add')}
          />
        }
      />
      <Panel accent={colors.rustOrange} title="Today's Offering">
        {calorieTarget > 0 ? (
          <View style={styles.fuelBody}>
            <View style={styles.fuelHead}>
              <AppText variant="mono" color={colors.rustOrange}>
                {Math.round(calorieRatio)}
              </AppText>
              <AppText variant="label">/ {Math.round(calorieTarget)} kcal</AppText>
            </View>
            <ProgressBar
              ratio={calorieRatio / calorieTarget}
              color={colors.rustOrange}
              height={10}
            />
            <View style={styles.macroGroup}>
              <MacroBar
                label="P"
                value={data.stats?.proteinToday ?? 0}
                target={data.goal?.protein_g ?? 0}
                color={colors.toxicGreen}
              />
              <MacroBar
                label="C"
                value={0}
                target={data.goal?.carbs_g ?? 0}
                color={colors.cyanRune}
              />
              <MacroBar
                label="F"
                value={0}
                target={data.goal?.fats_g ?? 0}
                color={colors.sulfurYellow}
              />
            </View>
            <AppText variant="caption" style={styles.fuelNote}>
              Carbs and fats fill in once meals are logged — the Lair only shows
              protein live.
            </AppText>
          </View>
        ) : (
          <AppText variant="bodyMuted">
            No targets set. Visit Avatar → Goals to decree your intake.
          </AppText>
        )}
      </Panel>

      {/* ── Action ───────────────────────────────────────────────── */}
      <View style={styles.cta}>
        <PixelButton
          label="Descend Into the Raid Pit"
          size="lg"
          block
          onPress={() => router.push('/raid')}
        />
        <PixelButton
          label="Quick Weigh-In"
          variant="secondary"
          block
          onPress={() => router.push('/add-weight')}
        />
      </View>

      {/* ── Quests ───────────────────────────────────────────────── */}
      <SectionHeader
        title="Blood Contracts"
        action={
          <PixelButton
            label="All"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/profile/quests')}
          />
        }
      />
      <Panel accent={colors.voidPurple} flush>
        {data.quests.length === 0 ? (
          <View style={styles.questEmpty}>
            <AppText variant="bodyMuted">No contracts posted today.</AppText>
          </View>
        ) : (
          [...openQuests, ...doneQuests].slice(0, 4).map((quest, i) => (
            <View
              key={quest.id}
              style={[
                styles.questRow,
                i > 0 ? { borderTopWidth: 1, borderTopColor: colors.tombGrey } : null,
              ]}
            >
              <View style={styles.questText}>
                <AppText
                  variant="body"
                  color={quest.completed ? colors.tombGrey : colors.boneWhite}
                  style={quest.completed ? styles.struck : undefined}
                >
                  {quest.title}
                </AppText>
                <AppText variant="caption">{quest.description}</AppText>
              </View>
              <Chip
                label={quest.completed ? 'PAID' : `+${quest.xp_reward}`}
                color={quest.completed ? colors.toxicGreen : colors.voidPurple}
              />
            </View>
          ))
        )}
      </Panel>

      <AppText variant="caption" center style={styles.taunt}>
        {tauntForDay(new Date().getDate())}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', gap: spacing.sm },
  fuelBody: { gap: spacing.sm, paddingTop: spacing.sm },
  fuelHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  macroGroup: { gap: spacing.sm, marginTop: spacing.sm },
  fuelNote: { marginTop: spacing.xs },
  cta: { marginTop: spacing.xl, gap: spacing.sm },
  questRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    gap: spacing.md,
  },
  questText: { flex: 1, gap: 2 },
  questEmpty: { padding: spacing.md },
  struck: { textDecorationLine: 'line-through' },
  taunt: { marginTop: spacing.xl, paddingHorizontal: spacing.lg },
});
