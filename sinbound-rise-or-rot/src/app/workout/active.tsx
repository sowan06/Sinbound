/**
 * Active workout (spec §6 — workout/active).
 *
 * The core logging loop: pick an exercise, log sets, rest between them.
 *
 * Rest timer design notes:
 *  - Implemented with a wall-clock deadline, not a decrementing counter, so it
 *    stays accurate if JS is blocked or the app is backgrounded.
 *  - Cancels on unmount so no interval leaks when the user navigates away.
 *  - Uses an interval only while a rest is active.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider, Chip, ProgressBar } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { Field, Segment } from '../../components/Field';
import { EmptyState } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import {
  deleteSet,
  finishSession,
  getBest1RM,
  getExercises,
  getSessionSetsDetailed,
  getTemplate,
  getTemplateExercises,
  logSet,
  startSession,
  todayISO,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';
import { estimate1RM } from '../../lib/fitness';
import { awardXp, sweepAchievements, touchWorkoutStreak } from '../../lib/progress';

interface DraftSet {
  exerciseId: number;
  exerciseName: string;
  weight: string;
  reps: string;
  rpe: string;
}

export default function ActiveWorkoutScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ templateId?: string }>();
  const templateId = params.templateId ? Number(params.templateId) : null;

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionName, setSessionName] = useState('Unnamed Raid');
  const [startedAt] = useState(() => Date.now());

  // Rest timer state
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  // Wall-clock ms captured by the ticker below; never read from Date.now() in
  // render, which would make rendering impure.
  const [now, setNow] = useState<number>(() => Date.now());
  const restRemaining = useMemo(
    () => (restEndsAt === null ? 0 : Math.max(0, Math.ceil((restEndsAt - now) / 1000))),
    [restEndsAt, now]
  );
  const elapsedMs = useMemo(() => Math.max(0, now - startedAt), [now, startedAt]);

  const [draft, setDraft] = useState<DraftSet>({
    exerciseId: 0,
    exerciseName: '',
    weight: '',
    reps: '',
    rpe: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [prFlash, setPrFlash] = useState<string | null>(null);
  const [prFlashVisible, setPrFlashVisible] = useState(false);
  const [finishing, setFinishing] = useState(false);

  /* ── Create the session once ─────────────────────────────────── */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (sessionId !== null) return;
      try {
        let name = 'Unnamed Raid';
        if (templateId) {
          const t = await getTemplate(db, templateId);
          if (t) name = t.name;
        }
        const id = await startSession(db, {
          name,
          template_id: templateId,
          date: todayISO(),
        });
        if (!cancelled) {
          setSessionId(id);
          setSessionName(name);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not begin.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, templateId, sessionId]);

  /* ── Data ────────────────────────────────────────────────────── */
  const { data, reload } = useQuery(
    async (d) => {
      const exercises = await getExercises(d);
      const logged = sessionId ? await getSessionSetsDetailed(d, sessionId) : [];
      const plan = templateId ? await getTemplateExercises(d, templateId) : [];
      return { exercises, logged, plan };
    },
    {
      exercises: [] as Awaited<ReturnType<typeof getExercises>>,
      logged: [] as Awaited<ReturnType<typeof getSessionSetsDetailed>>,
      plan: [] as Awaited<ReturnType<typeof getTemplateExercises>>,
    },
    [sessionId, templateId]
  );

  /* ── Clock ticker ────────────────────────────────────────────── */
  // One interval drives both the rest countdown and the elapsed-time readout.
  // All Date.now() reads happen inside the interval callback (updating an
  // external system), keeping render pure. Rest completion — state change plus
  // haptics — fires from the same callback, not from an effect body.
  const restEndsAtRef = useRef<number | null>(null);
  useEffect(() => {
    restEndsAtRef.current = restEndsAt;
  }, [restEndsAt]);

  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const endsAt = restEndsAtRef.current;
      if (endsAt !== null && t >= endsAt) {
        setRestEndsAt(null);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning
        ).catch(() => {});
      }
    }, 250);
    return () => clearInterval(id);
  }, []);

  const startRest = useCallback((seconds: number) => {
    setRestTotal(seconds);
    setRestEndsAt(Date.now() + seconds * 1000);
  }, []);

  const skipRest = useCallback(() => {
    setRestEndsAt(null);
  }, []);

  /* ── Group logged sets by exercise ───────────────────────────── */
  const logged = data.logged;
  const grouped = useMemo(() => {
    const map = new Map<
      number,
      { name: string; sets: typeof logged }
    >();
    for (const s of logged) {
      const entry = map.get(s.exercise_id) ?? { name: s.exercise_name, sets: [] };
      entry.sets.push(s);
      map.set(s.exercise_id, entry);
    }
    return [...map.entries()];
  }, [logged]);

  const totalVolume = data.logged
    .filter((s) => !s.is_warmup)
    .reduce((sum, s) => sum + (s.volume ?? 0), 0);

  const workingSets = data.logged.filter((s) => !s.is_warmup).length;

  /* ── Set logging ─────────────────────────────────────────────── */
  const logCurrentSet = async () => {
    if (!sessionId) return;
    if (!draft.exerciseId) {
      setError('Choose an exercise first.');
      return;
    }
    const weight = Number(draft.weight);
    const reps = Number(draft.reps);
    if (!weight || weight <= 0) {
      setError('Enter a weight above 0.');
      return;
    }
    if (!reps || reps <= 0) {
      setError('Enter at least one rep.');
      return;
    }
    setError(null);

    try {
      // PR detection compares estimated 1RM against history.
      const previousBest = await getBest1RM(db, draft.exerciseId);
      const thisOneRm = estimate1RM(weight, reps);
      const isPr = previousBest > 0 && thisOneRm > previousBest * 1.001;

      const nextSetNumber =
        data.logged.filter((s) => s.exercise_id === draft.exerciseId).length + 1;

      await logSet(db, {
        sessionId,
        exerciseId: draft.exerciseId,
        setNumber: nextSetNumber,
        weightKg: weight,
        reps,
        rpe: draft.rpe ? Number(draft.rpe) : null,
        isWarmup: false,
        isPr,
      });

      if (isPr) {
        await awardXp(db, 'new_pr');
        setPrFlash(FLAVOR.prHit);
        setPrFlashVisible(true);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
        setTimeout(() => setPrFlashVisible(false), 2500);
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }

      // Default rest is 90s; template entries override it.
      const planned = data.plan.find((p) => p.exercise_id === draft.exerciseId);
      startRest(planned?.rest_seconds ?? 90);

      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The set was rejected.');
    }
  };

  const removeSet = async (id: number) => {
    await deleteSet(db, id);
    reload();
  };

  const finish = async () => {
    if (!sessionId) return;
    if (workingSets === 0) {
      setError('No working sets logged. The pit demands evidence.');
      return;
    }
    setFinishing(true);
    try {
      const durationSeconds = Math.round((Date.now() - startedAt) / 1000);
      await finishSession(db, sessionId, {
        durationSeconds,
        xpEarned: 50,
      });
      await touchWorkoutStreak(db, todayISO());
      await awardXp(db, 'workout_complete');
      await sweepAchievements(db);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      router.replace({
        pathname: '/workout/summary',
        params: { sessionId: String(sessionId) },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish.');
      setFinishing(false);
    }
  };

  const settings = data.exercises;

  return (
    <Screen
      title={sessionName}
      subtitle={FLAVOR.startWorkout}
      headerRight={
        <PixelButton label="Finish" size="sm" variant="danger" onPress={finish} disabled={finishing} />
      }
    >
      {/* ── PR flash ─────────────────────────────────────────────── */}
      {prFlashVisible && prFlash ? (
        <Panel accent={colors.hotPink} style={styles.prFlash}>
          <AppText variant="pixel" color={colors.hotPink} center caps>
            {prFlash}
          </AppText>
        </Panel>
      ) : null}

      {/* ── Rest timer ───────────────────────────────────────────── */}
      {restEndsAt !== null ? (
        <Panel accent={colors.cyanRune} title={FLAVOR.restTimer}>
          <View style={styles.restBody}>
            <AppText variant="display" color={colors.cyanRune} center>
              {Math.floor(restRemaining / 60)}:
              {String(restRemaining % 60).padStart(2, '0')}
            </AppText>
            <ProgressBar
              ratio={restTotal > 0 ? restRemaining / restTotal : 0}
              color={colors.cyanRune}
              height={10}
              style={styles.restBar}
            />
            <PixelButton label="Skip Rest" variant="ghost" size="sm" block={false} onPress={skipRest} />
          </View>
        </Panel>
      ) : null}

      {/* ── Live totals ──────────────────────────────────────────── */}
      <View style={styles.totalsRow}>
        <View style={styles.totalCell}>
          <AppText variant="pixelSmall" caps>
            Sets
          </AppText>
          <AppText variant="heading" color={colors.toxicGreen}>
            {workingSets}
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
        <View style={styles.totalCell}>
          <AppText variant="pixelSmall" caps>
            Elapsed
          </AppText>
          <AppText variant="heading">
            {Math.floor(elapsedMs / 60000)}m
          </AppText>
        </View>
      </View>

      {/* ── Plan reminder ────────────────────────────────────────── */}
      {data.plan.length > 0 ? (
        <Panel accent={colors.voidPurple} title="Planned">
          {data.plan.map((p, i) => (
            <View key={p.id}>
              {i > 0 ? <Divider /> : null}
              <TouchableOpacity
                onPress={() =>
                  setDraft((d) => ({
                    ...d,
                    exerciseId: p.exercise_id,
                    exerciseName: p.exercise_name,
                  }))
                }
                accessibilityRole="button"
                accessibilityLabel={`Select ${p.exercise_name}`}
              >
                <View style={styles.planRow}>
                  <AppText variant="body">{p.exercise_name}</AppText>
                  <AppText variant="caption">
                    {p.sets} × {p.reps} · {p.rest_seconds}s
                  </AppText>
                </View>
              </TouchableOpacity>
            </View>
          ))}
        </Panel>
      ) : null}

      {/* ── Log a set ────────────────────────────────────────────── */}
      <Panel accent={colors.bloodRed} title="Log a Set">
        {settings.length === 0 ? (
          <AppText variant="bodyMuted">No exercises available.</AppText>
        ) : (
          <View style={styles.logForm}>
            <Segment
              label="Exercise"
              value={String(draft.exerciseId)}
              onChange={(v) => {
                const ex = settings.find((e) => e.id === Number(v));
                setDraft((d) => ({
                  ...d,
                  exerciseId: Number(v),
                  exerciseName: ex?.name ?? '',
                }));
              }}
              options={settings.slice(0, 12).map((e) => ({
                value: String(e.id),
                label: e.name.length > 18 ? `${e.name.slice(0, 17)}…` : e.name,
              }))}
            />
            <View style={styles.draftRow}>
              <View style={styles.draftField}>
                <Field
                  label="Weight"
                  value={draft.weight}
                  onChangeText={(t) => setDraft((d) => ({ ...d, weight: t }))}
                  keyboardType="decimal-pad"
                  placeholder="60"
                  suffix="kg"
                />
              </View>
              <View style={styles.draftField}>
                <Field
                  label="Reps"
                  value={draft.reps}
                  onChangeText={(t) => setDraft((d) => ({ ...d, reps: t }))}
                  keyboardType="number-pad"
                  placeholder="8"
                />
              </View>
              <View style={styles.draftFieldSm}>
                <Field
                  label="RPE"
                  value={draft.rpe}
                  onChangeText={(t) => setDraft((d) => ({ ...d, rpe: t }))}
                  keyboardType="number-pad"
                  placeholder="—"
                />
              </View>
            </View>

            {draft.weight && draft.reps ? (
              <AppText variant="caption" color={colors.cyanRune}>
                Estimated 1RM:{' '}
                {estimate1RM(Number(draft.weight), Number(draft.reps)).toFixed(1)} kg
              </AppText>
            ) : null}

            {error ? (
              <AppText variant="caption" color={colors.bloodRed}>
                {error}
              </AppText>
            ) : null}

            <PixelButton label="Log Set" block onPress={logCurrentSet} />
          </View>
        )}
      </Panel>

      {/* ── Logged sets ──────────────────────────────────────────── */}
      <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
        This Raid
      </AppText>
      {grouped.length === 0 ? (
        <EmptyState
          title="Nothing logged"
          message="Every set you record is a nail in weakness's coffin."
        />
      ) : (
        grouped.map(([exId, group]) => (
          <Panel key={exId} accent={colors.tombGrey} title={group.name}>
            {group.sets.map((s, i) => (
              <View key={s.id}>
                {i > 0 ? <Divider /> : null}
                <TouchableOpacity
                  onLongPress={() => removeSet(s.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Set ${s.set_number}: ${s.weight_kg} kilos for ${s.reps} reps. Long press to delete.`}
                >
                  <View style={styles.setRow}>
                    <AppText variant="caption">#{s.set_number}</AppText>
                    <AppText variant="mono">
                      {s.weight_kg} kg × {s.reps}
                    </AppText>
                    <AppText variant="caption">{Math.round(s.volume ?? 0)} kg</AppText>
                    {s.is_pr ? <Chip label="PR" color={colors.hotPink} /> : null}
                  </View>
                </TouchableOpacity>
              </View>
            ))}
          </Panel>
        ))
      )}

      <View style={styles.finishWrap}>
        <PixelButton
          label={finishing ? 'Sealing…' : 'Finish Raid'}
          variant="danger"
          size="lg"
          block
          onPress={finish}
          disabled={finishing}
        />
        <AppText variant="caption" center style={styles.tip}>
          Long-press a set to delete it.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  prFlash: { marginBottom: spacing.md },
  restBody: { gap: spacing.sm, paddingTop: spacing.sm, alignItems: 'center' },
  restBar: { width: '100%' },
  totalsRow: {
    flexDirection: 'row',
    marginBottom: spacing.md,
    borderWidth: 2,
    borderColor: colors.tombGrey,
    backgroundColor: colors.dungeonGrey,
  },
  totalCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: 2,
  },
  planRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  logForm: { gap: spacing.md, paddingTop: spacing.sm },
  draftRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  draftField: { flex: 1 },
  draftFieldSm: { width: 64 },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.sm },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  finishWrap: { marginTop: spacing.xl, gap: spacing.sm },
  tip: { marginTop: spacing.xs },
});
