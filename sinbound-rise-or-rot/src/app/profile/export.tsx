/**
 * Data Export (spec §6 — profile/export).
 *
 * Reads every user table and renders the whole thing as a JSON blob in a
 * read-only, scrollable text box so the user can select and copy it manually.
 *
 * Honesty note: clipboard sharing and file writing are NOT wired up — the
 * caption says so. We do not claim to save or share anything we don't.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { SectionHeader } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { colors, fonts, fontSize, radius, spacing } from '../../theme/tokens';

/** Table → row shape. Values are unknown by nature; only keys matter here. */
const TABLES = [
  'user_profile',
  'user_goals',
  'workout_sessions',
  'workout_sets',
  'exercises',
  'workout_templates',
  'template_exercises',
  'foods',
  'food_entries',
  'weight_logs',
  'muscle_levels',
  'user_progress',
  'achievements',
  'user_achievements',
  'quests',
  'user_quests',
] as const;

type TableName = (typeof TABLES)[number];
type Row = Record<string, unknown>;
type ExportData = Record<TableName, Row[]>;

const EMPTY: ExportData = {
  user_profile: [],
  user_goals: [],
  workout_sessions: [],
  workout_sets: [],
  exercises: [],
  workout_templates: [],
  template_exercises: [],
  foods: [],
  food_entries: [],
  weight_logs: [],
  muscle_levels: [],
  user_progress: [],
  achievements: [],
  user_achievements: [],
  quests: [],
  user_quests: [],
};

export default function ExportScreen() {
  const { data, loading } = useQuery<ExportData>(
    async (d) => {
      const entries = await Promise.all(
        TABLES.map(async (t) => {
          const rows = await d.getAllAsync<Row>(`SELECT * FROM ${t}`);
          return [t, rows] as const;
        })
      );
      const out = { ...EMPTY };
      for (const [t, rows] of entries) {
        out[t] = rows;
      }
      return out;
    },
    EMPTY,
    []
  );

  const [json, setJson] = useState<string | null>(null);

  const totalRows = useMemo(
    () => TABLES.reduce((sum, t) => sum + data[t].length, 0),
    [data]
  );

  const generate = () => {
    const payload = {
      meta: {
        app: 'sinbound-rise-or-rot',
        version: '1.0.0',
        exported_at: new Date().toISOString(),
        note: 'Local data export. Contains no server-side records.',
      },
      tables: data,
    };
    setJson(JSON.stringify(payload, null, 2));
  };

  if (loading) {
    return (
      <Screen title="Export Data" subtitle="Gathering the record…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Counting rows…</AppText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Export Data" subtitle="Your ledger, as plain JSON.">
      <Panel accent={colors.rustOrange} title="Summary">
        <AppText variant="caption">
          {totalRows} rows across {TABLES.length} tables.
        </AppText>
        <Divider />
        <View style={styles.counts}>
          {TABLES.map((t) => (
            <View key={t} style={styles.countRow}>
              <AppText variant="caption">{t}</AppText>
              <AppText
                variant="mono"
                color={data[t].length > 0 ? colors.boneWhite : colors.tombGrey}
              >
                {data[t].length}
              </AppText>
            </View>
          ))}
        </View>
      </Panel>

      <SectionHeader title="Generate" />
      <PixelButton
        label={json ? 'Regenerate Export' : 'Generate Export'}
        block
        onPress={generate}
        accessibilityHint="Builds the JSON snapshot into a text box below"
      />

      {json ? (
        <>
          <SectionHeader title="Snapshot" />
          <Panel accent={colors.tombGrey} flush>
            <TextInput
              value={json}
              editable={false}
              multiline
              selectTextOnFocus
              accessibilityLabel="Exported JSON data"
              style={styles.jsonBox}
            />
          </Panel>
          <AppText variant="caption" style={styles.note}>
            Select the text above and copy it by hand. Clipboard sharing and
            file saving are not wired up — this screen shows the data, it does
            not send it anywhere.
          </AppText>
        </>
      ) : (
        <AppText variant="caption" style={styles.note}>
          Press Generate to build the snapshot. Nothing leaves this device.
        </AppText>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  counts: { gap: spacing.xs },
  countRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  jsonBox: {
    minHeight: 280,
    maxHeight: 420,
    padding: spacing.md,
    color: colors.boneWhite,
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    textAlignVertical: 'top',
    backgroundColor: colors.stoneGrey,
    borderRadius: radius.sm,
  },
  note: { marginTop: spacing.md },
});
