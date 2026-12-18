/**
 * Feast — nutrition hub (spec §6).
 * Daily totals, macro rings, meal breakdown, and quick add.
 */

import React, { useMemo, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { IconButton } from '../../components/IconButton';
import { IconChevronLeft, IconChevronRight } from '../../components/icons';
import { NutritionTrends } from '../../components/NutritionTrends';
import { MacroRing, SectionHeader, EmptyState } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { useHud } from '../../hooks/useHud';
import { useSQLiteContext } from 'expo-sqlite';
import {
  getActiveGoal,
  getDailyNutrition,
  getFoodEntries,
  todayISO,
  deleteFoodEntry,
} from '../../db/queries';
import { MEAL_LABELS, MEAL_TYPES } from '../../db/types';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';

export default function FeastScreen() {
  const db = useSQLiteContext();
  const [date, setDate] = useState(todayISO());
  const isToday = date === todayISO();
  const hud = useHud('FEAST');

  const { data, reload } = useQuery(
    async (db) => {
      const [goal, totals, entries] = await Promise.all([
        getActiveGoal(db),
        getDailyNutrition(db, date),
        getFoodEntries(db, date),
      ]);
      return { goal, totals, entries };
    },
    {
      goal: null,
      totals: { calories: 0, protein: 0, carbs: 0, fats: 0 },
      entries: [] as Awaited<ReturnType<typeof getFoodEntries>>,
    },
    [date]
  );

  const targets = useMemo(
    () => ({
      calories: data.goal?.calorie_target_kcal ?? 0,
      protein: data.goal?.protein_g ?? 0,
      carbs: data.goal?.carbs_g ?? 0,
      fats: data.goal?.fats_g ?? 0,
    }),
    [data.goal]
  );

  const byMeal = useMemo(() => {
    const entries = data.entries;
    const map: Record<string, typeof entries> = {};
    for (const t of MEAL_TYPES) map[t] = [];
    for (const e of entries) {
      const key = e.meal_type ?? 'snack';
      if (!map[key]) map[key] = [];
      map[key].push(e);
    }
    return map;
  }, [data.entries]);

  const shiftDay = (days: number) => {
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    setDate(iso);
  };

  const removeEntry = async (id: number) => {
    // Deletion is immediate; re-logging restores it. No confirm dialog keeps
    // the logging loop fast during a busy day.
    await deleteFoodEntry(db, id);
    reload();
  };

  return (
    <Screen
      title="The Feast"
      subtitle={FLAVOR.calorieGoal}
      decorKey="FEAST"
      hud={hud}
      headerRight={
        <PixelButton
          label="+ Food"
          size="sm"
          onPress={() => router.push({ pathname: '/nutrition/add', params: { date } })}
        />
      }
    >
      {/* ── Date navigation ──────────────────────────────────────── */}
      <View style={styles.dateNav}>
        <IconButton label="Previous day" onPress={() => shiftDay(-1)}>
          <IconChevronLeft color={colors.ashGrey} size={22} />
        </IconButton>
        <TouchableOpacity
          onPress={() => setDate(todayISO())}
          accessibilityRole="button"
          accessibilityLabel="Jump to today"
        >
          <AppText variant="pixel" caps color={isToday ? colors.rustOrange : colors.ashGrey}>
            {isToday ? 'Today' : date}
          </AppText>
        </TouchableOpacity>
        <IconButton
          label="Next day"
          onPress={() => shiftDay(1)}
          disabled={isToday}
        >
          <IconChevronRight
            color={isToday ? colors.stoneGrey : colors.ashGrey}
            size={22}
          />
        </IconButton>
      </View>

      {/* ── Calorie total ────────────────────────────────────────── */}
      <Panel accent={colors.rustOrange} title="Consumed">
        <View style={styles.calRow}>
          <AppText variant="display" color={colors.rustOrange}>
            {Math.round(data.totals.calories)}
          </AppText>
          <View style={styles.calRight}>
            {targets.calories > 0 ? (
              <AppText variant="label">
                of {Math.round(targets.calories)} kcal
              </AppText>
            ) : (
              <AppText variant="label">kcal consumed</AppText>
            )}
            <AppText variant="caption">
              {targets.calories <= 0
                ? // Without a target there is nothing to be over or under.
                  'no target set'
                : targets.calories - data.totals.calories > 0
                  ? `${Math.round(targets.calories - data.totals.calories)} remaining`
                  : `${Math.round(data.totals.calories - targets.calories)} over`}
            </AppText>
          </View>
        </View>
      </Panel>

      {/* ── Macro rings ──────────────────────────────────────────── */}
      <SectionHeader title="Macronutrients" />
      <Panel accent={colors.tombGrey}>
        <View style={styles.rings}>
          <MacroRing
            label="Protein"
            value={data.totals.protein}
            target={targets.protein}
            color={colors.toxicGreen}
            size={86}
          />
          <MacroRing
            label="Carbs"
            value={data.totals.carbs}
            target={targets.carbs}
            color={colors.cyanRune}
            size={86}
          />
          <MacroRing
            label="Fats"
            value={data.totals.fats}
            target={targets.fats}
            color={colors.sulfurYellow}
            size={86}
          />
        </View>
      </Panel>

      {/* ── Trends ───────────────────────────────────────────────── */}
      <SectionHeader title="Trends" />
      <NutritionTrends />

      {/* ── Meal breakdown ───────────────────────────────────────── */}
      <SectionHeader
        title="Meals"
        action={
          <PixelButton
            label="Goals"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/nutrition/goals')}
          />
        }
      />

      {data.entries.length === 0 ? (
        <EmptyState
          title="Nothing consumed"
          message="The Blood God is unimpressed. Log something."
          action={
            <PixelButton
              label="Add Food"
              onPress={() => router.push({ pathname: '/nutrition/add', params: { date } })}
            />
          }
        />
      ) : (
        <View style={styles.mealList}>
          {MEAL_TYPES.map((meal) => {
            const items = byMeal[meal] ?? [];
            const mealCals = items.reduce((s, e) => s + e.calories_kcal, 0);
            return (
              <Panel key={meal} accent={colors.tombGrey} title={MEAL_LABELS[meal]}>
                {items.length === 0 ? (
                  <AppText variant="caption">Nothing logged.</AppText>
                ) : (
                  <>
                    {items.map((e, i) => (
                      <View key={e.id}>
                        {i > 0 ? <Divider /> : null}
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={() =>
                            e.food_id
                              ? router.push({
                                  pathname: '/nutrition/food/[id]',
                                  params: { id: String(e.food_id) },
                                })
                              : undefined
                          }
                          onLongPress={() => removeEntry(e.id)}
                          accessibilityRole="button"
                          accessibilityLabel={`${e.name}, ${Math.round(
                            e.calories_kcal
                          )} calories. Long press to remove.`}
                        >
                          <View style={styles.entryRow}>
                            <View style={styles.entryText}>
                              <AppText variant="body" numberOfLines={1}>
                                {e.name}
                              </AppText>
                              <AppText variant="caption">
                                {Math.round(e.quantity_g)}g · P{Math.round(e.protein_g)} C
                                {Math.round(e.carbs_g)} F{Math.round(e.fats_g)}
                              </AppText>
                            </View>
                            <AppText variant="mono" color={colors.rustOrange}>
                              {Math.round(e.calories_kcal)}
                            </AppText>
                          </View>
                        </TouchableOpacity>
                      </View>
                    ))}
                    <Divider />
                    <View style={styles.mealTotal}>
                      <AppText variant="caption">Subtotal</AppText>
                      <AppText variant="mono" color={colors.rustOrange}>
                        {Math.round(mealCals)} kcal
                      </AppText>
                    </View>
                  </>
                )}
              </Panel>
            );
          })}
        </View>
      )}

      <View style={styles.footer}>
        <PixelButton
          label="Adjust Goals"
          variant="secondary"
          block
          onPress={() => router.push('/nutrition/goals')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dateNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
  },
  calRight: { alignItems: 'flex-end' },
  rings: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  mealList: { gap: spacing.sm },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  entryText: { flex: 1, gap: 2 },
  mealTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footer: { marginTop: spacing.xl },
});
