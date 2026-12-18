/**
 * Goals overview (spec §6 — profile/goals).
 *
 * A read-only summary of the current TDEE, calorie target and macro split,
 * with the effective date of the active goal. Editing happens on the nutrition
 * goals screen — this is the entry point that points there.
 */

import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider, Chip } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { MacroBar, StatCard } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { getActiveGoal, getProfile } from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';

export default function ProfileGoalsScreen() {
  const { data, loading } = useQuery(
    async (db) => {
      const [profile, goal] = await Promise.all([getProfile(db), getActiveGoal(db)]);
      return { profile, goal };
    },
    {
      profile: null as Awaited<ReturnType<typeof getProfile>>,
      goal: null as Awaited<ReturnType<typeof getActiveGoal>>,
    },
    []
  );

  if (loading) {
    return (
      <Screen title="Goals" subtitle="Consulting the decree…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  const tdee = data.profile?.tdee_kcal ?? 0;
  const goal = data.goal;

  return (
    <Screen title="Goals" subtitle="Your current decree.">
      <View style={styles.statRow}>
        <StatCard
          label="TDEE"
          value={tdee > 0 ? Math.round(tdee) : 0}
          unit="kcal"
          accent={colors.rustOrange}
          hint="Maintenance burn"
        />
        <StatCard
          label="Target"
          value={goal ? Math.round(goal.calorie_target_kcal) : 0}
          unit="kcal"
          accent={colors.bloodRed}
          hint="Daily intake"
        />
      </View>

      <Panel accent={colors.sulfurYellow} title="Macro Split" style={styles.block}>
        {goal ? (
          <>
            <MacroBar
              label="Protein"
              value={goal.protein_g}
              target={goal.protein_g}
              color={colors.toxicGreen}
            />
            <MacroBar
              label="Carbs"
              value={goal.carbs_g}
              target={goal.carbs_g}
              color={colors.cyanRune}
            />
            <MacroBar
              label="Fats"
              value={goal.fats_g}
              target={goal.fats_g}
              color={colors.sulfurYellow}
            />
            <Divider />
            <View style={styles.metaRow}>
              <AppText variant="caption">Effective</AppText>
              <AppText variant="caption" color={colors.ashGrey}>
                {goal.effective_date}
              </AppText>
            </View>
            {data.profile?.goal ? (
              <View style={styles.metaRow}>
                <AppText variant="caption">Phase</AppText>
                <Chip label={data.profile.goal} color={colors.toxicGreen} />
              </View>
            ) : null}
          </>
        ) : (
          <AppText variant="bodyMuted">
            No active goal set. Seal one to give the Feast its targets.
          </AppText>
        )}
      </Panel>

      <View style={styles.actions}>
        <PixelButton
          label="Edit Goals"
          block
          onPress={() => router.push('/nutrition/goals')}
          accessibilityHint="Open the nutrition goals editor"
        />
        <PixelButton
          label="Macro Method"
          variant="secondary"
          block
          onPress={() => router.push('/profile/macro-method')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  block: { marginTop: spacing.md, gap: spacing.md },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
