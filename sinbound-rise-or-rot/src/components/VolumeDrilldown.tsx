/**
 * VolumeDrilldown — the Raid's training progress explorer.
 *
 * The brief: a chart that shows *all* muscle groups, narrows to one group, then
 * to a single exercise, covering set, rep, weight and muscle group — and the
 * user asked that progress be readable as a LINE, not just a ranking.
 *
 * So the panel has one hero chart that is always a line, and it follows the
 * drill level:
 *   1. ALL       — total weekly volume across every muscle group.
 *   2. GROUP     — weekly volume for the chosen muscle group.
 *   3. EXERCISE  — the exercise's weekly volume AND its estimated-1RM line,
 *                  plus a sets × reps × weight table.
 *
 * Below the chart sits a compact ranked selector (the bars). The bars are the
 * *control*; the line is the *story*. Splitting them this way means:
 *   - progress is legible at every level (the line),
 *   - the breakdown is still one tap away (the bars),
 *   - and the bar list never has to double as a chart, which is what made the
 *     previous version read as a ranking rather than a trend.
 *
 * Design decisions carried over:
 *   - ONE mutating panel with a breadcrumb, never push-navigation, so the user
 *     keeps their spatial anchor while drilling.
 *   - Colour is never the only channel: the line carries a legend label, the
 *     selected bar carries a leading register mark, and the chart is paired
 *     with a textual trend summary.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from './AppText';
import { Panel, Chip, Divider } from './Panel';
import { SectionHeader } from './Stats';
import { LineChart, type Series } from './Charts';
import { IconChevronRight } from './icons';
import { useQuery } from '../hooks/useQuery';
import {
  getVolumeByMuscleGroup,
  getMuscleGroupExercises,
  getExerciseProgression,
  getVolumeTrend,
  type VolumeRow,
  type VolumeTrendPoint,
} from '../db/queries';
import { colors, spacing } from '../theme/tokens';

/** How far back the explorer looks. Long enough to show a trend, short enough
 *  that the numbers describe the recent programme rather than all history. */
const WINDOW_DAYS = 180;

function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

const MUSCLE_COLORS: Record<string, string> = {
  chest: colors.bloodRed,
  back: colors.voidPurple,
  legs: colors.rustOrange,
  shoulders: colors.cyanRune,
  arms: colors.toxicGreen,
  core: colors.sulfurYellow,
};

function muscleColor(key: string): string {
  return MUSCLE_COLORS[key.toLowerCase()] ?? colors.ashGrey;
}

/** 1,234 for readability; volume can reach five figures. */
function fmt(n: number): string {
  return Math.round(n).toLocaleString();
}

