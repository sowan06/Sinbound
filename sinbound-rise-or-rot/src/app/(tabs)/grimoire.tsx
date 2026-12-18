/**
 * Grimoire — the strength record (spec §6).
 *
 * Owns the Unholy Seal: per-muscle level and the sigil that ranks every group
 * against its bodyweight threshold. Domain data lives with its domain — weight
 * trends sit on the Lair, nutrition trends on the Feast, records on the Raid.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, ProgressBar } from '../../components/Panel';
import { SectionHeader, StatCard, MuscleBar } from '../../components/Stats';
import { NavCard } from '../../components/NavCard';
import { useQuery } from '../../hooks/useQuery';
import {
  getMuscleLevelViews,
  getPersonalRecords,
  getWeightLogs,
  getProfile,
  getRecentSessions,
  mainLevelFromMuscleLevels,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { mainTitleForLevel } from '../../lib/gamification';
import { useHud } from '../../hooks/useHud';

export default function GrimoireScreen() {
  const hud = useHud('GRIMOIRE');
  const { data } = useQuery(
    async (db) => {
      const [profile, weights, prs, sessions] = await Promise.all([
        getProfile(db),
        getWeightLogs(db, 30),
        getPersonalRecords(db),
        getRecentSessions(db, 100),
      ]);
      const muscles = await getMuscleLevelViews(db, profile?.current_weight_kg ?? 0);
      return { profile, weights, prs, sessions, muscles };
    },
    {
      profile: null as Awaited<ReturnType<typeof getProfile>>,
      weights: [] as Awaited<ReturnType<typeof getWeightLogs>>,
      prs: [] as Awaited<ReturnType<typeof getPersonalRecords>>,
      sessions: [] as Awaited<ReturnType<typeof getRecentSessions>>,
      muscles: [] as Awaited<ReturnType<typeof getMuscleLevelViews>>,
    },
    []
  );

  const mainLevel = mainLevelFromMuscleLevels(data.muscles);

  const weightChange = (() => {
    if (data.weights.length < 2) return null;
    return (
      Math.round((data.weights[0].weight_kg - data.weights[data.weights.length - 1].weight_kg) * 10) /
      10
    );
  })();

  const volume = data.sessions.reduce((s, x) => s + (x.total_volume ?? 0), 0);

  return (
    <Screen title="The Grimoire" subtitle="Every sin is recorded." hud={hud} decorKey="GRIMOIRE">
      <View style={styles.statRow}>
        <StatCard
          label="Main Level"
          value={mainLevel}
          accent={colors.bloodRed}
          hint={mainTitleForLevel(mainLevel)}
        />
        <StatCard
          label="Records"
          value={data.prs.length}
          accent={colors.toxicGreen}
          hint="Distinct lifts"
        />
      </View>

      <View style={styles.statRow}>
        <StatCard
          label="30d Weight"
          value={weightChange === null ? '--' : `${weightChange > 0 ? '+' : ''}${weightChange}`}
          unit={weightChange === null ? undefined : 'kg'}
          accent={colors.cyanRune}
          hint={
            weightChange === null
              ? 'Not enough weigh-ins'
              : `${data.weights.length} weigh-ins`
          }
        />
        <StatCard
          label="Total Moved"
          value={Math.round(volume).toLocaleString()}
          unit="kg"
          accent={colors.rustOrange}
          hint={`${data.sessions.length} raids`}
        />
      </View>

      {/* ── Muscle overview ──────────────────────────────────────── */}
      <SectionHeader title="Strength" />
      <NavCard
        label="Unholy Seal"
        hint="Muscle level sigil — every group, ranked"
        accent={colors.bloodRed}
        onPress={() => router.push('/progress/unholy-seal')}
        style={styles.navCard}
      />
      <Panel accent={colors.bloodRed} title="Muscle Levels">
        {data.muscles.length === 0 ? (
          <AppText variant="bodyMuted">No data yet. Lift something.</AppText>
        ) : (
          <View style={styles.muscleList}>
            {data.muscles.map((m) => (
              <MuscleBar
                key={m.group.key}
                name={m.group.name}
                level={m.level}
                ratio={m.ratio}
                nextRatio={m.nextRatio}
                estimated1rm={m.estimated_1rm}
              />
            ))}
          </View>
        )}
      </Panel>

      {/* ── Recent progress bar ──────────────────────────────────── */}
      <SectionHeader title="Consistency" />
      <Panel accent={colors.voidPurple}>
        <AppText variant="caption">
          {data.sessions.length} completed raids on record
        </AppText>
        <ProgressBar
          ratio={Math.min(1, data.sessions.length / 100)}
          color={colors.voidPurple}
          height={10}
          style={styles.consistencyBar}
        />
        <AppText variant="caption">
          {data.sessions.length >= 100
            ? 'Century of Rot achieved.'
            : `${100 - data.sessions.length} more to the Century of Rot`}
        </AppText>
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  muscleList: { paddingTop: spacing.sm },
  navCard: { marginBottom: spacing.sm },
  consistencyBar: { marginVertical: spacing.sm },
});
