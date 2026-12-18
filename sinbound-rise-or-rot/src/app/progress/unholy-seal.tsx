/**
 * The Unholy Seal (spec §5) — a donut sigil of muscle levels.
 *
 * Each wedge is one muscle group, its angular span proportional to the group's
 * level (with a floor so no group vanishes). The centre carries the main level
 * and title; below, a legend spells out every group in full.
 *
 * The wedges are real SVG paths: polar coordinates are converted to cartesian
 * and filled, so the geometry is exact rather than approximated with strokes.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider } from '../../components/Panel';
import { EmptyState, SectionHeader } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import {
  getMuscleLevelViews,
  getProfile,
  mainLevelFromMuscleLevels,
  type MuscleLevelView,
} from '../../db/queries';
import { colors, muscleColors, spacing } from '../../theme/tokens';
import { mainTitleForLevel, muscleTitleForLevel } from '../../lib/gamification';
import { weakMuscleWarning } from '../../lib/flavor';

const SIZE = 240;
const CENTER = SIZE / 2;
const OUTER_R = SIZE / 2 - 4;
const INNER_R = OUTER_R * 0.58;
/** Minimum angular share so a level-1 group still renders a sliver. */
const MIN_SHARE = 0.04;

function polar(cx: number, cy: number, r: number, angle: number): [number, number] {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

/** A filled annulus wedge between two angles, sweep = end - start (radians). */
function wedgePath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  start: number,
  end: number
): string {
  const largeArc = end - start > Math.PI ? 1 : 0;
  const [ox1, oy1] = polar(cx, cy, outer, start);
  const [ox2, oy2] = polar(cx, cy, outer, end);
  const [ix2, iy2] = polar(cx, cy, inner, end);
  const [ix1, iy1] = polar(cx, cy, inner, start);

  return [
    `M ${ox1} ${oy1}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${ox2} ${oy2}`,
    `L ${ix2} ${iy2}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${ix1} ${iy1}`,
    'Z',
  ].join(' ');
}

export default function UnholySealScreen() {
  const { data, loading } = useQuery(
    async (db) => {
      const profile = await getProfile(db);
      const muscles = await getMuscleLevelViews(db, profile?.current_weight_kg ?? 0);
      return { muscles, bodyweight: profile?.current_weight_kg ?? 0 };
    },
    {
      muscles: [] as MuscleLevelView[],
      bodyweight: 0,
    },
    []
  );

  const mainLevel = mainLevelFromMuscleLevels(data.muscles);

  // Proportional spans with a minimum share for every rendered group.
  const wedges = useMemo(() => {
    if (data.muscles.length === 0) return [];
    const total = data.muscles.reduce((s, m) => s + Math.max(1, m.level), 0);
    const raw = data.muscles.map((m) => ({
      m,
      share: Math.max(MIN_SHARE, Math.max(1, m.level) / total),
    }));
    const norm = raw.reduce((s, r) => s + r.share, 0);

    let angle = -Math.PI / 2; // start at 12 o'clock
    return raw.map(({ m, share }) => {
      const sweep = (share / norm) * Math.PI * 2;
      const start = angle;
      const end = angle + sweep;
      angle = end;
      return { view: m, start, end };
    });
  }, [data.muscles]);

  const weakest = useMemo(() => {
    const withData = data.muscles.filter((m) => m.estimated_1rm > 0);
    if (withData.length === 0) return null;
    return withData.reduce((min, m) => (m.level < min.level ? m : min));
  }, [data.muscles]);

  if (loading) {
    return (
      <Screen title="Unholy Seal" subtitle="The sigil of your strength." scanlines={false}>
        <AppText variant="bodyMuted">Inscribing the sigil…</AppText>
      </Screen>
    );
  }

  if (data.muscles.length === 0) {
    return (
      <Screen title="Unholy Seal" subtitle="The sigil of your strength." scanlines={false}>
        <EmptyState
          title="No sinew bound"
          message="Log working sets and the seal will take shape from your efforts."
        />
      </Screen>
    );
  }

  return (
    <Screen title="Unholy Seal" subtitle="The sigil of your strength.">
      <Panel accent={colors.bloodRed} style={styles.sigilPanel}>
        <Svg width={SIZE} height={SIZE}>
          {wedges.map(({ view, start, end }) => {
            const color = muscleColors[view.group.key] ?? colors.ashGrey;
            return (
              <Path
                key={view.group.key}
                d={wedgePath(CENTER, CENTER, INNER_R, OUTER_R, start, end)}
                fill={color}
                stroke={colors.voidBlack}
                strokeWidth={2}
              />
            );
          })}
        </Svg>
        <View style={styles.center} pointerEvents="none">
          <AppText variant="display" color={colors.boneWhite} center>
            {mainLevel}
          </AppText>
          <AppText variant="pixelSmall" color={colors.bloodRed} caps center>
            {mainTitleForLevel(mainLevel)}
          </AppText>
        </View>
      </Panel>

      <AppText variant="caption" center style={styles.summary}>
        {data.muscles.length} muscle groups sealed. Main level {mainLevel} —{' '}
        {mainTitleForLevel(mainLevel)}. Weights measured against{' '}
        {data.bodyweight > 0 ? `${data.bodyweight} kg` : 'an unset bodyweight'}.
      </AppText>

      {weakest ? (
        <Panel accent={colors.rustOrange} style={styles.warning}>
          <AppText variant="pixelSmall" color={colors.rustOrange} caps>
            Weakest Link
          </AppText>
          <AppText variant="body" color={colors.rustOrange}>
            {weakMuscleWarning(
              weakest.group.name,
              muscleTitleForLevel(weakest.level)
            )}
          </AppText>
        </Panel>
      ) : null}

      <SectionHeader title="Legend" />
      <Panel accent={colors.tombGrey}>
        {data.muscles.map((m, i) => {
          const color = muscleColors[m.group.key] ?? colors.ashGrey;
          return (
            <View key={m.group.key}>
              {i > 0 ? <Divider /> : null}
              <View
                style={styles.legendRow}
                accessibilityLabel={`${m.group.name}: level ${m.level}, ${muscleTitleForLevel(
                  m.level
                )}, best estimated 1RM ${m.estimated_1rm} kilograms, ratio ${m.ratio} times bodyweight`}
              >
                <View style={[styles.swatch, { backgroundColor: color }]} />
                <View style={styles.legendText}>
                  <AppText variant="body" color={color}>
                    {m.group.name}
                  </AppText>
                  <AppText variant="caption">
                    {muscleTitleForLevel(m.level)}
                  </AppText>
                </View>
                <View style={styles.legendStats}>
                  <AppText variant="pixelSmall" color={color} caps>
                    Lv {m.level}
                  </AppText>
                  <AppText variant="caption">
                    {m.estimated_1rm > 0 ? `${m.estimated_1rm} kg` : 'no data'}
                  </AppText>
                  <AppText variant="caption">
                    {m.ratio.toFixed(2)}x bw
                  </AppText>
                </View>
              </View>
            </View>
          );
        })}
      </Panel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sigilPanel: { alignItems: 'center', paddingVertical: spacing.lg },
  center: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  summary: { marginTop: spacing.md },
  warning: { marginTop: spacing.md, gap: spacing.xs },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  swatch: { width: 14, height: 14, borderRadius: 2 },
  legendText: { flex: 1, gap: 2 },
  legendStats: { alignItems: 'flex-end', gap: 2 },
});