export function VolumeDrilldown() {
  const since = useMemo(() => isoDaysAgo(WINDOW_DAYS), []);

  // Level 1: all muscle groups (the selector).
  const { data: groups, loading: groupsLoading } = useQuery(
    (db) => getVolumeByMuscleGroup(db, since),
    [] as VolumeRow[],
    [since]
  );

  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [exerciseId, setExerciseId] = useState<number | null>(null);

  // Level 2: exercises inside the chosen group (the selector).
  const { data: exercises } = useQuery(
    (db) =>
      groupKey ? getMuscleGroupExercises(db, groupKey, since) : Promise.resolve([] as VolumeRow[]),
    [] as VolumeRow[],
    [groupKey, since]
  );

  // Level 3: per-session progression for the chosen exercise (the table).
  const { data: progression } = useQuery(
    (db) =>
      exerciseId
        ? getExerciseProgression(db, exerciseId, since)
        : Promise.resolve([] as Awaited<ReturnType<typeof getExerciseProgression>>),
    [] as Awaited<ReturnType<typeof getExerciseProgression>>,
    [exerciseId, since]
  );

  // The hero line: weekly volume for whatever the current level covers.
  const trendFilter = useMemo(
    () => ({ sinceISO: since, muscleKey: groupKey ?? undefined, exerciseId: exerciseId ?? undefined }),
    [since, groupKey, exerciseId]
  );
  const { data: trend, loading: trendLoading } = useQuery(
    (db) => getVolumeTrend(db, trendFilter),
    [] as VolumeTrendPoint[],
    [trendFilter]
  );

  const activeGroup = useMemo(
    () => groups.find((g) => g.key === groupKey) ?? null,
    [groups, groupKey]
  );
  const activeExercise = useMemo(
    () => exercises.find((e) => Number(e.key) === exerciseId) ?? null,
    [exercises, exerciseId]
  );

  const clearExercise = useCallback(() => setExerciseId(null), []);
  const clearGroup = useCallback(() => {
    setExerciseId(null);
    setGroupKey(null);
  }, []);

  // ── Hero chart series ─────────────────────────────────────────────
  // Weeks are evenly spaced by index (the label carries the real date), so an
  // irregular training schedule does not distort the slope.
  const heroColor = exerciseId
    ? colors.bloodRed
    : groupKey
      ? muscleColor(groupKey)
      : colors.toxicGreen;

  const heroSeries: Series[] = useMemo(() => {
    const vol: Series = {
      color: heroColor,
      label: 'volume',
      points: trend.map((p, i) => ({ x: i, y: Math.round(p.volume) })),
    };
    // At the exercise level we add the strength line, so the user sees both
    // "how much work" and "how strong" trending together.
    if (exerciseId) {
      const oneRm: Series = {
        color: colors.cyanRune,
        label: '1RM',
        dashed: true,
        points: trend.map((p, i) => ({ x: i, y: p.estimated1rm })),
      };
      return [vol, oneRm];
    }
    return [vol];
  }, [trend, heroColor, exerciseId]);

  const xLabels = useMemo(
    () => ({ first: trend[0]?.label, last: trend[trend.length - 1]?.label }),
    [trend]
  );

  // Direction of the hero line — the textual summary that makes the chart
  // readable without seeing it.
  const trendDelta = useMemo(() => {
    if (trend.length < 2) return null;
    const first = trend[0].volume;
    const last = trend[trend.length - 1].volume;
    return { delta: Math.round(last - first), pct: first > 0 ? Math.round(((last - first) / first) * 100) : null };
  }, [trend]);

  // Chart width: viewport minus the screen gutter and the panel padding.
  const { width: vw } = useWindowDimensions();
  const chartW = Math.max(220, vw - spacing.md * 4);

  return (
    <>
      <SectionHeader
        title="Ledger"
        action={
          groupKey ? (
            <Pressable
              onPress={clearGroup}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back to all muscle groups"
            >
              <AppText variant="pixelSmall" color={colors.cyanRune} caps>
                Reset
              </AppText>
            </Pressable>
          ) : undefined
        }
      />

      <Panel accent={colors.rustOrange} title="Progress · 180d" glow>
        {/* ── Breadcrumb / route back ─────────────────────────────── */}
        <View style={styles.crumbs}>
          <Crumb label="All" active={!groupKey} onPress={clearGroup} />
          {activeGroup ? (
            <>
              <IconChevronRight color={colors.tombGrey} size={11} strokeWidth={3} />
              <Crumb
                label={activeGroup.label}
                active={!exerciseId}
                color={muscleColor(activeGroup.key)}
                onPress={clearExercise}
              />
            </>
          ) : null}
          {activeExercise ? (
            <>
              <IconChevronRight color={colors.tombGrey} size={11} strokeWidth={3} />
              <Crumb label={activeExercise.label} active color={colors.rustOrange} />
            </>
          ) : null}
        </View>

        <Divider />

        {/* ── HERO: the progress line (always a chart) ─────────────── */}
        <View style={styles.chartHead}>
          <AppText variant="pixelSmall" color={colors.ashGrey}>
            WEEKLY VOLUME
          </AppText>
          {trendDelta ? (
            <AppText
              variant="mono"
              color={trendDelta.delta >= 0 ? colors.toxicGreen : colors.bloodRed}
            >
              {trendDelta.delta >= 0 ? '+' : ''}
              {fmt(trendDelta.delta)} kg
              {trendDelta.pct !== null ? ` (${trendDelta.pct >= 0 ? '+' : ''}${trendDelta.pct}%)` : ''}
            </AppText>
          ) : null}
        </View>

        {trend.length === 0 ? (
          <View style={styles.chartEmpty}>
            <AppText variant="bodyMuted">
              {trendLoading
                ? 'Reading the ledger…'
                : exerciseId || groupKey
                  ? 'Not enough history here to draw a line.'
                  : 'Nothing logged yet. The ledger is blank until you lift.'}
            </AppText>
          </View>
        ) : (
          <LineChart
            series={heroSeries}
            width={chartW}
            height={168}
            yUnit="kg"
            emptyMessage="Needs two weeks of work to draw a line."
          />
        )}

        {/* X-axis captions — the two ends, so the window is dated. */}
        {trend.length > 1 ? (
          <View style={styles.axisFoot}>
            <AppText variant="caption">{xLabels.first}</AppText>
            <AppText variant="caption">{xLabels.last}</AppText>
          </View>
        ) : null}

        <Divider />

        {/* ── SELECTOR: the ranked breakdown for the current level ─── */}
        {activeExercise ? (
          <ExerciseHistory
            exercise={activeExercise}
            progression={progression}
          />
        ) : (
          <>
            {/* The strip describes the *current* level, not the whole ledger:
                sub-totalling chest at level 2 would contradict the rows below. */}
            {(() => {
              const rows = groupKey ? exercises : groups;
              const vol = rows.reduce((s, r) => s + r.volume, 0);
              const sets = rows.reduce((s, r) => s + r.sets, 0);
              return (
                <View style={styles.summaryStrip}>
                  <Metric label="Volume" value={`${fmt(vol)} kg`} accent={colors.rustOrange} />
                  <Metric label="Sets" value={fmt(sets)} accent={colors.cyanRune} />
                  <Metric
                    label={groupKey ? 'Exercises' : 'Groups'}
                    value={String(rows.length)}
                    accent={colors.toxicGreen}
                  />
                </View>
              );
            })()}

            {(() => {
              const rows = groupKey ? exercises : groups;
              if (groupsLoading && rows.length === 0) {
                return <AppText variant="bodyMuted">Reading the ledger…</AppText>;
              }
              if (rows.length === 0) {
                return (
                  <AppText variant="bodyMuted">
                    {groupKey
                      ? 'No exercises logged under this group.'
                      : 'Nothing logged yet. The ledger is blank until you lift.'}
                  </AppText>
                );
              }
              const max = Math.max(...rows.map((r) => r.volume), 1);
              return (
                <View style={styles.bars}>
                  {rows.map((row) => (
                    <VolumeBarRow
                      key={row.key}
                      row={row}
                      max={max}
                      // At level 2 the bars take the group's colour, so the list
                      // clearly belongs to the group named in the breadcrumb.
                      color={groupKey ? muscleColor(groupKey) : undefined}
                      selected={
                        groupKey ? Number(row.key) === exerciseId : row.key === groupKey
                      }
                      onPress={() => {
                        if (groupKey) setExerciseId(Number(row.key));
                        else setGroupKey(row.key);
                      }}
                    />
                  ))}
                </View>
              );
            })()}

            {groupKey ? (
              <AppText variant="caption" color={colors.ashGrey}>
                Tap an exercise to chart its progress and see its sets and reps.
              </AppText>
            ) : (
              <AppText variant="caption" color={colors.ashGrey}>
                Tap a muscle group to break it down.
              </AppText>
            )}
          </>
        )}
      </Panel>
    </>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function Crumb({
  label,
  active,
  color = colors.ashGrey,
  onPress,
}: {
  label: string;
  active?: boolean;
  color?: string;
  onPress?: () => void;
}) {
  const content = (
    <AppText
      variant="pixelSmall"
      color={active ? color : colors.tombGrey}
      caps
      numberOfLines={1}
    >
      {label}
    </AppText>
  );
  if (!onPress || active) return content;
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Back to ${label}`}>
      {content}
    </Pressable>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <View style={styles.metric}>
      <AppText variant="pixelSmall" color={colors.ashGrey}>
        {label}
      </AppText>
      <AppText variant="mono" color={accent}>
        {value}
      </AppText>
    </View>
  );
}

/** A selectable volume bar. The bar is the control; the figure is on the bar. */
function VolumeBarRow({
  row,
  max,
  selected,
  color: colorOverride,
  onPress,
}: {
  row: VolumeRow;
  max: number;
  selected: boolean;
  /** Forces the group colour at level 2; falls back to the row's own colour. */
  color?: string;
  onPress: () => void;
}) {
  const pct = Math.max(4, Math.round((row.volume / max) * 100));
  const color = colorOverride ?? muscleColor(row.key);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${row.label}: ${fmt(row.volume)} kilograms over ${row.sets} sets`}
      style={({ pressed }) => [styles.barRow, pressed && styles.barRowPressed]}
    >
      <View style={styles.barHead}>
        {/* Leading register mark doubles as the selection cue (not just colour). */}
        <View style={[styles.register, { backgroundColor: selected ? color : 'transparent' }]} />
        <AppText variant="body" numberOfLines={1} style={styles.barLabel}>
          {row.label}
        </AppText>
        <AppText variant="mono" color={color}>
          {fmt(row.volume)}
        </AppText>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <View style={styles.barMeta}>
        <AppText variant="caption">{row.sets} sets</AppText>
        <AppText variant="caption">{row.reps} reps</AppText>
        <AppText variant="caption">{row.topWeight} kg top</AppText>
      </View>
    </Pressable>
  );
}

