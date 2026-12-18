/**
 * Nutrition goals (spec §6 — nutrition/goals, science in §7).
 *
 * Everything recalculates live: goal, activity level and macro method feed
 * BMR → TDEE → calorie target → macros. The user may also hard-override the
 * calorie target. "Seal the Decree" persists the profile and the active goal.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { Field, Segment } from '../../components/Field';
import { MacroBar } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import {
  getActiveGoal,
  getLatestWeight,
  getProfile,
  saveProfile,
  setActiveGoal,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  calculateBMR,
  calculateCalorieTarget,
  calculateMacros,
  calculateTDEE,
  type ActivityLevel,
  type Gender,
  type Goal,
  type MacroMethod,
} from '../../lib/fitness';
import { calculateAge } from '../../lib/age';

const METHOD_OPTIONS: { value: MacroMethod; label: string }[] = [
  { value: 'balanced', label: 'Balanced' },
  { value: 'high_protein', label: 'High Protein' },
  { value: 'high_carb', label: 'High Carb' },
  { value: 'moderate_fat', label: 'Mod. Fat' },
  { value: 'low_carb', label: 'Low Carb' },
  { value: 'custom', label: 'Custom' },
];

export default function NutritionGoalsScreen() {
  const db = useSQLiteContext();

  const { data, loading, reload } = useQuery(
    async (d) => {
      const [profile, goal, weight] = await Promise.all([
        getProfile(d),
        getActiveGoal(d),
        getLatestWeight(d),
      ]);
      return { profile, goal, weight };
    },
    {
      profile: null as Awaited<ReturnType<typeof getProfile>>,
      goal: null as Awaited<ReturnType<typeof getActiveGoal>>,
      weight: null as Awaited<ReturnType<typeof getLatestWeight>>,
    },
    []
  );

  const [goal, setGoal] = useState<Goal>('maintain');
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [method, setMethod] = useState<MacroMethod>('balanced');
  const [calorieOverride, setCalorieOverride] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Seed local form state from the persisted profile the first time it loads.
  // Adjusting state during render (rather than in an effect) is React's
  // recommended pattern for "reset state when a source value changes" — it
  // avoids the extra commit and cascading render an effect would cause.
  const [seededFrom, setSeededFrom] = useState<unknown>(null);
  if (!loading && data.profile && seededFrom !== data.profile) {
    setSeededFrom(data.profile);
    const g = data.profile.goal;
    if (g === 'cut' || g === 'maintain' || g === 'bulk') setGoal(g);
    const a = data.profile.activity_level;
    if (a === 'sedentary' || a === 'light' || a === 'moderate' || a === 'very' || a === 'super') {
      setActivity(a);
    }
    const m = data.profile.macro_method;
    if (
      m === 'balanced' ||
      m === 'high_protein' ||
      m === 'high_carb' ||
      m === 'moderate_fat' ||
      m === 'low_carb' ||
      m === 'custom'
    ) {
      setMethod(m);
    }
  }

  const weightKg = data.profile?.current_weight_kg ?? data.weight?.weight_kg ?? 0;
  const heightCm = data.profile?.height_cm ?? 0;
  const gender: Gender = data.profile?.gender === 'female' ? 'female' : 'male';
  const ageNum = calculateAge(data.profile?.birth_date ?? null);
  const age = typeof ageNum === 'number' ? ageNum : 30;

  const computed = useMemo(() => {
    if (weightKg <= 0 || heightCm <= 0) return null;
    const bmr = calculateBMR(weightKg, heightCm, age, gender);
    const tdee = calculateTDEE(bmr, activity);
    const baseCalories = calculateCalorieTarget(tdee, goal);
    const override = Number(calorieOverride);
    const calories =
      calorieOverride.trim() !== '' && Number.isFinite(override) && override > 0
        ? Math.round(override)
        : baseCalories;
    const macros = calculateMacros(calories, weightKg, goal, method);
    return { bmr, tdee, baseCalories, calories, macros };
  }, [weightKg, heightCm, age, gender, activity, goal, method, calorieOverride]);

  const seal = async () => {
    if (!data.profile || !computed) {
      setError('A bodyweight and height are needed before the decree can be sealed.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfile(db, {
        name: data.profile.name ?? 'Nameless',
        gender,
        birth_date: data.profile.birth_date ?? '1990-01-01',
        height_cm: heightCm,
        current_weight_kg: weightKg,
        activity_level: activity,
        goal,
        macro_method: method,
        tdee_kcal: computed.tdee,
        calorie_target_kcal: computed.calories,
      });
      await setActiveGoal(db, {
        calories: computed.macros.calories,
        protein: computed.macros.protein,
        carbs: computed.macros.carbs,
        fats: computed.macros.fats,
      });
      reload();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The decree was rejected.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Screen title="Nutrition Goals" subtitle="Weighing your fate…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Nutrition Goals" subtitle="Rewrite the decree." scanlines={false}>
      {error ? (
        <Panel accent={colors.bloodRed} style={styles.errorPanel}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : null}

      <Panel accent={colors.voidPurple} title="Directives">
        <View style={styles.form}>
          <Segment<Goal>
            label="Goal"
            value={goal}
            onChange={setGoal}
            accent={colors.toxicGreen}
            options={[
              { value: 'cut', label: 'Cut' },
              { value: 'maintain', label: 'Maintain' },
              { value: 'bulk', label: 'Bulk' },
            ]}
          />
          <AppText variant="caption">{GOAL_LABELS[goal]}</AppText>

          <Divider />

          <Segment<ActivityLevel>
            label="Activity"
            value={activity}
            onChange={setActivity}
            accent={colors.cyanRune}
            options={[
              { value: 'sedentary', label: 'Sedentary' },
              { value: 'light', label: 'Light' },
              { value: 'moderate', label: 'Moderate' },
              { value: 'very', label: 'Very' },
              { value: 'super', label: 'Super' },
            ]}
          />
          <AppText variant="caption">{ACTIVITY_LABELS[activity]}</AppText>

          <Divider />

          <Segment<MacroMethod>
            label="Macro method"
            value={method}
            onChange={setMethod}
            accent={colors.sulfurYellow}
            options={METHOD_OPTIONS}
          />

          <Divider />

          <Field
            label="Calorie target override"
            value={calorieOverride}
            onChangeText={setCalorieOverride}
            keyboardType="number-pad"
            suffix="kcal"
            placeholder="leave blank for calculated"
            hint="Set this only if you know better than the maths."
          />
        </View>
      </Panel>

      {computed ? (
        <>
          <Panel accent={colors.rustOrange} title="Calculated" style={styles.block}>
            <Row label="BMR" value={`${computed.bmr} kcal`} />
            <Row label="TDEE" value={`${computed.tdee} kcal`} color={colors.rustOrange} />
            <Divider />
            <Row
              label="Daily target"
              value={`${computed.calories} kcal`}
              color={colors.rustOrange}
            />
            {calorieOverride.trim() !== '' ? (
              <AppText variant="caption">
                Override active. Calculated default was {computed.baseCalories} kcal.
              </AppText>
            ) : null}
          </Panel>

          <Panel accent={colors.sulfurYellow} title="Macro Decree" style={styles.block}>
            <MacroBar
              label="Protein"
              value={computed.macros.protein}
              target={computed.macros.protein}
              color={colors.toxicGreen}
            />
            <MacroBar
              label="Carbs"
              value={computed.macros.carbs}
              target={computed.macros.carbs}
              color={colors.cyanRune}
            />
            <MacroBar
              label="Fats"
              value={computed.macros.fats}
              target={computed.macros.fats}
              color={colors.sulfurYellow}
            />
            <AppText variant="caption" style={styles.note}>
              Protein and fat are anchored to your bodyweight for a {goal} phase
              (protein by goal, fat with a 0.8–1.0 g/kg floor); carbs always fill
              the remainder so the macros sum to the calorie target.
            </AppText>
          </Panel>
        </>
      ) : (
        <Panel accent={colors.tombGrey} style={styles.block}>
          <AppText variant="bodyMuted">
            A bodyweight and height are required before targets can be computed.
            Finish onboarding first.
          </AppText>
        </Panel>
      )}

      <View style={styles.actions}>
        <PixelButton
          label={saving ? 'Sealing…' : 'Seal the Decree'}
          block
          onPress={seal}
          disabled={saving || !computed}
        />
      </View>
    </Screen>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="label">{label}</AppText>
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
  errorPanel: { marginBottom: spacing.md },
  form: { gap: spacing.md, paddingTop: spacing.sm },
  block: { marginTop: spacing.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: spacing.xs,
  },
  note: { marginTop: spacing.sm },
  actions: { marginTop: spacing.xl },
});
