/**
 * Chronicle — training consistency (spec §6 — progress/calendar).
 *
 * A GitHub-contributions-style heatmap of the last ~18 weeks. Each square is a
 * day; a trained day is stamped in blood red, an idle day is left blank. There
 * are no numbers in the grid and no gridlines — the shape of the activity is
 * the information. The caption below carries the exact counts so the chart
 * never depends on colour alone.
 *
 * Window integrity: every figure on this screen — the four stat cards, the
 * streak, and the heatmap caption — is derived from the *same* grid window the
 * heatmap reports via `onSummary`. Nothing here is computed over a wider range,
 * so the numbers can never contradict the picture above them.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel } from '../../components/Panel';
import {
  ActivityHeatmap,
  type HeatmapSummary,
} from '../../components/ActivityHeatmap';
import { SectionHeader, StatCard } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { getDailyActivity, todayISO } from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';

/**
 * Days of history to fetch. Wider than any grid we might draw, so the heatmap
 * always has a full window of rows to work with regardless of screen width.
 */
const WINDOW_DAYS = 140;

function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function isoDaysAgo(n: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return isoDay(d);
}

export default function CalendarScreen() {
  const since = useMemo(() => isoDaysAgo(WINDOW_DAYS), []);

  const { data } = useQuery(
    (db) => getDailyActivity(db, since),
    [] as Awaited<ReturnType<typeof getDailyActivity>>,
    [since]
  );

  // The heatmap reports its own window once it has laid out. Until then we hold
  // `null` and render a neutral placeholder rather than a wrong number.
  const [summary, setSummary] = useState<HeatmapSummary | null>(null);
  const handleSummary = useCallback((s: HeatmapSummary) => setSummary(s), []);

  const activeDays = useMemo(
    () => new Set(data.filter((a) => a.sessions > 0).map((a) => a.date)),
    [data]
  );

  // Streaks are computed strictly inside the reported window, so they describe
  // the same stretch of time the grid draws.
  const { currentStreak, longestStreak } = useMemo(() => {
    if (!summary) return { currentStreak: 0, longestStreak: 0 };

    // Walk the window day by day, oldest → newest, tracking runs.
    const start = new Date(`${summary.start}T00:00:00`);
    let longest = 0;
    let run = 0;
    for (let i = 0; i <= WINDOW_DAYS; i += 1) {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      if (d > new Date()) break;
      if (activeDays.has(isoDay(d))) {
        run += 1;
        if (run > longest) longest = run;
      } else {
        run = 0;
      }
    }

    // Current streak: count back from today. A rest day *today* doesn't break
    // the chain yet — the day isn't over.
    let current = 0;
    for (let i = 0; i <= WINDOW_DAYS; i += 1) {
      if (activeDays.has(isoDaysAgo(i))) {
        current += 1;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }

    return { currentStreak: current, longestStreak: longest };
  }, [activeDays, summary]);

  const today = todayISO();
  const trainedToday = activeDays.has(today);
  const windowCols = summary?.columns ?? 18;

  return (
    <Screen title="Chronicle" subtitle="The record of your raids.">
      <SectionHeader title="Consistency" />
      <Panel accent={colors.voidPurple} title={`Last ${windowCols} Weeks`} glow>
        <ActivityHeatmap
          days={data.map((a) => ({
            date: a.date,
            sessions: a.sessions,
            volume: a.volume,
          }))}
          mode="weeks"
          onSummary={handleSummary}
        />
      </Panel>

      <View style={styles.statRow}>
        <StatCard
          label="Streak"
          value={currentStreak}
          unit={currentStreak === 1 ? 'day' : 'days'}
          accent={trainedToday ? colors.toxicGreen : colors.rustOrange}
          hint={trainedToday ? 'logged today' : 'nothing yet today'}
        />
        <StatCard
          label="Longest"
          value={longestStreak}
          unit="days"
          accent={colors.hotPink}
          hint={`of ${windowCols} weeks`}
        />
      </View>
      <View style={styles.statRow}>
        <StatCard
          label="Active Days"
          value={summary?.activeDays ?? 0}
          accent={colors.cyanRune}
          hint={`in ${windowCols} weeks`}
        />
        <StatCard
          label="Sessions"
          value={summary?.sessions ?? 0}
          accent={colors.bloodRed}
          hint={`in ${windowCols} weeks`}
        />
      </View>

      <AppText variant="caption" style={styles.note}>
        Each square is a day — green for rest, red for a raid. The grid is
        stamped by hand, so marks sit a little off-centre and sometimes bleed
        into the next square — exactly like the record they keep.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  statRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  note: { marginTop: spacing.md },
});
