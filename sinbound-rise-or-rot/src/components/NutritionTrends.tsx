/**
 * NutritionTrends — the intake charts used on the Feast screen.
 *
 * Replaces the old dedicated `/progress/calories` and `/progress/macros`
 * screens. Both charts live here, inline, directly under the macro rings where
 * the day's numbers already are:
 *   - a compact bar chart of daily calories against the active target,
 *   - a compact multi-series line chart of the three macros.
 *
 * Both use `compact` chart mode, which drops the y-axis column and gridlines so
 * the plot fills the card at ~110px tall. The exact figures are carried by the
 * stat row and captions rather than by axis ticks — the chart's job here is the
 * shape of the trend, not precise read-off.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from './AppText';
import { Panel } from './Panel';
import { BarChart, LineChart } from './Charts';
import { useQuery } from '../hooks/useQuery';
import { getNutritionTrend, getActiveGoal } from '../db/queries';
import { colors, spacing } from '../theme/tokens';

/** Days of nutrition history the charts cover. */
const RANGE_DAYS = 30;
const CHART_H = 110;

export function NutritionTrends() {
  const { width } = useWindowDimensions();

  const { data } = useQuery(
    async (db) => {
      const [trend, goal] = await Promise.all([
        getNutritionTrend(db, RANGE_DAYS),
        getActiveGoal(db),
      ]);
      return { trend, goal };
    },
    {
      trend: [] as Awaited<ReturnType<typeof getNutritionTrend>>,
      goal: null as Awaited<ReturnType<typeof getActiveGoal>>,
    },
    []
  );

  const target = data.goal?.calorie_target_kcal ?? null;
  const chartWidth = Math.max(180, width - spacing.md * 4);

  const bars = useMemo(
    () =>
      data.trend.map((d) => ({
        label: d.date.slice(5),
        value: Math.round(d.calories),
      })),
    [data.trend]
  );

  const macroSeries = useMemo(
    () => [
      {
        color: colors.toxicGreen,
        label: 'Protein',
        points: data.trend.map((d, i) => ({ x: i, y: Math.round(d.protein) })),
      },
      {
        color: colors.cyanRune,
        label: 'Carbs',
        points: data.trend.map((d, i) => ({ x: i, y: Math.round(d.carbs) })),
      },
      {
        color: colors.sulfurYellow,
        label: 'Fats',
        points: data.trend.map((d, i) => ({ x: i, y: Math.round(d.fats) })),
      },
    ],
    [data.trend]
  );

  const days = data.trend.length;
  const avgCalories =
    days > 0
      ? Math.round(data.trend.reduce((s, d) => s + d.calories, 0) / days)
      : 0;

  const avg = useMemo(() => {
    if (days === 0) return { protein: 0, carbs: 0, fats: 0 };
    const sum = data.trend.reduce(
      (acc, d) => ({
        protein: acc.protein + d.protein,
        carbs: acc.carbs + d.carbs,
        fats: acc.fats + d.fats,
      }),
      { protein: 0, carbs: 0, fats: 0 }
    );
    return {
      protein: Math.round(sum.protein / days),
      carbs: Math.round(sum.carbs / days),
      fats: Math.round(sum.fats / days),
    };
  }, [data.trend, days]);

  const overUnder =
    target !== null && days > 0
      ? avgCalories - target
      : null;

  return (
    <>
      {/* ── Calories ─────────────────────────────────────────────── */}
      <Panel accent={colors.rustOrange} title={`Calories · ${RANGE_DAYS}d`}>
        <View style={styles.head}>
          <AppText variant="mono" color={colors.rustOrange} style={styles.big}>
            {days > 0 ? avgCalories.toLocaleString() : '--'}
          </AppText>
          <View style={styles.headRight}>
            <AppText variant="label">
              {target !== null ? `avg / ${Math.round(target)} target` : 'daily average'}
            </AppText>
            {overUnder !== null ? (
              <AppText
                variant="caption"
                color={overUnder > 0 ? colors.rustOrange : colors.toxicGreen}
              >
                {overUnder > 0
                  ? `${overUnder} over target`
                  : `${Math.abs(overUnder)} under target`}
              </AppText>
            ) : (
              <AppText variant="caption">{days} day{days === 1 ? '' : 's'} logged</AppText>
            )}
          </View>
        </View>

        <View style={styles.chartWrap}>
          <BarChart
            data={bars}
            width={chartWidth}
            height={CHART_H}
            color={colors.rustOrange}
            target={target ?? undefined}
            compact
            emptyMessage="Log a meal to paint the first bar."
          />
        </View>
        <AppText variant="caption" style={styles.note}>
          {bars.length > 0
            ? 'The green dashes mark your target. Days with nothing eaten are simply absent.'
            : 'Nothing logged yet in the window.'}
        </AppText>
      </Panel>

      {/* ── Macros ───────────────────────────────────────────────── */}
      <Panel accent={colors.toxicGreen} title={`Macros · ${RANGE_DAYS}d`}>
        <View style={styles.head}>
          <AppText variant="mono" color={colors.toxicGreen} style={styles.big}>
            {days > 0 ? avg.protein : '--'}
          </AppText>
          <View style={styles.headRight}>
            <AppText variant="label">avg protein / day</AppText>
            <AppText variant="caption">
              C {days > 0 ? avg.carbs : '--'}g · F {days > 0 ? avg.fats : '--'}g
            </AppText>
          </View>
        </View>

        <View style={styles.chartWrap}>
          <LineChart
            series={macroSeries}
            width={chartWidth}
            height={CHART_H}
            compact
            emptyMessage="Log meals to trace your macros."
          />
        </View>
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  big: { fontSize: 26 },
  headRight: { alignItems: 'flex-end', flexShrink: 1 },
  chartWrap: { marginVertical: spacing.xs },
  note: { marginTop: spacing.sm },
});
