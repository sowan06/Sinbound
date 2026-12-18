/**
 * Settings (spec §6 — profile/settings).
 *
 * Profile summary + editable name, a metric-only units note, app info, and a
 * rust-orange Danger zone that wipes every user table behind a destructive
 * confirmation. After the wipe a fresh `user_progress` row is seeded and the
 * user is sent back to onboarding.
 */

import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View, Alert } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { Field } from '../../components/Field';
import { SectionHeader } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { getProfile, saveProfile } from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';

const APP_VERSION = '1.0.0';

/** User-owned tables, wiped in FK-safe order (children before parents). */
const WIPE_TABLES = [
  'workout_sets',
  'workout_sessions',
  'workout_templates',
  'template_exercises',
  'food_entries',
  'weight_logs',
  'user_achievements',
  'user_quests',
  'user_progress',
  'user_goals',
  'user_profile',
] as const;

export default function SettingsScreen() {
  const db = useSQLiteContext();

  const { data, loading, reload } = useQuery(
    (d) => getProfile(d),
    null as Awaited<ReturnType<typeof getProfile>> | null,
    []
  );

  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Seed the editable name from the loaded profile the first time it arrives.
  // Adjusting state during render (rather than in an effect) is React's
  // recommended pattern for "reset state when a source value changes" — it
  // avoids the extra commit and cascading render an effect would cause.
  const [seededFrom, setSeededFrom] = useState<unknown>(null);
  if (!loading && data && seededFrom !== data) {
    setSeededFrom(data);
    setName(data.name ?? '');
  }

  const saveName = async () => {
    if (!data) {
      setError('No profile exists to edit.');
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      setError('A name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await saveProfile(db, {
        name: trimmed,
        gender: data.gender === 'female' ? 'female' : 'male',
        birth_date: data.birth_date ?? '1990-01-01',
        height_cm: data.height_cm ?? 0,
        current_weight_kg: data.current_weight_kg ?? 0,
        activity_level: data.activity_level ?? 'moderate',
        goal: data.goal ?? 'maintain',
        macro_method: data.macro_method ?? 'balanced',
        tdee_kcal: data.tdee_kcal ?? 0,
        calorie_target_kcal: data.calorie_target_kcal ?? 0,
      });
      setMessage('Name rewritten in the ledger.');
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The ledger refused the change.');
    } finally {
      setSaving(false);
    }
  };

  const wipe = async () => {
    setWiping(true);
    setError(null);
    setMessage(null);
    try {
      for (const table of WIPE_TABLES) {
        await db.execAsync(`DELETE FROM ${table};`);
      }
      await db.execAsync(
        `INSERT INTO user_progress
           (user_id, total_xp, activity_xp, activity_rank, current_level, main_level_title, workout_streak, logging_streak)
         VALUES (1, 0, 0, 'Damned', 1, 'Roadkill', 0, 0);`
      );
      router.replace('/onboarding');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The purge failed. The filth remains.');
    } finally {
      setWiping(false);
    }
  };

  const confirmWipe = () => {
    Alert.alert(
      'Wipe All Data',
      'Every log, raid, weight and trophy will be erased. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Wipe Everything', style: 'destructive', onPress: () => void wipe() },
      ]
    );
  };

  if (loading) {
    return (
      <Screen title="Settings" subtitle="Opening the ledger…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Settings" subtitle="Your ledger and its limits." scanlines={false}>
      {message ? (
        <Panel accent={colors.toxicGreen} style={styles.banner}>
          <AppText variant="body" color={colors.toxicGreen}>
            {message}
          </AppText>
        </Panel>
      ) : null}
      {error ? (
        <Panel accent={colors.bloodRed} style={styles.banner}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : null}

      {/* ── Profile summary ──────────────────────────────────────── */}
      <Panel accent={colors.cyanRune} title="Identity">
        {data ? (
          <>
            <Row label="Name" value={data.name ?? 'Nameless'} />
            <Row label="Gender" value={data.gender === 'female' ? 'Female' : data.gender === 'male' ? 'Male' : '—'} />
            <Row label="Birth date" value={data.birth_date ?? '—'} />
            <Row label="Height" value={data.height_cm ? `${data.height_cm} cm` : '—'} />
            <Row
              label="Bodyweight"
              value={data.current_weight_kg ? `${data.current_weight_kg} kg` : '—'}
            />
            <Row label="Activity" value={data.activity_level ?? '—'} />
            <Row label="Goal" value={data.goal ?? '—'} />
            <Row
              label="TDEE"
              value={data.tdee_kcal ? `${Math.round(data.tdee_kcal)} kcal` : '—'}
            />
            <Divider />
            <View style={styles.form}>
              <Field
                label="Name"
                value={name}
                onChangeText={setName}
                placeholder="What do they call you?"
                autoCapitalize="words"
              />
              <PixelButton
                label={saving ? 'Saving…' : 'Save Name'}
                onPress={saveName}
                disabled={saving}
              />
            </View>
          </>
        ) : (
          <AppText variant="bodyMuted">
            No profile bound yet. Complete onboarding to fill this ledger.
          </AppText>
        )}
      </Panel>

      {/* ── Units ────────────────────────────────────────────────── */}
      <SectionHeader title="Units" />
      <Panel accent={colors.tombGrey}>
        <AppText variant="body">Metric only (kg, cm).</AppText>
        <AppText variant="caption" style={styles.note}>
          The pit does not convert. There is no imperial toggle — enter weights
          and distances in metric and they will be treated as such.
        </AppText>
      </Panel>

      {/* ── App info ─────────────────────────────────────────────── */}
      <SectionHeader title="App Info" />
      <Panel accent={colors.tombGrey}>
        <Row label="Version" value={APP_VERSION} />
        <Row label="Storage" value="Local, offline" />
        <AppText variant="caption" style={styles.note}>
          All data is stored locally on this device in a SQLite database. Nothing
          is transmitted anywhere. Use Export to take a copy with you.
        </AppText>
        <View style={styles.infoActions}>
          <PixelButton
            label="Export Data"
            variant="secondary"
            block
            onPress={() => router.push('/profile/export')}
          />
        </View>
      </Panel>

      {/* ── Danger zone ──────────────────────────────────────────── */}
      <SectionHeader title="Danger" />
      <Panel accent={colors.rustOrange} title="Wipe All Data">
        <AppText variant="caption">
          Deletes every workout, food entry, weigh-in, trophy and quest record,
          then resets your profile. Irreversible.
        </AppText>
        <View style={styles.dangerActions}>
          <PixelButton
            label={wiping ? 'Purging…' : 'Wipe All Data'}
            variant="danger"
            block
            onPress={confirmWipe}
            disabled={wiping}
            accessibilityHint="Opens a destructive confirmation dialog"
          />
        </View>
      </Panel>

      <TouchableOpacity
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={styles.back}
      >
        <AppText variant="caption">Back</AppText>
      </TouchableOpacity>
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <AppText variant="label">{label}</AppText>
      <AppText variant="bodyMuted">{value}</AppText>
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
  banner: { marginBottom: spacing.md },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.md,
  },
  form: { gap: spacing.md },
  note: { marginTop: spacing.sm },
  infoActions: { marginTop: spacing.md },
  dangerActions: { marginTop: spacing.md },
  back: { alignSelf: 'center', marginTop: spacing.lg, padding: spacing.sm },
});
