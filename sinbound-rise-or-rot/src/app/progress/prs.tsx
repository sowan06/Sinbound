/**
 * Personal records (spec §6 — progress/prs).
 *
 * Every lift ranked by best estimated 1RM, with the set that earned it.
 */

import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Chip, Divider } from '../../components/Panel';
import { EmptyState, SectionHeader, StatCard } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { getPersonalRecords } from '../../db/queries';
import { colors, muscleColors, spacing } from '../../theme/tokens';

export default function PersonalRecordsScreen() {
  const { data, loading } = useQuery(
    (db) => getPersonalRecords(db),
    [] as Awaited<ReturnType<typeof getPersonalRecords>>,
    []
  );

  const heaviest =
    data.length > 0
      ? data.reduce((max, r) => (r.estimated_1rm > max.estimated_1rm ? r : max))
      : null;

  return (
    <Screen title="Records" subtitle="Every soul claimed.">
      <View style={styles.statRow}>
        <StatCard
          label="Total Records"
          value={data.length}
          accent={colors.toxicGreen}
          hint="distinct lifts"
        />
        <StatCard
          label="Heaviest 1RM"
          value={heaviest ? Math.round(heaviest.estimated_1rm) : '—'}
          unit={heaviest ? 'kg' : undefined}
          accent={colors.hotPink}
          hint={heaviest ? heaviest.exercise_name : 'no records yet'}
        />
      </View>

      <SectionHeader title="Ranked" />

      {loading ? (
        <AppText variant="bodyMuted">Counting the fallen…</AppText>
      ) : data.length === 0 ? (
        <EmptyState
          title="No records claimed"
          message="Log some working sets and the strongest ones will crown themselves."
        />
      ) : (
        data.map((r, i) => {
          const color = r.muscle_group
            ? muscleColors[r.muscle_group] ?? colors.ashGrey
            : colors.ashGrey;
          return (
            <TouchableOpacity
              key={r.exercise_id}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Rank ${i + 1}: ${r.exercise_name}, ${r.weight_kg} kilograms for ${r.reps} reps, estimated one rep max ${r.estimated_1rm} kilograms`}
              onPress={() =>
                router.push({
                  pathname: '/progress/exercise/[id]',
                  params: { id: String(r.exercise_id) },
                })
              }
            >
              <Panel accent={i === 0 ? colors.hotPink : colors.tombGrey}>
                <View style={styles.row}>
                  <AppText
                    variant="heading"
                    color={i === 0 ? colors.hotPink : colors.ashGrey}
                    style={styles.rank}
                  >
                    {i + 1}
                  </AppText>
                  <View style={styles.info}>
                    <AppText variant="body">{r.exercise_name}</AppText>
                    <View style={styles.metaRow}>
                      {r.muscle_group ? (
                        <Chip label={r.muscle_group} color={color} />
                      ) : null}
                      <AppText variant="caption">
                        {r.weight_kg} kg × {r.reps}
                      </AppText>
                    </View>
                    <AppText variant="caption">{r.date}</AppText>
                  </View>
                  <View style={styles.stat}>
                    <AppText variant="heading" color={color}>
                      {Math.round(r.estimated_1rm)}
                    </AppText>
                    <AppText variant="caption">kg 1RM</AppText>
                  </View>
                </View>
              </Panel>
            </TouchableOpacity>
          );
        })
      )}

      {data.length > 0 ? (
        <>
          <Divider />
          <AppText variant="caption" center style={styles.foot}>
            Tap a record to open its full progression.
          </AppText>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rank: { width: 32, textAlign: 'center' },
  info: { flex: 1, gap: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stat: { alignItems: 'flex-end', gap: 2 },
  foot: { marginTop: spacing.md },
});
