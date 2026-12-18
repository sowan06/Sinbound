/**
 * Macro Method (spec §7 — Macro Methods).
 *
 * Each of the six methods is rendered as a tappable panel showing its use case
 * and the grams it produces for the user's current calorie target and
 * bodyweight. Selecting one saves the method and reseals the active goal.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider, ProgressBar } from '../../components/Panel';
import { SectionHeader } from '../../components/Stats';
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
  calculateMacros,
  type Gender,
  type Goal,
  type MacroMethod,
  type MacroTargets,
} from '../../lib/fitness';
import { calculateAge } from '../../lib/age';

interface MethodSpec {
  value: MacroMethod;
  name: string;
  useCase: string;
}

const METHODS: MethodSpec[] = [
  { value: 'balanced', name: 'Balanced', useCase: 'The default. Even split for general training.' },
  { value: 'high_protein', name: 'High Protein', useCase: 'Cutting or recomp — protect muscle in a deficit.' },
  { value: 'high_carb', name: 'High Carb', useCase: 'Bulking or high-volume training — fuel the work.' },
  { value: 'moderate_fat', name: 'Moderate Fat', useCase: 'Hormone focus — keep fat comfortably high.' },
  { value: 'low_carb', name: 'Low Carb', useCase: 'Keto preference — minimal carbohydrate load.' },
  { value: 'custom', name: 'Custom', useCase: 'Set your own split from the goals editor.' },
];

export default function MacroMethodScreen() {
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

  const [saving, setSaving] = useState<MacroMethod | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<MacroMethod | null>(null);

  const weightKg = data.profile?.current_weight_kg ?? data.weight?.weight_kg ?? 0;
  const calories = data.goal?.calorie_target_kcal ?? data.profile?.calorie_target_kcal ?? 0;
  const goalRaw = data.profile?.goal;
  const goal: Goal =
    goalRaw === 'cut' || goalRaw === 'maintain' || goalRaw === 'bulk' ? goalRaw : 'maintain';

  const current: MacroMethod =
    data.profile?.macro_method === 'high_protein' ||
    data.profile?.macro_method === 'high_carb' ||
    data.profile?.macro_method === 'moderate_fat' ||
    data.profile?.macro_method === 'low_carb' ||
    data.profile?.macro_method === 'custom' ||
    data.profile?.macro_method === 'balanced'
      ? data.profile.macro_method
      : 'balanced';

  const activeMethod = selected ?? current;

  const heightCm = data.profile?.height_cm ?? 0;
  const gender: Gender = data.profile?.gender === 'female' ? 'female' : 'male';
  const ageRaw = calculateAge(data.profile?.birth_date ?? null);
  const age = typeof ageRaw === 'number' ? ageRaw : 30;
  void heightCm;
  void gender;
  void age;

  const macrosFor = useMemo(() => {
    return (method: MacroMethod): MacroTargets =>
      calculateMacros(calories, weightKg, goal, method);
  }, [calories, weightKg, goal]);

  const choose = async (method: MacroMethod) => {
    if (!data.profile) {
      setError('No profile exists yet. Complete onboarding first.');
      return;
    }
    setSaving(method);
    setError(null);
    try {
      const macros = macrosFor(method);
      await saveProfile(db, {
        name: data.profile.name ?? 'Nameless',
        gender: data.profile.gender === 'female' ? 'female' : 'male',
        birth_date: data.profile.birth_date ?? '1990-01-01',
        height_cm: data.profile.height_cm ?? 0,
        current_weight_kg: data.profile.current_weight_kg ?? weightKg,
        activity_level: data.profile.activity_level ?? 'moderate',
        goal,
        macro_method: method,
        tdee_kcal: data.profile.tdee_kcal ?? 0,
        calorie_target_kcal: calories,
      });
      await setActiveGoal(db, {
        calories: macros.calories,
        protein: macros.protein,
        carbs: macros.carbs,
        fats: macros.fats,
      });
      setSelected(method);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That method was refused.');
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <Screen title="Macro Method" subtitle="Weighing the options…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  const noBasis = calories <= 0 || weightKg <= 0;

  return (
    <Screen title="Macro Method" subtitle="How your split is forged.">
      <Panel accent={colors.cyanRune} title="The Science">
        <AppText variant="caption" style={styles.science}>
          Protein is anchored to bodyweight by goal (about 1.9–2.4 g/kg). Fat sits
          on a 0.8–1.0 g/kg floor so hormones stay intact. Carbs fill whatever
          calories remain, so the macros always sum to the target. A method only
          shifts the balance — it never drops below the floors.
        </AppText>
        <Divider />
        <AppText variant="caption">
          Basis: {Math.round(calories)} kcal · {weightKg > 0 ? weightKg.toFixed(1) : '—'} kg ·{' '}
          {goal} phase
        </AppText>
      </Panel>

      {error ? (
        <Panel accent={colors.bloodRed} style={styles.errorPanel}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : null}

      <SectionHeader title="Methods" />
      <View style={styles.list}>
        {METHODS.map((m) => {
          const macros = macrosFor(m.value);
          const isActive = m.value === activeMethod;
          const accent = isActive ? colors.toxicGreen : colors.tombGrey;
          const disabled = noBasis || saving !== null;
          const totalGrams = macros.protein + macros.carbs + macros.fats;
          return (
            <TouchableOpacity
              key={m.value}
              activeOpacity={0.7}
              disabled={disabled}
              onPress={() => choose(m.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive, disabled }}
              accessibilityLabel={`${m.name}. ${m.useCase} Protein ${macros.protein} grams, carbs ${macros.carbs} grams, fats ${macros.fats} grams.`}
            >
              <Panel accent={accent}>
                <View style={styles.methodHead}>
                  <View style={styles.methodText}>
                    <AppText variant="body" color={isActive ? colors.toxicGreen : colors.boneWhite}>
                      {m.name}
                    </AppText>
                    <AppText variant="caption">{m.useCase}</AppText>
                  </View>
                  <AppText variant="pixelSmall" color={accent} caps>
                    {saving === m.value ? 'Saving' : isActive ? 'Active' : 'Select'}
                  </AppText>
                </View>

                <View style={styles.macros}>
                  <MacroLine label="P" value={macros.protein} color={colors.toxicGreen} />
                  <MacroLine label="C" value={macros.carbs} color={colors.cyanRune} />
                  <MacroLine label="F" value={macros.fats} color={colors.sulfurYellow} />
                </View>
                <ProgressBar
                  ratio={totalGrams > 0 ? macros.protein / totalGrams : 0}
                  color={colors.toxicGreen}
                  height={4}
                  style={styles.bar}
                />
              </Panel>
            </TouchableOpacity>
          );
        })}
      </View>

      {noBasis ? (
        <AppText variant="caption" color={colors.rustOrange} style={styles.warn}>
          A calorie target and bodyweight are needed before a method can be applied.
        </AppText>
      ) : null}

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={() => router.replace('/profile/goals')}
          accessibilityRole="button"
          accessibilityLabel="Back to goals"
          style={styles.back}
        >
          <AppText variant="caption">Back to goals</AppText>
        </TouchableOpacity>
      </View>
    </Screen>
  );
}

function MacroLine({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={styles.macroLine}>
      <AppText variant="pixelSmall" color={color} caps>
        {label}
      </AppText>
      <AppText variant="mono" color={color}>
        {Math.round(value)}g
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
  science: { marginBottom: spacing.sm, lineHeight: 18 },
  errorPanel: { marginTop: spacing.md },
  list: { gap: spacing.sm },
  methodHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  methodText: { flex: 1, gap: 2 },
  macros: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  macroLine: { alignItems: 'center', gap: 2 },
  bar: { marginTop: spacing.sm },
  warn: { marginTop: spacing.md },
  actions: { marginTop: spacing.xl, alignItems: 'center' },
  back: { padding: spacing.sm },
});
