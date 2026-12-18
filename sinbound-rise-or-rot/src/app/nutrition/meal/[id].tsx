/**
 * Meal detail (spec §6 — nutrition/meal/[id]).
 *
 * There is no `getFoodEntry(id)` helper in the query layer, so this screen
 * reads the row directly. It is a read-only record of a logged entry with the
 * two obvious actions: delete it, or jump to the source food.
 */

import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Divider, Chip } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { EmptyState } from '../../../components/Stats';
import { deleteFoodEntry } from '../../../db/queries';
import type { FoodEntry } from '../../../db/types';
import { MEAL_LABELS } from '../../../db/types';
import { colors, spacing } from '../../../theme/tokens';

export default function MealDetailScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : NaN;

  const [entry, setEntry] = useState<FoodEntry | null>(null);
  const [loading, setLoading] = useState(Number.isFinite(id));
  const [error, setError] = useState<string | null>(() =>
    Number.isFinite(id) ? null : 'That entry id is not a number.'
  );
  const [deleting, setDeleting] = useState(false);

  React.useEffect(() => {
    if (!Number.isFinite(id)) return;
    let cancelled = false;
    db.getFirstAsync<FoodEntry>('SELECT * FROM food_entries WHERE id = ?', id)
      .then((row) => {
        if (!cancelled) {
          setEntry(row);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'The record could not be read.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [db, id]);

  const remove = async () => {
    if (!entry) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteFoodEntry(db, entry.id);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The entry refused to die.');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <Screen title="Entry" subtitle="Recovering the record…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  if (!entry) {
    return (
      <Screen title="Entry" subtitle="Unknown">
        <EmptyState
          title="No such entry"
          message={error ?? 'This log has been consumed by the void.'}
          action={
            <PixelButton label="Back" variant="ghost" onPress={() => router.back()} />
          }
        />
      </Screen>
    );
  }

  const mealLabel = entry.meal_type
    ? MEAL_LABELS[entry.meal_type] ?? entry.meal_type
    : 'Unclaimed';

  return (
    <Screen title={entry.name ?? 'Unnamed morsel'} subtitle={mealLabel} scanlines={false}>
      <Panel accent={colors.rustOrange} title="Record">
        <View style={styles.chipRow}>
          <Chip label={mealLabel} color={colors.rustOrange} />
          <Chip label={entry.date} color={colors.ashGrey} />
        </View>

        <Divider />

        <Row label="Quantity" value={`${Math.round(entry.quantity_g)} g`} />
        <Row
          label="Calories"
          value={`${Math.round(entry.calories_kcal)} kcal`}
          color={colors.rustOrange}
        />
        <Row
          label="Protein"
          value={`${entry.protein_g.toFixed(1)} g`}
          color={colors.toxicGreen}
        />
        <Row label="Carbs" value={`${entry.carbs_g.toFixed(1)} g`} color={colors.cyanRune} />
        <Row
          label="Fats"
          value={`${entry.fats_g.toFixed(1)} g`}
          color={colors.sulfurYellow}
        />

        <Divider />

        <Row label="Logged at" value={entry.logged_at} />
      </Panel>

      {error ? (
        <Panel accent={colors.bloodRed} style={styles.errorPanel}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : null}

      <View style={styles.actions}>
        {entry.food_id ? (
          <PixelButton
            label="Open Food"
            variant="secondary"
            block
            onPress={() =>
              router.push({
                pathname: '/nutrition/food/[id]',
                params: { id: String(entry.food_id), date: entry.date },
              })
            }
          />
        ) : null}
        <PixelButton
          label={deleting ? 'Scouring…' : 'Delete Entry'}
          variant="danger"
          block
          onPress={remove}
          disabled={deleting}
        />
      </View>
    </Screen>
  );
}

function Row({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.tableRow}>
      <AppText variant="caption">{label}</AppText>
      <AppText variant="mono" color={color}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    flexWrap: 'wrap',
    paddingTop: spacing.sm,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  errorPanel: { marginTop: spacing.md },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
});
