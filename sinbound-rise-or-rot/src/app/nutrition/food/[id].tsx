/**
 * Food detail (spec §6 — nutrition/food/[id]).
 *
 * Shows a catalogue item's per-100g profile, derives a per-serving view when a
 * serving size is known, and offers the same quantity → log flow as the
 * add-food screen. An optional `date` param passes through for backdated logs.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Divider, Chip } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { Field, Segment } from '../../../components/Field';
import { SectionHeader, EmptyState } from '../../../components/Stats';
import { useQuery } from '../../../hooks/useQuery';
import { getFood, logFoodEntry, todayISO } from '../../../db/queries';
import { MEAL_LABELS, MEAL_TYPES, type MealType } from '../../../db/types';
import { colors, spacing } from '../../../theme/tokens';
import { FLAVOR } from '../../../lib/flavor';
import { awardXp, sweepAchievements, touchLoggingStreak } from '../../../lib/progress';

export default function FoodDetailScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const id = params.id ? Number(params.id) : NaN;
  const date = params.date && params.date.length > 0 ? params.date : todayISO();

  const { data: food, loading } = useQuery(
    (d) => (Number.isFinite(id) ? getFood(d, id) : Promise.resolve(null)),
    null as Awaited<ReturnType<typeof getFood>> | null,
    [id]
  );

  const [qty, setQty] = useState('100');
  const [meal, setMeal] = useState<MealType>('breakfast');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mealOptions = useMemo(
    () => MEAL_TYPES.map((m) => ({ value: m, label: MEAL_LABELS[m] ?? m })),
    []
  );

  const preview = useMemo(() => {
    if (!food) return null;
    const grams = Number(qty);
    if (!Number.isFinite(grams) || grams <= 0) return null;
    const k = grams / 100;
    return {
      calories: food.calories_per_100g * k,
      protein: food.protein_per_100g * k,
      carbs: food.carbs_per_100g * k,
      fats: food.fats_per_100g * k,
    };
  }, [food, qty]);

  const log = async () => {
    if (!food || !preview) {
      setError('Enter a quantity above zero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await logFoodEntry(db, {
        food_id: food.id,
        date,
        meal_type: meal,
        name: food.brand ? `${food.name} (${food.brand})` : food.name,
        quantity_g: Number(qty),
        calories_kcal: preview.calories,
        protein_g: preview.protein,
        carbs_g: preview.carbs,
        fats_g: preview.fats,
      });
      await awardXp(db, 'meal_logged');
      await touchLoggingStreak(db, date);
      await sweepAchievements(db);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The offering was refused.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen title="Food" subtitle="Consulting the larder…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  if (!food) {
    return (
      <Screen title="Food" subtitle="Unknown morsel">
        <EmptyState
          title="Nothing found"
          message="This food has rotted away or never existed."
          action={
            <PixelButton label="Back" variant="ghost" onPress={() => router.back()} />
          }
        />
      </Screen>
    );
  }

  const serving = food.serving_size_g && food.serving_size_g > 0 ? food.serving_size_g : null;
  const servingPreview = serving
    ? {
        calories: (food.calories_per_100g * serving) / 100,
        protein: (food.protein_per_100g * serving) / 100,
        carbs: (food.carbs_per_100g * serving) / 100,
        fats: (food.fats_per_100g * serving) / 100,
      }
    : null;

  return (
    <Screen title={food.name} subtitle={food.brand ?? 'Unbranded'} scanlines={false}>
      <Panel accent={colors.rustOrange} title="Profile">
        <View style={styles.chipRow}>
          <Chip label={food.source ?? 'unknown'} color={colors.voidPurple} />
          {food.is_custom ? <Chip label="custom" color={colors.cyanRune} /> : null}
          {serving ? (
            <Chip label={`serving ${serving}g`} color={colors.toxicGreen} />
          ) : null}
        </View>
        {food.barcode ? (
          <AppText variant="caption" style={styles.barcode}>
            Barcode {food.barcode}
          </AppText>
        ) : null}

        <Divider />

        <AppText variant="pixelSmall" caps color={colors.ashGrey}>
          Per 100g
        </AppText>
        <View style={styles.table}>
          <TableRow label="Calories" value={`${Math.round(food.calories_per_100g)} kcal`} color={colors.rustOrange} />
          <TableRow label="Protein" value={`${food.protein_per_100g.toFixed(1)} g`} color={colors.toxicGreen} />
          <TableRow label="Carbs" value={`${food.carbs_per_100g.toFixed(1)} g`} color={colors.cyanRune} />
          <TableRow label="Fats" value={`${food.fats_per_100g.toFixed(1)} g`} color={colors.sulfurYellow} />
        </View>

        {servingPreview && serving ? (
          <>
            <Divider />
            <AppText variant="pixelSmall" caps color={colors.ashGrey}>
              Per serving ({serving}g)
            </AppText>
            <View style={styles.table}>
              <TableRow
                label="Calories"
                value={`${Math.round(servingPreview.calories)} kcal`}
                color={colors.rustOrange}
              />
              <TableRow
                label="Protein"
                value={`${servingPreview.protein.toFixed(1)} g`}
                color={colors.toxicGreen}
              />
              <TableRow
                label="Carbs"
                value={`${servingPreview.carbs.toFixed(1)} g`}
                color={colors.cyanRune}
              />
              <TableRow
                label="Fats"
                value={`${servingPreview.fats.toFixed(1)} g`}
                color={colors.sulfurYellow}
              />
            </View>
          </>
        ) : null}
      </Panel>

      <SectionHeader title="Portion" />
      <Panel accent={colors.bloodRed}>
        <View style={styles.form}>
          <Field
            label="Quantity"
            value={qty}
            onChangeText={setQty}
            keyboardType="decimal-pad"
            suffix="g"
            hint={`Logging for ${date}`}
            error={error}
          />
          <Segment<MealType>
            label="Meal"
            value={meal}
            onChange={setMeal}
            accent={colors.rustOrange}
            options={mealOptions}
          />
        </View>

        <Divider />

        <View style={styles.table}>
          <TableRow
            label="Calories"
            value={`${preview ? Math.round(preview.calories) : 0} kcal`}
            color={colors.rustOrange}
          />
          <TableRow
            label="Protein"
            value={`${preview ? Math.round(preview.protein) : 0} g`}
            color={colors.toxicGreen}
          />
          <TableRow
            label="Carbs"
            value={`${preview ? Math.round(preview.carbs) : 0} g`}
            color={colors.cyanRune}
          />
          <TableRow
            label="Fats"
            value={`${preview ? Math.round(preview.fats) : 0} g`}
            color={colors.sulfurYellow}
          />
        </View>

        <View style={styles.actions}>
          <PixelButton
            label={saving ? 'Binding…' : 'Log This'}
            block
            onPress={log}
            disabled={saving || !preview}
          />
        </View>
        <AppText variant="caption" style={styles.note}>
          {FLAVOR.mealLogged}
        </AppText>
      </Panel>
    </Screen>
  );
}

function TableRow({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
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
  barcode: { marginTop: spacing.sm },
  table: { gap: spacing.xs, marginTop: spacing.sm },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  form: { gap: spacing.md, paddingTop: spacing.sm },
  actions: { marginTop: spacing.lg },
  note: { marginTop: spacing.sm },
});
