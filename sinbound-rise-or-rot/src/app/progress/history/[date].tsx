/**
 * Workout history for a date (spec §6 — progress/history/[date]).
 *
 * Read-only: every session recorded on that date, with its sets laid bare.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip, Divider } from '../../../components/Panel';
import { EmptyState } from '../../../components/Stats';
import { useQuery } from '../../../hooks/useQuery';
import {
  getSessionsOnDate,
  getSessionSetsDetailed,
  type SetWithExercise,
} from '../../../db/queries';
import { colors, muscleColors, spacing } from '../../../theme/tokens';

function formatDuration(seconds: number | null): string {
  const total = Math.max(0, Math.round(seconds ?? 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface SessionBundle {
  id: number;
  name: string;
  durationSeconds: number | null;
  totalVolume: number | null;
  xpEarned: number;
  sets: SetWithExercise[];
}

export default function HistoryDateScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date ?? '';

  const { data, loading } = useQuery(
    async (db) => {
      if (!date) return [] as SessionBundle[];
      const sessions = await getSessionsOnDate(db, date);
      const bundles: SessionBundle[] = [];
      for (const s of sessions) {
        const sets = await getSessionSetsDetailed(db, s.id);
        bundles.push({
          id: s.id,
          name: s.name,
          durationSeconds: s.duration_seconds,
          totalVolume: s.total_volume,
          xpEarned: s.xp_earned,
          sets,
        });
      }
      return bundles;
    },
    [] as SessionBundle[],
    [date]
  );

  const grouped = useMemo(
    () =>
      data.map((b) => {
        const map = new Map<
          number,
          { name: string; muscle: string | null; sets: SetWithExercise[] }
        >();
        for (const s of b.sets) {
          const entry =
            map.get(s.exercise_id) ?? { name: s.exercise_name, muscle: s.muscle_group, sets: [] };
          entry.sets.push(s);
          map.set(s.exercise_id, entry);
        }
        return { session: b, groups: [...map.values()] };
      }),
    [data]
  );

  return (
    <Screen title={`Raids of ${date || 'unknown'}`} subtitle="The record for this day.">
      {loading ? (
        <AppText variant="bodyMuted">Unsealing the day…</AppText>
      ) : data.length === 0 ? (
        <EmptyState
          title="No raids that day"
          message="The pit was silent. Only dust and regret."
        />
      ) : (
        grouped.map(({ session, groups }) => (
          <Panel key={session.id} accent={colors.bloodRed} title={session.name}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCell}>
                <AppText variant="pixelSmall" caps>
                  Duration
                </AppText>
                <AppText variant="body" color={colors.cyanRune}>
                  {formatDuration(session.durationSeconds)}
                </AppText>
              </View>
              <View style={styles.summaryCell}>
                <AppText variant="pixelSmall" caps>
                  Volume
                </AppText>
                <AppText variant="body" color={colors.rustOrange}>
                  {Math.round(session.totalVolume ?? 0).toLocaleString()} kg
                </AppText>
              </View>
              <View style={styles.summaryCell}>
                <AppText variant="pixelSmall" caps>
                  XP
                </AppText>
                <AppText variant="body" color={colors.toxicGreen}>
                  +{session.xpEarned}
                </AppText>
              </View>
            </View>

            {groups.length === 0 ? (
              <AppText variant="bodyMuted" style={styles.noSets}>
                No sets were recorded.
              </AppText>
            ) : (
              groups.map((g) => (
                <View key={g.name} style={styles.groupBlock}>
                  <Divider />
                  <View style={styles.groupHead}>
                    <AppText variant="body">{g.name}</AppText>
                    {g.muscle ? (
                      <Chip
                        label={g.muscle}
                        color={muscleColors[g.muscle] ?? colors.ashGrey}
                      />
                    ) : null}
                  </View>
                  {g.sets.map((s) => (
                    <View key={s.id} style={styles.setRow}>
                      <AppText variant="caption">
                        #{s.set_number}
                        {s.is_warmup ? ' warm' : ''}
                      </AppText>
                      <AppText variant="mono">
                        {s.weight_kg ?? 0} kg × {s.reps ?? 0}
                      </AppText>
                      {s.is_pr ? <Chip label="PR" color={colors.hotPink} /> : null}
                    </View>
                  ))}
                </View>
              ))
            )}
          </Panel>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: {
    flexDirection: 'row',
    paddingBottom: spacing.sm,
  },
  summaryCell: { flex: 1, gap: 2 },
  noSets: { marginTop: spacing.sm },
  groupBlock: { marginTop: spacing.xs },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
    minHeight: 36,
  },
});
