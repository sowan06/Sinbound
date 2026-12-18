/**
 * Post-workout recap (spec §6 — workout/summary).
 *
 * Reads a finished session and its sets, then presents the spoils: duration,
 * working sets, total volume, the exercise breakdown, and any PRs claimed.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider, Chip } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { EmptyState } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import {
  getSession,
  getSessionSetsDetailed,
  type SetWithExercise,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';

function formatDuration(seconds: number | null): string {
  const total = Math.max(0, Math.round(seconds ?? 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface ExerciseGroup {
  exerciseId: number;
  name: string;
  muscleGroup: string | null;
  sets: SetWithExercise[];
}

export default function WorkoutSummaryScreen() {
  const params = useLocalSearchParams<{ sessionId?: string }>();
  const sessionId = params.sessionId ? Number(params.sessionId) : NaN;

  const { data, loading } = useQuery(
    async (db) => {
      if (!Number.isFinite(sessionId)) {
        return { session: null, sets: [] as SetWithExercise[] };
      }
      const [session, sets] = await Promise.all([
        getSession(db, sessionId),
        getSessionSetsDetailed(db, sessionId),
      ]);
      return { session, sets };
    },
    {
      session: null as Awaited<ReturnType<typeof getSession>>,
      sets: [] as SetWithExercise[],
    },
    [sessionId]
  );

  const groups = useMemo<ExerciseGroup[]>(() => {
    const map = new Map<number, ExerciseGroup>();
    for (const s of data.sets) {
      const entry =
        map.get(s.exercise_id) ??
        ({
          exerciseId: s.exercise_id,
          name: s.exercise_name,
          muscleGroup: s.muscle_group,
          sets: [],
        } satisfies ExerciseGroup);
      entry.sets.push(s);
      map.set(s.exercise_id, entry);
    }
    return [...map.values()];
  }, [data.sets]);

  const workingSets = data.sets.filter((s) => !s.is_warmup);
  const totalVolume = workingSets.reduce((sum, s) => sum + (s.volume ?? 0), 0);
  const prSets = data.sets.filter((s) => s.is_pr);

  if (loading) {
    return (
      <Screen title="Spoils" subtitle={FLAVOR.workoutComplete} scanlines={false}>
        <AppText variant="bodyMuted">Tallying the carnage…</AppText>
      </Screen>
    );
  }

  if (!data.session) {
    return (
      <Screen title="Spoils" subtitle={FLAVOR.workoutComplete} scanlines={false}>
        <EmptyState
          title="No such raid"
          message="The record of this slaughter has been lost to the abyss."
          action={
            <PixelButton
              label="Return to the Lair"
              variant="secondary"
              onPress={() => router.replace('/(tabs)/lair')}
            />
          }
        />
      </Screen>
    );
  }

  const session = data.session;

  return (
    <Screen title={session.name} subtitle={FLAVOR.workoutComplete}>
      {/* ── Headline totals ─────────────────────────────────────── */}
      <Panel accent={colors.toxicGreen} title="The Reckoning">
        <View style={styles.totalsRow}>
          <View style={styles.totalCell}>
            <AppText variant="pixelSmall" caps>
              Duration
            </AppText>
            <AppText variant="heading" color={colors.cyanRune}>
              {formatDuration(session.duration_seconds)}
            </AppText>
          </View>
          <View style={styles.totalCell}>
            <AppText variant="pixelSmall" caps>
              Sets
            </AppText>
            <AppText variant="heading" color={colors.toxicGreen}>
              {workingSets.length}
            </AppText>
          </View>
          <View style={styles.totalCell}>
            <AppText variant="pixelSmall" caps>
              Volume
            </AppText>
            <AppText variant="heading" color={colors.rustOrange}>
              {Math.round(totalVolume).toLocaleString()}
            </AppText>
          </View>
        </View>
        <Divider />
        <View style={styles.metaRow}>
          <AppText variant="caption">{session.date}</AppText>
          <AppText variant="caption" color={colors.toxicGreen}>
            +{session.xp_earned} XP
          </AppText>
        </View>
      </Panel>

      {/* ── PR celebration ──────────────────────────────────────── */}
      {prSets.length > 0 ? (
        <Panel accent={colors.hotPink} style={styles.prPanel}>
          <AppText variant="pixel" color={colors.hotPink} center caps>
            {FLAVOR.prHit}
          </AppText>
          <View style={styles.prList}>
            {prSets.map((s) => (
              <AppText
                key={s.id}
                variant="body"
                color={colors.hotPink}
                center
              >
                {s.exercise_name} — {s.weight_kg} kg × {s.reps}
              </AppText>
            ))}
          </View>
        </Panel>
      ) : null}

      {/* ── Exercise breakdown ──────────────────────────────────── */}
      <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
        What Was Moved
      </AppText>
      {groups.length === 0 ? (
        <EmptyState
          title="Nothing recorded"
          message="No sets were logged. The pit remembers the empty."
        />
      ) : (
        groups.map((g) => (
          <Panel
            key={g.exerciseId}
            accent={colors.tombGrey}
            title={g.name}
          >
            <View style={styles.chipRow}>
              {g.muscleGroup ? (
                <Chip label={g.muscleGroup} color={colors.bloodRed} />
              ) : null}
              <Chip
                label={`${g.sets.filter((s) => !s.is_warmup).length} sets`}
                color={colors.ashGrey}
              />
            </View>
            {g.sets.map((s, i) => (
              <View key={s.id}>
                {i > 0 ? <Divider /> : null}
                <View style={styles.setRow}>
                  <AppText variant="caption">
                    #{s.set_number}
                    {s.is_warmup ? ' warm' : ''}
                  </AppText>
                  <AppText variant="mono">
                    {s.weight_kg ?? 0} kg × {s.reps ?? 0}
                  </AppText>
                  {s.is_pr ? <Chip label="PR" color={colors.hotPink} /> : null}
                </View>
              </View>
            ))}
          </Panel>
        ))
      )}

      {/* ── Actions ─────────────────────────────────────────────── */}
      <View style={styles.actions}>
        <PixelButton
          label="Return to the Lair"
          size="lg"
          block
          onPress={() => router.replace('/(tabs)/lair')}
        />
        <PixelButton
          label="View History"
          variant="secondary"
          block
          onPress={() =>
            router.push({
              pathname: '/progress/history/[date]',
              params: { date: session.date },
            })
          }
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  totalsRow: {
    flexDirection: 'row',
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  totalCell: { flex: 1, alignItems: 'center', gap: spacing.xs },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  prPanel: { marginTop: spacing.md, gap: spacing.sm },
  prList: { gap: spacing.xs },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.sm },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
});