/** Level 3: the summaries + sets × reps × weight table under the hero chart. */
function ExerciseHistory({
  exercise,
  progression,
}: {
  exercise: VolumeRow;
  progression: { date: string; topWeight: number; estimated1rm: number; sets: number; reps: number }[];
}) {
  // Most recent sessions first for the table.
  const recent = useMemo(() => [...progression].reverse().slice(0, 6), [progression]);

  return (
    <View style={styles.history}>
      <View style={styles.historyHead}>
        <View style={styles.historyTitle}>
          <Chip
            label={exercise.muscle_group ?? 'other'}
            color={muscleColor(exercise.muscle_group ?? '')}
          />
        </View>
        <AppText variant="caption" color={colors.ashGrey}>
          last {recent.length} sessions
        </AppText>
      </View>

      <View style={styles.summaryStrip}>
        <Metric label="Sets" value={String(exercise.sets)} accent={colors.cyanRune} />
        <Metric label="Reps" value={String(exercise.reps)} accent={colors.toxicGreen} />
        <Metric label="Top" value={`${exercise.topWeight}kg`} accent={colors.bloodRed} />
        <Metric label="1RM" value={`${exercise.estimated1rm}kg`} accent={colors.rustOrange} />
      </View>

      {/* ── Sets × reps × weight table ─────────────────────────── */}
      <View style={styles.table}>
        <View style={[styles.tableRow, styles.tableHeadRow]}>
          <AppText variant="pixelSmall" color={colors.ashGrey} style={styles.cellDate}>
            DATE
          </AppText>
          <AppText variant="pixelSmall" color={colors.ashGrey} style={styles.cellNum}>
            SETS
          </AppText>
          <AppText variant="pixelSmall" color={colors.ashGrey} style={styles.cellNum}>
            REPS
          </AppText>
          <AppText variant="pixelSmall" color={colors.ashGrey} style={styles.cellNum}>
            KG
          </AppText>
          <AppText variant="pixelSmall" color={colors.ashGrey} style={styles.cellNum}>
            1RM
          </AppText>
        </View>
        {recent.length === 0 ? (
          <View style={styles.tableRow}>
            <AppText variant="caption" color={colors.ashGrey}>
              No sets logged for this exercise yet.
            </AppText>
          </View>
        ) : (
          recent.map((p, i) => (
            <View
              key={p.date}
              style={[styles.tableRow, i % 2 === 0 && styles.tableRowAlt]}
            >
              <AppText variant="caption" style={styles.cellDate}>
                {p.date.slice(5)}
              </AppText>
              <AppText variant="mono" style={styles.cellNum}>
                {p.sets}
              </AppText>
              <AppText variant="mono" style={styles.cellNum}>
                {p.reps}
              </AppText>
              <AppText variant="mono" style={styles.cellNum}>
                {p.topWeight}
              </AppText>
              <AppText variant="mono" color={colors.bloodRed} style={styles.cellNum}>
                {p.estimated1rm}
              </AppText>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  crumbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
    flexWrap: 'wrap',
  },
  chartHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  chartEmpty: { paddingVertical: spacing.lg },
  axisFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  summaryStrip: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    flexWrap: 'wrap',
  },
  metric: { gap: 2 },
  bars: { gap: spacing.sm },
  barRow: { gap: 4, paddingVertical: 2 },
  barRowPressed: { opacity: 0.7 },
  barHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  register: { width: 6, height: 6 },
  barLabel: { flex: 1 },
  barTrack: {
    height: 10,
    backgroundColor: colors.voidBlack,
    borderWidth: 1,
    borderColor: colors.tombGrey,
    overflow: 'hidden',
  },
  barFill: { height: '100%' },
  barMeta: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  history: { gap: spacing.sm, marginTop: spacing.sm },
  historyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  historyTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  table: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.tombGrey,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: spacing.xs,
  },
  tableHeadRow: {
    backgroundColor: colors.dungeonGrey,
    borderBottomWidth: 1,
    borderBottomColor: colors.tombGrey,
  },
  tableRowAlt: { backgroundColor: 'rgba(255,255,255,0.02)' },
  cellDate: { flex: 1.1 },
  cellNum: { flex: 1, textAlign: 'right' },
});
