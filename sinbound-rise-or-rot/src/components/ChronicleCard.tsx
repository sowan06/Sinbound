/**
 * ChronicleCard — the training-consistency panel shown inline on the Lair.
 *
 * Replaces the old "Chronicle" nav row. It answers the same question the full
 * Chronicle page does ("have I been showing up?") but only for the current
 * month, so the dashboard stays a dashboard.
 *
 * The seal at the panel's right edge is the way through to the full page: the
 * month grid is the teaser, the seal is the door. It is a real button with an
 * accessible label, not a decorative mark that happens to be tappable.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';

import { AppText } from './AppText';
import { Panel } from './Panel';
import { ActivityHeatmap, type HeatmapSummary } from './ActivityHeatmap';
import { IconChevronRight } from './icons';
import { useQuery } from '../hooks/useQuery';
import { getDailyActivity } from '../db/queries';
import { colors, spacing } from '../theme/tokens';

/** Days of history to fetch — enough for the current month and then some. */
const WINDOW_DAYS = 70;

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

export function ChronicleCard() {
  const since = useMemo(() => isoDaysAgo(WINDOW_DAYS), []);

  const { data } = useQuery(
    (db) => getDailyActivity(db, since),
    [] as Awaited<ReturnType<typeof getDailyActivity>>,
    [since]
  );

  const [summary, setSummary] = useState<HeatmapSummary | null>(null);
  const handleSummary = useCallback((s: HeatmapSummary) => setSummary(s), []);

  // Streak walks back from today over the same activity rows the grid draws.
  const { currentStreak, trainedToday } = useMemo(() => {
    const active = new Set(data.filter((a) => a.sessions > 0).map((a) => a.date));
    const today = isoDay(new Date());
    let current = 0;
    for (let i = 0; i <= WINDOW_DAYS; i += 1) {
      if (active.has(isoDaysAgo(i))) {
        current += 1;
      } else if (i === 0) {
        // Nothing logged today yet — the day is not over, keep counting.
        continue;
      } else {
        break;
      }
    }
    return { currentStreak: current, trainedToday: active.has(today) };
  }, [data]);

  const monthName = summary?.label ?? 'This month';
  const activeDays = summary?.activeDays ?? 0;

  return (
    <Panel accent={colors.voidPurple} title={monthName.toUpperCase()} glow>
      <View style={styles.body}>
        <ActivityHeatmap
          days={data.map((a) => ({
            date: a.date,
            sessions: a.sessions,
            volume: a.volume,
          }))}
          mode="month"
          dayCells
          showFooter={false}
          onSummary={handleSummary}
        />

        {/* The seal — a wax-stamp style button through to the full page. */}
        <Pressable
          onPress={() => router.push('/progress/calendar')}
          accessibilityRole="button"
          accessibilityLabel="Open the Chronicle — the full training record"
          accessibilityHint="Shows many more months of activity"
          style={({ pressed }) => [styles.seal, pressed && styles.sealPressed]}
          // Keeps the 48dp minimum without inflating the visual stamp.
          hitSlop={10}
        >
          <View style={styles.sealInner}>
            {/* A simple wax-seal star drawn from CSS, not a font glyph, so it
                can never render as tofu. */}
            <View style={styles.sealMark}>
              <View style={[styles.sealBar, styles.sealBarV]} />
              <View style={[styles.sealBar, styles.sealBarH]} />
              <View style={[styles.sealBar, styles.sealBarD]} />
            </View>
            <IconChevronRight color={colors.voidPurple} size={12} strokeWidth={3} />
          </View>
        </Pressable>
      </View>

      {/* Text summary — colour is never the only carrier of meaning. */}
      <View style={styles.foot}>
        <AppText variant="caption">
          {activeDays === 0
            ? `No raids logged in ${monthName}.`
            : `${activeDays} active day${activeDays === 1 ? '' : 's'} · ${summary?.sessions ?? 0} session${(summary?.sessions ?? 0) === 1 ? '' : 's'}`}
        </AppText>
        <AppText
          variant="caption"
          color={trainedToday ? colors.toxicGreen : colors.ashGrey}
        >
          {currentStreak > 0
            ? `${currentStreak} day streak`
            : trainedToday
              ? 'logged today'
              : 'no chain yet'}
        </AppText>
      </View>
    </Panel>
  );
}

const SEAL = 52;

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  // ── Seal ──
  seal: {
    width: SEAL,
    height: SEAL,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    backgroundColor: colors.stoneGrey,
    borderWidth: 2,
    borderColor: colors.voidPurple,
    // Set it into the plate slightly, like a stamp pressed into wax.
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 3,
  },
  sealPressed: {
    backgroundColor: '#2A1440',
  },
  sealInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  // A three-bar asterisk: vertical, horizontal, diagonal.
  sealMark: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealBar: {
    position: 'absolute',
    backgroundColor: colors.voidPurple,
    width: 18,
    height: 2,
  },
  sealBarV: { transform: [{ rotate: '90deg' }] },
  sealBarH: {},
  sealBarD: { transform: [{ rotate: '45deg' }] },

  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
    flexWrap: 'wrap',
  },
});
