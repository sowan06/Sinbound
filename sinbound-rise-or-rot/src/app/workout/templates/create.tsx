/**
 * Create a template (spec §6 — workout/templates/create).
 *
 * Name it, pick exercises from the armoury, tune the sets/reps/rest, bind it.
 * Everything is held locally until the user commits, so a halfway-abandoned
 * ritual leaves no half-rows in the database.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip, Divider } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { Field } from '../../../components/Field';
import { EmptyState } from '../../../components/Stats';
import { useQuery, useDebounced } from '../../../hooks/useQuery';
import {
  getExercises,
  createTemplate,
  addTemplateExercise,
} from '../../../db/queries';
import { colors, muscleColors, spacing } from '../../../theme/tokens';

interface ChosenExercise {
  exerciseId: number;
  name: string;
  muscleGroup: string | null;
  sets: string;
  reps: string;
  rest: string;
}

export default function CreateTemplateScreen() {
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pickQuery, setPickQuery] = useState('');
  const [chosen, setChosen] = useState<ChosenExercise[]>([]);

  const debounced = useDebounced(pickQuery, 250);

  const { data: library } = useQuery(
    (d) => getExercises(d, { query: debounced }),
    [] as Awaited<ReturnType<typeof getExercises>>,
    [debounced]
  );

  const chosenIds = useMemo(
    () => new Set(chosen.map((c) => c.exerciseId)),
    [chosen]
  );

  const addExercise = useCallback(
    (ex: { id: number; name: string; muscle_group: string | null }) => {
      setChosen((prev) => {
        if (prev.some((c) => c.exerciseId === ex.id)) return prev;
        return [
          ...prev,
          {
            exerciseId: ex.id,
            name: ex.name,
            muscleGroup: ex.muscle_group,
            sets: '3',
            reps: '8-12',
            rest: '90',
          },
        ];
      });
    },
    []
  );

  const removeExercise = useCallback((exerciseId: number) => {
    setChosen((prev) => prev.filter((c) => c.exerciseId !== exerciseId));
  }, []);

  const updateChosen = useCallback(
    (exerciseId: number, patch: Partial<ChosenExercise>) => {
      setChosen((prev) =>
        prev.map((c) => (c.exerciseId === exerciseId ? { ...c, ...patch } : c))
      );
    },
    []
  );

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('The ritual demands a name.');
      return;
    }
    if (chosen.length === 0) {
      setNameError('Add at least one exercise to the ritual.');
      return;
    }
    setNameError(null);
    setSaving(true);
    try {
      const muscleGroups = [
        ...new Set(chosen.map((c) => c.muscleGroup).filter((m): m is string => !!m)),
      ].join(',');

      const templateId = await createTemplate(db, {
        name: trimmed,
        description: description.trim() ? description.trim() : null,
        muscle_groups: muscleGroups || null,
      });

      for (const c of chosen) {
        await addTemplateExercise(db, templateId, {
          exercise_id: c.exerciseId,
          sets: Math.max(1, Number(c.sets) || 3),
          reps: c.reps.trim() || '8-12',
          rest_seconds: Math.max(0, Number(c.rest) || 90),
        });
      }

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      router.back();
    } catch (e) {
      setNameError(e instanceof Error ? e.message : 'The binding failed.');
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Forge a Ritual"
      subtitle="Bind iron to intent."
      scanlines={false}
      headerRight={
        <PixelButton
          label={saving ? 'Binding…' : 'Save'}
          size="sm"
          disabled={saving}
          onPress={save}
        />
      }
    >
      <Panel accent={colors.bloodRed} title="Identity">
        <View style={styles.form}>
          <Field
            label="Name"
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (nameError) setNameError(null);
            }}
            placeholder="Rite of the Iron Depths"
            error={nameError}
          />
          <Field
            label="Description"
            value={description}
            onChangeText={setDescription}
            placeholder="What the ritual demands of the flesh"
            multiline
          />
        </View>
      </Panel>

      {/* ── Chosen exercises ────────────────────────────────────── */}
      <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
        Bound Exercises ({chosen.length})
      </AppText>
      {chosen.length === 0 ? (
        <EmptyState
          title="Nothing bound yet"
          message="Pick exercises below and they will be chained to this ritual."
        />
      ) : (
        chosen.map((c) => {
          const color = c.muscleGroup
            ? muscleColors[c.muscleGroup] ?? colors.ashGrey
            : colors.ashGrey;
          return (
            <Panel key={c.exerciseId} accent={color} title={c.name}>
              <View style={styles.chosenHead}>
                {c.muscleGroup ? <Chip label={c.muscleGroup} color={color} /> : null}
                <PixelButton
                  label="Remove"
                  variant="ghost"
                  size="sm"
                  onPress={() => removeExercise(c.exerciseId)}
                />
              </View>
              <View style={styles.tuneRow}>
                <View style={styles.tuneField}>
                  <Field
                    label="Sets"
                    value={c.sets}
                    onChangeText={(t) => updateChosen(c.exerciseId, { sets: t })}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.tuneField}>
                  <Field
                    label="Reps"
                    value={c.reps}
                    onChangeText={(t) => updateChosen(c.exerciseId, { reps: t })}
                  />
                </View>
                <View style={styles.tuneField}>
                  <Field
                    label="Rest"
                    value={c.rest}
                    onChangeText={(t) => updateChosen(c.exerciseId, { rest: t })}
                    keyboardType="number-pad"
                    suffix="s"
                  />
                </View>
              </View>
            </Panel>
          );
        })
      )}

      {/* ── Picker ──────────────────────────────────────────────── */}
      <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
        Armoury
      </AppText>
      <Field
        label="Filter"
        value={pickQuery}
        onChangeText={setPickQuery}
        placeholder="Search the armoury…"
        autoCorrect={false}
      />
      <View style={styles.picker}>
        {library.length === 0 ? (
          <AppText variant="bodyMuted">No exercise matches that name.</AppText>
        ) : (
          library.map((ex, i) => {
            const color = ex.muscle_group
              ? muscleColors[ex.muscle_group] ?? colors.ashGrey
              : colors.ashGrey;
            const already = chosenIds.has(ex.id);
            return (
              <View key={ex.id}>
                {i > 0 ? <Divider /> : null}
                <TouchableOpacity
                  activeOpacity={already ? 1 : 0.7}
                  disabled={already}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: already }}
                  accessibilityLabel={
                    already
                      ? `${ex.name} already bound`
                      : `Add ${ex.name} to the ritual`
                  }
                  onPress={() => addExercise(ex)}
                >
                  <View style={styles.pickRow}>
                    <View style={styles.pickText}>
                      <AppText
                        variant="body"
                        color={already ? colors.ashGrey : colors.boneWhite}
                      >
                        {ex.name}
                      </AppText>
                      <AppText variant="caption">
                        {ex.equipment ?? 'unknown tool'}
                      </AppText>
                    </View>
                    <Chip
                      label={already ? 'bound' : 'add'}
                      color={already ? colors.tombGrey : color}
                    />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </View>

      <View style={styles.actions}>
        <PixelButton
          label={saving ? 'Binding…' : 'Bind the Ritual'}
          size="lg"
          block
          disabled={saving}
          onPress={save}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, paddingTop: spacing.sm },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.sm },
  chosenHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  tuneRow: { flexDirection: 'row', gap: spacing.sm },
  tuneField: { flex: 1 },
  picker: { marginTop: spacing.sm },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    gap: spacing.md,
    minHeight: 44,
  },
  pickText: { flex: 1, gap: 2 },
  actions: { marginTop: spacing.xl },
});
