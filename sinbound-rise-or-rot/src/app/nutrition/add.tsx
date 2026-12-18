/**
 * Add Food — the most important logging screen (spec §6 / §7).
 *
 * Two modes:
 *   Search  — local `foods` catalogue, debounced; plus an opt-in Open Food
 *             Facts fallback ("Unleash the Hounds") that imports a product
 *             into the local catalogue before logging it.
 *   Manual  — type a per-100g profile by hand.
 *
 * Both modes converge on the same quantity panel: grams + meal slot + a live
 * nutrition preview, then a single confirm that writes the entry, awards XP,
 * touches the logging streak and sweeps achievements.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { Field, Segment } from '../../components/Field';
import { SectionHeader, EmptyState } from '../../components/Stats';
import { useDebounced, useQuery } from '../../hooks/useQuery';
import {
  insertFood,
  logFoodEntry,
  searchFoods,
  todayISO,
} from '../../db/queries';
import { MEAL_LABELS, MEAL_TYPES, type MealType, type Food } from '../../db/types';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';
import { awardXp, sweepAchievements, touchLoggingStreak } from '../../lib/progress';

type Mode = 'search' | 'manual';

/** A candidate the user has tapped, awaiting a quantity. */
interface Selection {
  /** Present once the food exists in the local catalogue. */
  food_id: number | null;
  name: string;
  brand: string | null;
  barcode: string | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fats_per_100g: number;
  serving_size_g: number | null;
}

interface OffProduct {
  name: string;
  brand: string | null;
  barcode: string | null;
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fats_per_100g: number;
}

const OFF_URL = (q: string) =>
  `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    q
  )}&search_simple=1&action=process&json=1&page_size=20`;

const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Narrow an unknown OFF product into our shape, or null if unusable. */
function parseOffProduct(raw: unknown): OffProduct | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const name = str(r.product_name).trim();
  if (!name) return null;
  const nutriments =
    typeof r.nutriments === 'object' && r.nutriments !== null
      ? (r.nutriments as Record<string, unknown>)
      : {};
  const kcal = num(nutriments['energy-kcal_100g'], NaN);
  if (!Number.isFinite(kcal)) return null;
  const brand = str(r.brands).trim();
  const code = str(r.code).trim();
  return {
    name,
    brand: brand ? brand : null,
    barcode: code ? code : null,
    calories_per_100g: Math.round(kcal * 10) / 10,
    protein_per_100g: Math.round(num(nutriments.proteins_100g) * 10) / 10,
    carbs_per_100g: Math.round(num(nutriments.carbohydrates_100g) * 10) / 10,
    fats_per_100g: Math.round(num(nutriments.fat_100g) * 10) / 10,
  };
}

