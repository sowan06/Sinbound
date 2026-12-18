/**
 * Onboarding — first-time setup (spec §6, §7).
 *
 * Four steps: identity → body → activity/goal → computed targets.
 * Progress is shown as an explicit step indicator (UX guideline: never leave
 * a multi-step process without progress feedback).
 */

import React, { useMemo, useState } from 'react';
import { StyleSheet, View, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { AppText } from '../components/AppText';
import { PixelButton } from '../components/PixelButton';
import { Field, Segment } from '../components/Field';
import { Panel, Divider, ProgressBar } from '../components/Panel';
import { MacroBar } from '../components/Stats';
import { Screen } from '../components/Screen';
import { colors, spacing } from '../theme/tokens';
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
} from '../lib/fitness';
import { setActiveGoal, saveProfile, todayISO, logWeight, hasProfile } from '../db/queries';

const STEPS = ['Name', 'Body', 'Path', 'Rite'] as const;
type Step = 0 | 1 | 2 | 3;

export default function Onboarding() {
  const db = useSQLiteContext();
  const [step, setStep] = useState<Step>(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Identity
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [age, setAge] = useState('');

  // Body
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');

  // Path
  const [activity, setActivity] = useState<ActivityLevel>('moderate');
  const [goal, setGoal] = useState<Goal>('maintain');
  const [method, setMethod] = useState<MacroMethod>('balanced');

  const nums = useMemo(
    () => ({
      age: Number(age),
      height: Number(heightCm),
      weight: Number(weightKg),
    }),
    [age, heightCm, weightKg]
  );

  const results = useMemo(() => {
    if (!nums.age || !nums.height || !nums.weight) return null;
    const bmr = calculateBMR(
      nums.weight,
      nums.height,
      nums.age,
      gender
    );
    const tdee = calculateTDEE(bmr, activity);
    const calories = calculateCalorieTarget(tdee, goal);
    const macros = calculateMacros(calories, nums.weight, goal, method);
    return { bmr, tdee, calories, macros };
  }, [nums, gender, activity, goal, method]);

  const validateStep = (s: Step): string | null => {
    if (s === 0) {
      if (!name.trim()) return 'A name is required. Even the damned have one.';
      const a = Number(age);
      if (!a || a < 10 || a > 100) return 'Enter an age between 10 and 100.';
    }
    if (s === 1) {
      const h = Number(heightCm);
      const w = Number(weightKg);
      if (!h || h < 90 || h > 250) return 'Enter a height between 90 and 250 cm.';
      if (!w || w < 25 || w > 400) return 'Enter a weight between 25 and 400 kg.';
    }
    return null;
  };

  const next = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(3, s + 1) as Step);
  };

  const back = () => {
    setError(null);
    setStep((s) => Math.max(0, s - 1) as Step);
  };

  const commit = async () => {
    if (!results) return;
    setSaving(true);
    setError(null);
    try {
      const birthDate = new Date();
      birthDate.setFullYear(birthDate.getFullYear() - nums.age);

      await saveProfile(db, {
        name: name.trim(),
        gender,
        birth_date: todayISO(birthDate),
        height_cm: nums.height,
        current_weight_kg: nums.weight,
        activity_level: activity,
        goal,
        macro_method: method,
        tdee_kcal: results.tdee,
        calorie_target_kcal: results.calories,
      });

      await setActiveGoal(db, {
        calories: results.macros.calories,
        protein: results.macros.protein,
        carbs: results.macros.carbs,
        fats: results.macros.fats,
      });

      // Seed the first weigh-in so charts and trends have a starting point.
      await logWeight(db, nums.weight, todayISO());

      router.replace('/lair');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ritual failed.');
    } finally {
      setSaving(false);
    }
  };

  // "Skip" must still create a usable profile, otherwise every downstream
  // screen has nothing to read and the app is unusable. These are neutral
  // defaults the user can edit later from Avatar → Settings/Goals.
  const skip = async () => {
    setSaving(true);
    setError(null);
    try {
      if (!(await hasProfile(db))) {
        await saveProfile(db, {
          name: 'Nameless',
          gender: 'male',
          birth_date: '1990-01-01',
          height_cm: 175,
          current_weight_kg: 75,
          activity_level: 'moderate',
          goal: 'maintain',
          macro_method: 'balanced',
          tdee_kcal: 2400,
          calorie_target_kcal: 2400,
        });
        await logWeight(db, 75, todayISO());
      }
      router.replace('/lair');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ritual failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Bind Yourself" subtitle="The pit demands a record." scanlines>
      {/* Step indicator — explicit progress for a multi-step flow. */}
      <View style={styles.steps} accessibilityRole="progressbar"
        accessibilityLabel={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
        {STEPS.map((label, i) => (
          <View key={label} style={styles.stepItem}>
            <View
              style={[
                styles.stepDot,
                {
                  borderColor: i <= step ? colors.bloodRed : colors.tombGrey,
                  backgroundColor: i < step ? colors.bloodRed : 'transparent',
                },
              ]}
            >
              <AppText
                variant="caption"
                color={i <= step ? colors.boneWhite : colors.ashGrey}
              >
                {i + 1}
              </AppText>
            </View>
            <AppText
              variant="caption"
              color={i <= step ? colors.boneWhite : colors.ashGrey}
            >
              {label}
            </AppText>
          </View>
        ))}
      </View>

      {error ? (
        <Panel accent={colors.bloodRed} style={styles.errorPanel}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : null}

      {step === 0 ? (
        <Panel accent={colors.bloodRed} title="I · Identity">
          <View style={styles.form}>
            <Field
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="What do they call you?"
              autoCapitalize="words"
              returnKeyType="next"
            />
            <Segment
              label="Gender"
              value={gender}
              onChange={setGender}
              options={[
                { value: 'male', label: 'Male' },
                { value: 'female', label: 'Female' },
              ]}
            />
            <Field
              label="Age"
              value={age}
              onChangeText={setAge}
              placeholder="Years survived"
              keyboardType="number-pad"
              suffix="yrs"
            />
          </View>
        </Panel>
      ) : null}

      {step === 1 ? (
        <Panel accent={colors.cyanRune} title="II · Vessel">
          <View style={styles.form}>
            <Field
              label="Height"
              value={heightCm}
              onChangeText={setHeightCm}
              placeholder="180"
              keyboardType="decimal-pad"
              suffix="cm"
            />
            <Field
              label="Bodyweight"
              value={weightKg}
              onChangeText={setWeightKg}
              placeholder="80"
              keyboardType="decimal-pad"
              suffix="kg"
            />
            <AppText variant="caption">
              Metric only. The pit tolerates no imperial nonsense.
            </AppText>
          </View>
        </Panel>
      ) : null}

      {step === 2 ? (
        <Panel accent={colors.voidPurple} title="III · Path">
          <View style={styles.form}>
            <Segment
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

            <Divider color={colors.tombGrey} />

            <Segment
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

            <Divider color={colors.tombGrey} />

            <Segment
              label="Macro method"
              value={method}
              onChange={setMethod}
              accent={colors.sulfurYellow}
              options={[
                { value: 'balanced', label: 'Balanced' },
                { value: 'high_protein', label: 'High Protein' },
                { value: 'high_carb', label: 'High Carb' },
                { value: 'moderate_fat', label: 'Mod. Fat' },
                { value: 'low_carb', label: 'Low Carb' },
              ]}
            />
          </View>
        </Panel>
      ) : null}

      {step === 3 && results ? (
        <>
          <Panel accent={colors.toxicGreen} title="IV · Your Rite">
            <View style={styles.results}>
              <View style={styles.resultRow}>
                <AppText variant="label">BMR</AppText>
                <AppText variant="mono">{results.bmr} kcal</AppText>
              </View>
              <View style={styles.resultRow}>
                <AppText variant="label">TDEE</AppText>
                <AppText variant="mono" color={colors.rustOrange}>
                  {results.tdee} kcal
                </AppText>
              </View>
              <Divider color={colors.tombGrey} />
              <View style={styles.resultRow}>
                <AppText variant="label">Daily target</AppText>
                <AppText variant="mono" color={colors.rustOrange}>
                  {results.macros.calories} kcal
                </AppText>
              </View>
              <ProgressBar
                ratio={results.calories / Math.max(1, results.tdee * 1.3)}
                color={colors.rustOrange}
                height={8}
              />
            </View>
          </Panel>

          <Panel accent={colors.sulfurYellow} title="Macro Decree" style={styles.macroPanel}>
            <MacroBar
              label="Protein"
              value={results.macros.protein}
              target={results.macros.protein}
              color={colors.toxicGreen}
            />
            <MacroBar
              label="Carbs"
              value={results.macros.carbs}
              target={results.macros.carbs}
              color={colors.cyanRune}
            />
            <MacroBar
              label="Fats"
              value={results.macros.fats}
              target={results.macros.fats}
              color={colors.sulfurYellow}
            />
            <AppText variant="caption" style={styles.macroNote}>
              Protein and fat are anchored to your bodyweight for a {goal} phase;
              carbs fill the remainder.
            </AppText>
          </Panel>
        </>
      ) : null}

      <View style={styles.actions}>
        {step > 0 ? (
          <View style={styles.backWrap}>
            <PixelButton label="Back" variant="ghost" onPress={back} />
          </View>
        ) : null}
        {step < 3 ? (
          <PixelButton label="Continue" onPress={next} block />
        ) : (
          <PixelButton
            label={saving ? 'Binding…' : 'Begin the Descent'}
            onPress={commit}
            disabled={saving}
            block
          />
        )}
      </View>

      <TouchableOpacity
        onPress={skip}
        disabled={saving}
        style={styles.skip}
        accessibilityRole="button"
        accessibilityLabel="Skip setup"
      >
        <AppText variant="caption">Skip — I will configure later</AppText>
      </TouchableOpacity>
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  stepItem: { alignItems: 'center', gap: spacing.xs, flex: 1 },
  stepDot: {
    width: 32,
    height: 32,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorPanel: { marginBottom: spacing.md },
  form: { gap: spacing.md, paddingTop: spacing.sm },
  results: { gap: spacing.sm, paddingTop: spacing.sm },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  macroPanel: { marginTop: spacing.md, gap: spacing.md },
  macroNote: { marginTop: spacing.xs },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
  backWrap: { alignSelf: 'flex-start' },
  skip: { alignSelf: 'center', marginTop: spacing.lg, padding: spacing.sm },
});
