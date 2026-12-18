/**
 * Trophies of the Damned (spec §6 — profile/achievements).
 *
 * Unlocked achievements sort first (the query does this), and each carries its
 * XP reward plus the date it fell. Locked rows are dimmed rather than hidden so
 * the user can see what remains.
 */

import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, ProgressBar } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { EmptyState, SectionHeader, StatCard } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { getAchievements } from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';

export default function AchievementsScreen() {
  const { data, loading } = useQuery(
    (db) => getAchievements(db),
    [] as Awaited<ReturnType<typeof getAchievements>>,
    []
  );

  const { unlocked, total, ratio } = useMemo(() => {
    const u = data.filter((a) => a.unlocked_at).length;
    const t = data.length;
    return { unlocked: u, total: t, ratio: t > 0 ? u / t : 0 };
  }, [data]);

  if (loading) {
    return (
      <Screen title="Trophies of the Damned" subtitle="Counting the spoils…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  if (total === 0) {
    return (
      <Screen title="Trophies of the Damned" subtitle="Nothing claimed">
        <EmptyState
          title="No trophies recorded"
          message="The catalogue is empty. Keep raiding and one may appear."
          action={<PixelButton label="Back" variant="ghost" onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      title="Trophies of the Damned"
      subtitle={`${unlocked} of ${total} claimed`}
    >
      <View style={styles.statRow}>
        <StatCard
          label="Unlocked"
          value={unlocked}
          accent={colors.sulfurYellow}
          hint="Trophies claimed"
        />
        <StatCard label="Total" value={total} accent={colors.boneWhite} hint="In the catalogue" />
      </View>

      <Panel accent={colors.sulfurYellow} style={styles.progressPanel}>
        <ProgressBar ratio={ratio} color={colors.sulfurYellow} height={10} />
        <AppText variant="caption" style={styles.progressNote}>
          {Math.round(ratio * 100)}% of the collection claimed.
        </AppText>
      </Panel>

      <SectionHeader title="Ledger" />
      <View style={styles.list}>
        {data.map((a) => {
          const isUnlocked = !!a.unlocked_at;
          const accent = isUnlocked ? colors.sulfurYellow : colors.tombGrey;
          return (
            <Panel key={a.id} accent={accent}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <AppText
                    variant="body"
                    color={isUnlocked ? colors.boneWhite : colors.tombGrey}
                  >
                    {a.name}
                  </AppText>
                  <AppText variant="caption" color={isUnlocked ? colors.ashGrey : colors.tombGrey}>
                    {a.description ?? 'No description.'}
                  </AppText>
                  <AppText variant="pixelSmall" color={accent} caps style={styles.meta}>
                    {a.xp_reward > 0 ? `+${a.xp_reward} XP` : 'no reward'}
                  </AppText>
                </View>
                <View style={styles.rowRight}>
                  {isUnlocked ? (
                    <AppText variant="caption" color={colors.toxicGreen}>
                      {a.unlocked_at}
                    </AppText>
                  ) : (
                    <AppText variant="pixelSmall" color={colors.tombGrey} caps>
                      Locked
                    </AppText>
                  )}
                </View>
              </View>
            </Panel>
          );
        })}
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
  progressPanel: { marginTop: spacing.sm, gap: spacing.sm },
  progressNote: { marginTop: spacing.xs },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: spacing.xs },
  rowRight: { alignItems: 'flex-end' },
  meta: { marginTop: spacing.xs },
});