export default function AddFoodScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ date?: string }>();
  const date = params.date && params.date.length > 0 ? params.date : todayISO();

  const [mode, setMode] = useState<Mode>('search');

  /* ── Search mode ─────────────────────────────────────────────── */
  const [query, setQuery] = useState('');
  const debounced = useDebounced(query, 250);
  const { data: results, loading } = useQuery<Food[]>(
    (d) => searchFoods(d, debounced),
    [] as Awaited<ReturnType<typeof searchFoods>>,
    [debounced]
  );

  /* ── Online fallback ─────────────────────────────────────────── */
  const [hounds, setHounds] = useState<OffProduct[]>([]);
  const [houndsLoading, setHoundsLoading] = useState(false);
  const [houndsError, setHoundsError] = useState<string | null>(null);
  const [houndNonce, setHoundNonce] = useState(0);

  /* ── Manual mode inputs ──────────────────────────────────────── */
  const [manualName, setManualName] = useState('');
  const [manualBrand, setManualBrand] = useState('');
  const [manualKcal, setManualKcal] = useState('');
  const [manualProtein, setManualProtein] = useState('');
  const [manualCarbs, setManualCarbs] = useState('');
  const [manualFats, setManualFats] = useState('');
  const [manualQty, setManualQty] = useState('100');
  const [manualMeal, setManualMeal] = useState<MealType>('breakfast');

  /* ── Shared selection / quantity state ───────────────────────── */
  const [selected, setSelected] = useState<Selection | null>(null);
  const [qty, setQty] = useState('100');
  const [meal, setMeal] = useState<MealType>('breakfast');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const mealOptions = useMemo(
    () => MEAL_TYPES.map((m) => ({ value: m, label: MEAL_LABELS[m] ?? m })),
    []
  );

  const selectFood = (f: Food) => {
    setFormError(null);
    setSelected({
      food_id: f.id,
      name: f.name,
      brand: f.brand,
      barcode: f.barcode,
      calories_per_100g: f.calories_per_100g,
      protein_per_100g: f.protein_per_100g,
      carbs_per_100g: f.carbs_per_100g,
      fats_per_100g: f.fats_per_100g,
      serving_size_g: f.serving_size_g,
    });
    setQty(String(f.serving_size_g && f.serving_size_g > 0 ? f.serving_size_g : 100));
    setMeal('breakfast');
  };

  const preview = useMemo(() => {
    if (!selected) return null;
    const grams = Number(qty);
    if (!Number.isFinite(grams) || grams <= 0) return null;
    const k = grams / 100;
    return {
      calories: selected.calories_per_100g * k,
      protein: selected.protein_per_100g * k,
      carbs: selected.carbs_per_100g * k,
      fats: selected.fats_per_100g * k,
    };
  }, [selected, qty]);

  const runHounds = async () => {
    const q = query.trim();
    if (!q) {
      setHoundsError('Type something to hunt for first.');
      return;
    }
    setHoundsLoading(true);
    setHoundsError(null);
    setHoundNonce((n) => n + 1);
    try {
      const res = await fetch(OFF_URL(q));
      if (!res.ok) {
        throw new Error(`The wilds returned ${res.status}.`);
      }
      const json: unknown = await res.json();
      const raw =
        typeof json === 'object' && json !== null
          ? (json as Record<string, unknown>).products
          : null;
      const list = Array.isArray(raw) ? raw : [];
      const parsed = list
        .map(parseOffProduct)
        .filter((p): p is OffProduct => p !== null);
      setHounds(parsed);
      if (parsed.length === 0) {
        setHoundsError('The hounds returned nothing edible.');
      }
    } catch {
      // Never crash on a dead network — surface it inline instead.
      setHounds([]);
      setHoundsError('The hounds could not reach the wilds. Check your connection.');
    } finally {
      setHoundsLoading(false);
    }
  };

  /** Persist an OFF product locally, then select it for quantity entry. */
  const adoptHound = async (p: OffProduct) => {
    setFormError(null);
    try {
      const id = await insertFood(db, {
        name: p.name,
        brand: p.brand,
        barcode: p.barcode,
        source: 'openfoodfacts',
        serving_size_g: null,
        calories_per_100g: p.calories_per_100g,
        protein_per_100g: p.protein_per_100g,
        carbs_per_100g: p.carbs_per_100g,
        fats_per_100g: p.fats_per_100g,
        is_custom: 1,
      });
      selectFood({
        id,
        name: p.name,
        brand: p.brand,
        barcode: p.barcode,
        source: 'openfoodfacts',
        serving_size_g: null,
        calories_per_100g: p.calories_per_100g,
        protein_per_100g: p.protein_per_100g,
        carbs_per_100g: p.carbs_per_100g,
        fats_per_100g: p.fats_per_100g,
        is_custom: 1,
        created_at: '',
      });
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'The hounds dragged in something rotten.'
      );
    }
  };

  /** Shared XP/streak tail for every successful log. */
  const afterLog = async () => {
    await awardXp(db, 'meal_logged');
    await touchLoggingStreak(db, date);
    await sweepAchievements(db);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
      () => {}
    );
  };

  const confirmSelected = async () => {
    if (!selected || !preview) {
      setFormError('Enter a quantity above zero.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await logFoodEntry(db, {
        food_id: selected.food_id,
        date,
        meal_type: meal,
        name: selected.brand ? `${selected.name} (${selected.brand})` : selected.name,
        quantity_g: Number(qty),
        calories_kcal: preview.calories,
        protein_g: preview.protein,
        carbs_g: preview.carbs,
        fats_g: preview.fats,
      });
      await afterLog();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'The offering was refused.');
    } finally {
      setSaving(false);
    }
  };

  const confirmManual = async () => {
    const name = manualName.trim();
    const kcal = Number(manualKcal);
    const protein = Number(manualProtein);
    const carbs = Number(manualCarbs);
    const fats = Number(manualFats);
    const grams = Number(manualQty);

    if (!name) {
      setFormError('A name is required.');
      return;
    }
    if (![kcal, protein, carbs, fats].every((n) => Number.isFinite(n) && n >= 0)) {
      setFormError('Calories and macros must be zero or more.');
      return;
    }
    if (!Number.isFinite(grams) || grams <= 0) {
      setFormError('Quantity must be greater than zero.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const brand = manualBrand.trim() ? manualBrand.trim() : null;
      const foodId = await insertFood(db, {
        name,
        brand,
        barcode: null,
        source: 'manual',
        serving_size_g: null,
        calories_per_100g: kcal,
        protein_per_100g: protein,
        carbs_per_100g: carbs,
        fats_per_100g: fats,
        is_custom: 1,
      });
      const k = grams / 100;
      await logFoodEntry(db, {
        food_id: foodId,
        date,
        meal_type: manualMeal,
        name: brand ? `${name} (${brand})` : name,
        quantity_g: grams,
        calories_kcal: kcal * k,
        protein_g: protein * k,
        carbs_g: carbs * k,
        fats_g: fats * k,
      });
      await afterLog();
      router.back();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'The offering was refused.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Add Food"
      subtitle={`Logging for ${date}`}
      scanlines={false}
    >
      <Segment<Mode>
        label="Mode"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setFormError(null);
        }}
        options={[
          { value: 'search', label: 'Search' },
          { value: 'manual', label: 'Manual' },
        ]}
      />

      {formError ? (
        <Panel accent={colors.bloodRed} style={styles.errorPanel}>
          <AppText variant="body" color={colors.bloodRed}>
            {formError}
          </AppText>
        </Panel>
      ) : null}

      {mode === 'search' ? (
        <>
          <Panel accent={colors.cyanRune} title="Seek Prey">
            <View style={styles.form}>
              <Field
                label="Search"
                value={query}
                onChangeText={setQuery}
                placeholder="Chicken, oats, whey…"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
              />
            </View>
          </Panel>

          {/* ── Local results ─────────────────────────────────────── */}
          <SectionHeader title="Larder" />
          {loading ? (
            <Panel accent={colors.tombGrey}>
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.ashGrey} />
                <AppText variant="caption">Rummaging…</AppText>
              </View>
            </Panel>
          ) : results.length === 0 ? (
            <EmptyState
              title="Nothing in the larder"
              message="No local match. Unleash the hounds, or enter it by hand."
            />
          ) : (
            <View style={styles.list}>
              {results.map((f) => (
                <TouchableOpacity
                  key={f.id}
                  activeOpacity={0.7}
                  onPress={() => selectFood(f)}
                  accessibilityRole="button"
                  accessibilityLabel={`${f.name}${
                    f.brand ? ` by ${f.brand}` : ''
                  }, ${Math.round(f.calories_per_100g)} calories per 100 grams`}
                >
                  <Panel accent={colors.tombGrey}>
                    <View style={styles.row}>
                      <View style={styles.rowText}>
                        <AppText variant="body" numberOfLines={1}>
                          {f.name}
                        </AppText>
                        <AppText variant="caption" numberOfLines={1}>
                          {f.brand ?? 'no brand'} · P{Math.round(f.protein_per_100g)}g
                        </AppText>
                      </View>
                      <AppText variant="mono" color={colors.rustOrange}>
                        {Math.round(f.calories_per_100g)}
                      </AppText>
                    </View>
                  </Panel>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* ── Online fallback ───────────────────────────────────── */}
          <SectionHeader title="Wilds" />
          <Panel accent={colors.voidPurple}>
            <AppText variant="caption" style={styles.houndNote}>
              The larder is empty of it? Send the hounds into the open internet.
            </AppText>
            <View style={styles.houndBtn}>
              <PixelButton
                label={houndsLoading ? 'Hunting…' : 'Unleash the Hounds'}
                variant="secondary"
                block
                onPress={runHounds}
                disabled={houndsLoading}
                accessibilityHint="Search Open Food Facts online"
              />
            </View>
            {houndsError ? (
              <AppText variant="caption" color={colors.rustOrange} style={styles.houndNote}>
                {houndsError}
              </AppText>
            ) : null}
          </Panel>

          {hounds.length > 0 && !houndsLoading ? (
            <>
              <AppText
                variant="pixel"
                caps
                color={colors.voidPurple}
                style={styles.subhead}
              >
                From the Wilds
              </AppText>
              <View style={styles.list}>
                {hounds.map((p, i) => (
                  <TouchableOpacity
                    key={`${p.barcode ?? p.name}-${i}-${houndNonce}`}
                    activeOpacity={0.7}
                    onPress={() => adoptHound(p)}
                    accessibilityRole="button"
                    accessibilityLabel={`Import ${p.name}${
                      p.brand ? ` by ${p.brand}` : ''
                    }, ${Math.round(p.calories_per_100g)} calories per 100 grams`}
                  >
                    <Panel accent={colors.voidPurple}>
                      <View style={styles.row}>
                        <View style={styles.rowText}>
                          <AppText variant="body" numberOfLines={2}>
                            {p.name}
                          </AppText>
                          <AppText variant="caption" numberOfLines={1}>
                            {p.brand ?? 'no brand'} · P
                            {Math.round(p.protein_per_100g)}g
                          </AppText>
                        </View>
                        <AppText variant="mono" color={colors.voidPurple}>
                          {Math.round(p.calories_per_100g)}
                        </AppText>
                      </View>
                    </Panel>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}

          {/* ── Quantity entry for a tapped search/wilds item ─────── */}
          {selected ? (
            <>
              <SectionHeader title="Portion" />
              <Panel accent={colors.bloodRed} title={selected.name}>
                <View style={styles.form}>
                  {selected.brand ? (
                    <AppText variant="caption">{selected.brand}</AppText>
                  ) : null}
                  <Field
                    label="Quantity"
                    value={qty}
                    onChangeText={setQty}
                    keyboardType="decimal-pad"
                    suffix="g"
                    hint={`Per 100g: ${Math.round(selected.calories_per_100g)} kcal · P${Math.round(
                      selected.protein_per_100g
                    )} C${Math.round(selected.carbs_per_100g)} F${Math.round(
                      selected.fats_per_100g
                    )}`}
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

                <View style={styles.preview}>
                  <View style={styles.previewRow}>
                    <AppText variant="caption">Calories</AppText>
                    <AppText variant="mono" color={colors.rustOrange}>
                      {preview ? Math.round(preview.calories) : 0} kcal
                    </AppText>
                  </View>
                  <View style={styles.previewRow}>
                    <AppText variant="caption">Protein</AppText>
                    <AppText variant="mono" color={colors.toxicGreen}>
                      {preview ? Math.round(preview.protein) : 0} g
                    </AppText>
                  </View>
                  <View style={styles.previewRow}>
                    <AppText variant="caption">Carbs</AppText>
                    <AppText variant="mono" color={colors.cyanRune}>
                      {preview ? Math.round(preview.carbs) : 0} g
                    </AppText>
                  </View>
                  <View style={styles.previewRow}>
                    <AppText variant="caption">Fats</AppText>
                    <AppText variant="mono" color={colors.sulfurYellow}>
                      {preview ? Math.round(preview.fats) : 0} g
                    </AppText>
                  </View>
                </View>

                <View style={styles.confirm}>
                  <PixelButton
                    label={saving ? 'Binding…' : 'Log It'}
                    block
                    onPress={confirmSelected}
                    disabled={saving || !preview}
                  />
                </View>
              </Panel>
            </>
          ) : null}
        </>
      ) : (
        /* ── Manual mode ─────────────────────────────────────────── */
        <Panel accent={colors.sulfurYellow} title="By Hand">
          <View style={styles.form}>
            <Field
              label="Name"
              value={manualName}
              onChangeText={setManualName}
              placeholder="Mystery stew"
              autoCapitalize="words"
            />
            <Field
              label="Brand"
              value={manualBrand}
              onChangeText={setManualBrand}
              placeholder="optional"
              autoCapitalize="words"
            />
            <Field
              label="Calories per 100g"
              value={manualKcal}
              onChangeText={setManualKcal}
              keyboardType="decimal-pad"
              suffix="kcal"
            />
            <Field
              label="Protein per 100g"
              value={manualProtein}
              onChangeText={setManualProtein}
              keyboardType="decimal-pad"
              suffix="g"
            />
            <Field
              label="Carbs per 100g"
              value={manualCarbs}
              onChangeText={setManualCarbs}
              keyboardType="decimal-pad"
              suffix="g"
            />
            <Field
              label="Fats per 100g"
              value={manualFats}
              onChangeText={setManualFats}
              keyboardType="decimal-pad"
              suffix="g"
            />
            <Divider />
            <Field
              label="Quantity"
              value={manualQty}
              onChangeText={setManualQty}
              keyboardType="decimal-pad"
              suffix="g"
            />
            <Segment<MealType>
              label="Meal"
              value={manualMeal}
              onChange={setManualMeal}
              accent={colors.rustOrange}
              options={mealOptions}
            />
          </View>
          <View style={styles.confirm}>
            <PixelButton
              label={saving ? 'Binding…' : 'Save and Log'}
              block
              onPress={confirmManual}
              disabled={saving}
            />
          </View>
          <AppText variant="caption" style={styles.houndNote}>
            {FLAVOR.mealLogged}
          </AppText>
        </Panel>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  errorPanel: { marginTop: spacing.md },
  form: { gap: spacing.md, paddingTop: spacing.sm },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowText: { flex: 1, gap: 2 },
  houndNote: { marginTop: spacing.sm },
  houndBtn: { marginTop: spacing.sm },
  subhead: { marginTop: spacing.md, marginBottom: spacing.sm },
  preview: { gap: spacing.xs },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  confirm: { marginTop: spacing.lg },
});
