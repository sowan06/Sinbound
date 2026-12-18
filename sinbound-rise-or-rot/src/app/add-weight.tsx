/**
 * Quick weigh-in (spec §6 — add-weight).
 * Deliberately minimal: open, type, confirm. Streaks live and die on how
 * frictionless this screen is.
 */

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Panel, Divider } from '../components/Panel';
import { PixelButton } from '../components/PixelButton';
import { Field } from '../components/Field';
import { useQuery } from '../hooks/useQuery';
import {
  getLatestWeight,
  getWeightLogs,
  logWeight,
  todayISO,
} from '../db/queries';
import { colors, spacing } from '../theme/tokens';
import { FLAVOR } from '../lib/flavor';
import { awardXp, touchLoggingStreak, sweepAchievements } from '../lib/progress';

export default function AddWeightScreen() {
  const db = useSQLiteContext();
  const [date, setDate] = useState(todayISO());
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const { data, reload } = useQuery(
    async (d) => {
      const [latest, logs] = await Promise.all([
        getLatestWeight(d),
        getWeightLogs(d, 8),
      ]);
      return { latest, logs };
    },
    {
      latest: null as Awaited<ReturnType<typeof getLatestWeight>>,
      logs: [] as Awaited<ReturnType<typeof getWeightLogs>>,
    },
    []
  );

  // Pre-fill with the last known weight so the common case is one tap.
  const initialised = React.useRef(false);
  React.useEffect(() => {
    if (!initialised.current && data.latest) {
      setValue(String(data.latest.weight_kg));
      initialised.current = true;
    }
  }, [data.latest]);

  const save = async () => {
    const w = Number(value);
    if (!w || w < 25 || w > 400) {
      setError('Enter a weight between 25 and 400 kg.');
      return;
    }
    setError(null);
    try {
      await logWeight(db, w, date);
      await touchLoggingStreak(db, date);
      await awardXp(db, 'weight_logged');
      const unlocked = await sweepAchievements(db);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success
      ).catch(() => {});
      setSaved(true);
      reload();
      if (unlocked.length === 0) {
        // Brief confirmation, then leave — no dead end.
        setTimeout(() => router.back(), 700);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The scales rejected it.');
    }
  };

  return (
    <Screen title="Weigh-In" subtitle={FLAVOR.weightLogged} scanlines={false}>
      <Panel accent={colors.cyanRune} title="Record">
        <View style={styles.form}>
          <Field
            label="Bodyweight"
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder="80.0"
            suffix="kg"
            autoFocus
            error={error}
            hint={
              data.latest
                ? `Last recorded: ${data.latest.weight_kg} kg on ${data.latest.date}`
                : 'No previous weigh-in.'
            }
          />
          <Field
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            hint="Backdate if you weighed in earlier."
          />
        </View>

        <View style={styles.actions}>
          <PixelButton
            label={saved ? 'Recorded' : 'Record Weight'}
            block
            onPress={save}
            disabled={saved}
          />
        </View>
      </Panel>

      {data.logs.length > 0 ? (
        <>
          <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
            Recent
          </AppText>
          <Panel accent={colors.tombGrey} flush>
            {data.logs.map((l, i) => (
              <View key={l.id}>
                {i > 0 ? <Divider /> : null}
                <View style={styles.logRow}>
                  <AppText variant="bodyMuted">{l.date}</AppText>
                  <AppText variant="mono" color={colors.cyanRune}>
                    {l.weight_kg} kg
                  </AppText>
                </View>
              </View>
            ))}
          </Panel>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md, paddingTop: spacing.sm },
  actions: { marginTop: spacing.lg },
  sectionTitle: { marginTop: spacing.xl, marginBottom: spacing.sm },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
});
