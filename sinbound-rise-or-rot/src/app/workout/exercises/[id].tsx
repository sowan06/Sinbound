/**
 * Exercise detail (spec §6 — workout/exercises/[id]).
 *
 * Reference card for one lift: how it is performed, the best estimated 1RM
 * ever recorded, and the progression of that estimate over time.
 */

import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip, Divider } from '../../../components/Panel';
import { LineChart, BarChart } from '../../../components/Charts';
import { EmptyState, SectionHeader, StatCard } from '../../../components/Stats';
import { useQuery } from '../../../hooks/useQuery';
import {
  getExercise,
  getExerciseSeries,
  getBest1RM,
  getPersonalRecords,
} from '../../../db/queries';
import { colors, muscleColors, spacing } from '../../../theme/tokens';
import { estimate1RM } from '../../../lib/fitness';

const H_PADDING = spacing.md;

export default function ExerciseDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const exerciseId = params.id ? Number(params.id) : NaN;
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(200, width - H_PADDING * 2);

  const { data, loading } = useQuery(
    async (db) => {
      if (!Number.isFinite(exerciseId)) {
        return { exercise: null, series: [], best: 0, pr: null };
      }
      const [exercise, series, best, prs] = await Promise.all([
        getExercise(db, exerciseId),
        getExerciseSeries(db, exerciseId),
        getBest1RM(db, exerciseId),
        getPersonalRecords(db),
      ]);
      const pr = prs.find((p) => p.exercise_id === exerciseId) ?? null;
      return { exercise, series, best, pr };
    },
    {
      exercise: null as Awaited<ReturnType<typeof getExercise>>,
      series: [] as Awaited<ReturnType<typeof getExerciseSeries>>,
      best: 0,
      pr: null as Awaited<ReturnType<typeof getPersonalRecords>>[number] | null,
    },
    [exerciseId]
  );

  // Estimated 1RM per logged set, plotted oldest → newest by index.
  const oneRmPoints = useMemo(
    () =>
      data.series.map((p, i) => ({
        x: i,
        y: Math.round(estimate1RM(p.weight_kg, p.reps) * 10) / 10,
      })),
    [data.series]
  );

  // Best set weight per date, for the secondary bar chart.
  const bestPerDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of data.series) {
      const prev = map.get(p.date) ?? 0;
      if (p.weight_kg > prev) map.set(p.date, p.weight_kg);
    }
    return [...map.entries()].map(([date, value]) => ({
      label: date.slice(5),
      value,
    }));
  }, [data.series]);

  if (loading) {
    return (
      <Screen title="Exercise" scanlines={false}>
        <AppText variant="bodyMuted">Unearthing the record…</AppText>
      </Screen>
    );
  }

  if (!data.exercise) {
    return (
      <Screen title="Exercise" scanlines={false}>
        <EmptyState
          title="Unknown beast"
          message="This exercise does not exist in the armoury."
        />
      </Screen>
    );
  }

  const ex = data.exercise;
  const color = ex.muscle_group
    ? muscleColors[ex.muscle_group] ?? colors.ashGrey
    : colors.ashGrey;

  return (
    <Screen title={ex.name} subtitle={ex.category ?? 'uncategorised'}>
      <View style={styles.chipRow}>
        {ex.muscle_group ? <Chip label={ex.muscle_group} color={color} /> : null}
        {ex.equipment ? <Chip label={ex.equipment} color={colors.cyanRune} /> : null}
        {ex.is_custom ? <Chip label="custom" color={colors.hotPink} /> : null}
      </View>

      <View style={styles.statRow}>
        <StatCard
          label="Best 1RM"
          value={data.best > 0 ? Math.round(data.best) : '—'}
          unit={data.best > 0 ? 'kg' : undefined}
          accent={color}
          hint="Estimated from your best set"
        />
        <StatCard
          label="PR Set"
          value={data.pr ? `${data.pr.weight_kg}` : '—'}
          unit={data.pr ? 'kg' : undefined}
          accent={colors.hotPink}
          hint={data.pr ? `${data.pr.reps} reps on ${data.pr.date}` : 'No record yet'}
        />
      </View>

      {ex.instructions ? (
        <Panel accent={color} title="Rite" style={styles.instructions}>
          <AppText variant="body">{ex.instructions}</AppText>
        </Panel>
      ) : (
        <Panel accent={colors.tombGrey} title="Rite" style={styles.instructions}>
          <AppText variant="bodyMuted">
            No instructions recorded. Improvise, and suffer for it.
          </AppText>
        </Panel>
      )}

      <SectionHeader title="Estimated 1RM Over Time" />
      <Panel accent={color} flush padded={false} style={styles.chartPanel}>
        <LineChart
          series={[{ color, points: oneRmPoints, label: 'est. 1RM' }]}
          width={chartWidth - spacing.md * 2}
          yUnit="kg"
          emptyMessage="Log at least two sets to trace your ascent."
        />
      </Panel>
      <AppText variant="caption" style={styles.caption}>
        {oneRmPoints.length >= 2
          ? `${oneRmPoints.length} sets charted. Latest estimate ${oneRmPoints[oneRmPoints.length - 1].y} kg against a best of ${Math.round(data.best)} kg.`
          : 'Not enough history for a trend yet.'}
      </AppText>

      <SectionHeader title="Heaviest Set Per Day" />
      <Panel accent={colors.rustOrange} flush padded={false} style={styles.chartPanel}>
        <BarChart
          data={bestPerDate}
          width={chartWidth - spacing.md * 2}
          color={colors.rustOrange}
          emptyMessage="No working sets recorded."
        />
      </Panel>

      <Divider />
      <AppText variant="caption" center style={styles.foot}>
        {data.series.length} working sets across{' '}
        {new Set(data.series.map((p) => p.date)).size} days.
      </AppText>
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
  statRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  instructions: { marginBottom: spacing.sm },
  chartPanel: { paddingVertical: spacing.sm, alignItems: 'center' },
  caption: { marginTop: spacing.sm },
  foot: { marginTop: spacing.md },
});
