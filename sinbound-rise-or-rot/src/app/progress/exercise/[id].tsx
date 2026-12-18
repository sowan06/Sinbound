/**
 * Per-exercise progress (spec §6 — progress/exercise/[id]).
 *
 * The lift seen from the Grimoire's side: best 1RM, the record set, the ascent
 * of the estimate over time, and a table of recent sets.
 */

import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip, Divider } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { LineChart } from '../../../components/Charts';
import { EmptyState, SectionHeader, StatCard } from '../../../components/Stats';
import { useQuery } from '../../../hooks/useQuery';
import {
  getExercise,
  getExerciseSeries,
  getExerciseHistory,
  getBest1RM,
  getPersonalRecords,
} from '../../../db/queries';
import { colors, muscleColors, spacing } from '../../../theme/tokens';
import { estimate1RM } from '../../../lib/fitness';

const H_PADDING = spacing.md;

export default function ExerciseProgressScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const exerciseId = params.id ? Number(params.id) : NaN;
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(200, width - H_PADDING * 2);

  const { data, loading } = useQuery(
    async (db) => {
      if (!Number.isFinite(exerciseId)) {
        return {
          exercise: null,
          series: [] as Awaited<ReturnType<typeof getExerciseSeries>>,
          history: [] as Awaited<ReturnType<typeof getExerciseHistory>>,
          best: 0,
          pr: null,
        };
      }
      const [exercise, series, history, best, prs] = await Promise.all([
        getExercise(db, exerciseId),
        getExerciseSeries(db, exerciseId),
        getExerciseHistory(db, exerciseId, 20),
        getBest1RM(db, exerciseId),
        getPersonalRecords(db),
      ]);
      const pr = prs.find((p) => p.exercise_id === exerciseId) ?? null;
      return { exercise, series, history, best, pr };
    },
    {
      exercise: null as Awaited<ReturnType<typeof getExercise>>,
      series: [] as Awaited<ReturnType<typeof getExerciseSeries>>,
      history: [] as Awaited<ReturnType<typeof getExerciseHistory>>,
      best: 0,
      pr: null as Awaited<ReturnType<typeof getPersonalRecords>>[number] | null,
    },
    [exerciseId]
  );

  const points = useMemo(
    () =>
      data.series.map((p, i) => ({
        x: i,
        y: Math.round(estimate1RM(p.weight_kg, p.reps) * 10) / 10,
      })),
    [data.series]
  );

  if (loading) {
    return (
      <Screen title="Progress" scanlines={false}>
        <AppText variant="bodyMuted">Weighing the record…</AppText>
      </Screen>
    );
  }

  if (!data.exercise) {
    return (
      <Screen title="Progress" scanlines={false}>
        <EmptyState
          title="Unknown lift"
          message="No exercise matches that identity."
        />
      </Screen>
    );
  }

  const ex = data.exercise;
  const color = ex.muscle_group
    ? muscleColors[ex.muscle_group] ?? colors.ashGrey
    : colors.ashGrey;

  return (
    <Screen title={ex.name} subtitle="Progress of the lift">
      <View style={styles.chipRow}>
        {ex.muscle_group ? <Chip label={ex.muscle_group} color={color} /> : null}
        {ex.equipment ? <Chip label={ex.equipment} color={colors.cyanRune} /> : null}
      </View>

      <View style={styles.statRow}>
        <StatCard
          label="Best 1RM"
          value={data.best > 0 ? Math.round(data.best) : '—'}
          unit={data.best > 0 ? 'kg' : undefined}
          accent={color}
          hint="Estimate across all history"
        />
        <StatCard
          label="PR Set"
          value={data.pr ? `${data.pr.weight_kg}×${data.pr.reps}` : '—'}
          accent={colors.hotPink}
          hint={data.pr ? data.pr.date : 'No record yet'}
        />
      </View>

      <SectionHeader title="Estimated 1RM Over Time" />
      <Panel accent={color} flush padded={false} style={styles.chartPanel}>
        <LineChart
          series={[{ color, points, label: 'est. 1RM' }]}
          width={chartWidth - spacing.md * 2}
          yUnit="kg"
          emptyMessage="Two or more logged sets are needed to draw the ascent."
        />
      </Panel>
      <AppText variant="caption" style={styles.caption}>
        {points.length >= 2
          ? `${points.length} sets charted, from ${points[0].y} kg to ${points[points.length - 1].y} kg estimated.`
          : 'Not enough history to plot a trend.'}
      </AppText>

      <SectionHeader title="Recent Sets" />
      {data.history.length === 0 ? (
        <EmptyState
          title="No sets recorded"
          message="This lift has never been attempted. Log one to begin."
        />
      ) : (
        <Panel accent={colors.tombGrey} flush>
          {data.history.map((s, i) => (
            <View key={s.id}>
              {i > 0 ? <Divider /> : null}
              <View style={styles.setRow}>
                <AppText variant="caption" style={styles.dateCol}>
                  {s.date}
                </AppText>
                <AppText variant="mono">
                  {s.weight_kg ?? 0} kg × {s.reps ?? 0}
                </AppText>
                <AppText variant="caption" color={color}>
                  {Math.round(estimate1RM(s.weight_kg ?? 0, s.reps ?? 0))} est.
                </AppText>
              </View>
            </View>
          ))}
        </Panel>
      )}

      <View style={styles.actions}>
        <PixelButton
          label="Exercise Detail"
          variant="secondary"
          block
          onPress={() =>
            router.push({
              pathname: '/workout/exercises/[id]',
              params: { id: String(ex.id) },
            })
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  chartPanel: { paddingVertical: spacing.sm, alignItems: 'center' },
  caption: { marginTop: spacing.sm },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    gap: spacing.sm,
    minHeight: 44,
  },
  dateCol: { flex: 1 },
  actions: { marginTop: spacing.xl },
});
