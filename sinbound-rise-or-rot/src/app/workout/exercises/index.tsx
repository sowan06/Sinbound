/**
 * Exercise library (spec §6 — workout/exercises).
 *
 * Browse and search the armoury. Rows are memoized so typing in the search
 * field stays smooth even with a large catalogue.
 */

import React, { memo, useCallback, useState } from 'react';
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { Field, Segment } from '../../../components/Field';
import { EmptyState } from '../../../components/Stats';
import { useQuery, useDebounced } from '../../../hooks/useQuery';
import { getExercises } from '../../../db/queries';
import type { Exercise } from '../../../db/types';
import { colors, muscleColors, spacing } from '../../../theme/tokens';

type MuscleFilter = 'all' | 'chest' | 'back' | 'legs' | 'shoulders' | 'arms' | 'core';

const MUSCLE_OPTIONS: { value: MuscleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'chest', label: 'Chest' },
  { value: 'back', label: 'Back' },
  { value: 'legs', label: 'Legs' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms', label: 'Arms' },
  { value: 'core', label: 'Core' },
];

const ExerciseRow = memo(function ExerciseRow({
  exercise,
  onPress,
}: {
  exercise: Exercise;
  onPress: (id: number) => void;
}) {
  const color = exercise.muscle_group
    ? muscleColors[exercise.muscle_group] ?? colors.ashGrey
    : colors.ashGrey;
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`${exercise.name}, ${exercise.muscle_group ?? 'unknown muscle'}${
        exercise.equipment ? `, ${exercise.equipment}` : ''
      }`}
      onPress={() => onPress(exercise.id)}
    >
      <Panel accent={colors.tombGrey}>
        <View style={styles.rowHead}>
          <AppText variant="body" style={styles.rowName}>
            {exercise.name}
          </AppText>
          {exercise.muscle_group ? (
            <Chip label={exercise.muscle_group} color={color} />
          ) : null}
        </View>
        <View style={styles.rowMeta}>
          <AppText variant="caption">{exercise.equipment ?? 'unknown tool'}</AppText>
          <AppText variant="caption">{exercise.category ?? 'uncategorised'}</AppText>
        </View>
      </Panel>
    </TouchableOpacity>
  );
});

export default function ExerciseLibraryScreen() {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<MuscleFilter>('all');
  const debouncedQuery = useDebounced(query, 250);

  const { data, loading } = useQuery(
    (db) => getExercises(db, { muscle, query: debouncedQuery }),
    [] as Awaited<ReturnType<typeof getExercises>>,
    [muscle, debouncedQuery]
  );

  const openExercise = useCallback((id: number) => {
    router.push({
      pathname: '/workout/exercises/[id]',
      params: { id: String(id) },
    });
  }, []);

  const renderRow = useCallback(
    ({ item }: { item: Exercise }) => (
      <ExerciseRow exercise={item} onPress={openExercise} />
    ),
    [openExercise]
  );

  return (
    <Screen
      scroll={false}
      title="Armoury"
      subtitle="Every instrument of ruin."
      headerRight={
        <PixelButton
          label="New Ritual"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/workout/templates/create')}
        />
      }
    >
      <View style={styles.controls}>
        <Field
          label="Search"
          value={query}
          onChangeText={setQuery}
          placeholder="Name of the beast…"
          returnKeyType="search"
          autoCorrect={false}
        />
        <Segment
          label="Muscle"
          options={MUSCLE_OPTIONS}
          value={muscle}
          onChange={setMuscle}
        />
      </View>

      {loading && data.length === 0 ? (
        <AppText variant="bodyMuted">Consulting the grimoire…</AppText>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(i) => String(i.id)}
          renderItem={renderRow}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews
          ListEmptyComponent={
            <EmptyState
              title="Nothing in the armoury"
              message="No exercise matches that name. Sharpen your spelling or widen the hunt."
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.md, paddingBottom: spacing.md },
  list: { gap: spacing.sm, paddingBottom: spacing.xl },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowName: { flex: 1 },
  rowMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
});
