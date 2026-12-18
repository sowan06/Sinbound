/**
 * WeightTrend — the bodyweight card used on the Lair dashboard.
 *
 * Replaces the old dedicated `/progress/weight` screen. Everything that screen
 * did now happens here, inline, where the number is actually wanted:
 *   - a compact trend chart (no axis chrome — the shape is the point),
 *   - the current value and net change,
 *   - a quick weigh-in field so logging never leaves the dashboard.
 *
 * Ownership note: this component owns its own query and its own insert, so the
 * Lair screen stays a layout file and the data logic stays in one place.
 */

import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { AppText } from './AppText';
import { Panel } from './Panel';
import { PixelButton } from './PixelButton';
import { LineChart } from './Charts';
import { useQuery } from '../hooks/useQuery';
import { getWeightLogs, logWeight, todayISO } from '../db/queries';
import { colors, fonts, fontSize, spacing } from '../theme/tokens';

/** Days of history the chart shows. */
const RANGE_DAYS = 60;
/** Compact chart height, per the brief: enough for a trend, not a wall. */
const CHART_H = 110;

export function WeightTrend() {
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState('');
  const [saved, setSaved] = useState(false);

  const { data, reload } = useQuery(
    (d) => getWeightLogs(d, RANGE_DAYS),
    [] as Awaited<ReturnType<typeof getWeightLogs>>,
    []
  );

  // getWeightLogs is DESC — reverse so the chart reads oldest → newest.
  const ascending = useMemo(() => [...data].reverse(), [data]);
  const points = useMemo(
    () => ascending.map((w, i) => ({ x: i, y: w.weight_kg })),
    [ascending]
  );

  const current = data.length > 0 ? data[0].weight_kg : null;
  const oldest = ascending.length > 0 ? ascending[0].weight_kg : null;
  const change =
    current !== null && oldest !== null
      ? Math.round((current - oldest) * 10) / 10
      : null;

  const save = useCallback(async () => {
    const value = Number.parseFloat(draft.replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0 || value > 500) return;
    await logWeight(db, Math.round(value * 10) / 10, todayISO());
    setDraft('');
    setSaved(true);
    reload();
  }, [db, draft, reload]);

  // Chart width: full screen minus the two screen gutters and the panel's
  // own horizontal padding.
  const chartWidth = Math.max(180, width - spacing.md * 4);

  const changeColor =
    change === null
      ? colors.ashGrey
      : change <= 0
        ? colors.toxicGreen
        : colors.rustOrange;

  return (
    <Panel accent={colors.cyanRune} title={`Weight · ${RANGE_DAYS}d`} glow>
      {/* Headline: the current value, large, with the net change beside it. */}
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <AppText variant="display" color={colors.cyanRune}>
            {current ?? '--'}
          </AppText>
          {current !== null ? <AppText variant="label">kg</AppText> : null}
        </View>
        {change !== null ? (
          <View style={styles.headRight}>
            <AppText variant="mono" color={changeColor} style={styles.delta}>
              {`${change > 0 ? '+' : ''}${change} kg`}
            </AppText>
            <AppText variant="caption">
              {data.length} weigh-in{data.length === 1 ? '' : 's'}
            </AppText>
          </View>
        ) : (
          <AppText variant="caption" style={styles.headNote}>
            {data.length === 1
              ? 'One point is a dot, not a trend.'
              : 'Log twice to see a trend.'}
          </AppText>
        )}
      </View>

      {/* Trend — compact mode drops the axis column so the line fills the card. */}
      <View style={styles.chartWrap}>
        <LineChart
          series={[{ color: colors.cyanRune, points, label: '' }]}
          width={chartWidth}
          height={CHART_H}
          compact
          emptyMessage="Record a weigh-in to begin the descent."
        />
      </View>

      {/* Quick weigh-in — logging stays on the dashboard. */}
      <View style={styles.quickRow}>
        <View style={styles.inputWrap}>
          <TextInput
            value={draft}
            onChangeText={(t) => {
              setDraft(t);
              setSaved(false);
            }}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder={current !== null ? String(current) : '0.0'}
            placeholderTextColor={colors.tombGrey}
            style={styles.input}
            accessibilityLabel="Today's bodyweight in kilograms"
            accessibilityHint={`Currently ${current ?? 'unset'} kilograms`}
            onSubmitEditing={save}
            returnKeyType="done"
          />
          <AppText variant="label" style={styles.inputSuffix}>
            kg
          </AppText>
        </View>
        <PixelButton
          label={saved ? 'Logged' : 'Weigh In'}
          variant="secondary"
          size="sm"
          disabled={saved || draft.trim().length === 0}
          onPress={save}
        />
      </View>
      {saved ? (
        <AppText variant="caption" color={colors.toxicGreen}>
          Recorded. The scales remember.
        </AppText>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  headLeft: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  headRight: { alignItems: 'flex-end' },
  headNote: { flexShrink: 1, textAlign: 'right' },
  delta: { fontSize: fontSize.md },
  chartWrap: { marginVertical: spacing.xs },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  inputWrap: {
    // Fixed-ish width so the field reads as a numeric entry, not a search bar;
    // the button then sits beside it without being squeezed.
    flexGrow: 0,
    flexBasis: 140,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.stoneGrey,
    borderWidth: 2,
    borderColor: colors.tombGrey,
    paddingHorizontal: spacing.sm,
    minHeight: 48,
  },
  input: {
    flex: 1,
    color: colors.boneWhite,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    paddingVertical: spacing.sm,
  },
  inputSuffix: { marginLeft: spacing.xs },
});
