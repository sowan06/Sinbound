/**
 * Display primitives shared across the Lair, Grimoire and Feast screens.
 */

import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fontSize, muscleColors, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Panel, ProgressBar } from './Panel';

/**
 * StatCard — a designed plate, not a plain box.
 *
 * The brief was "cards read too plain". The fix is the reference treatment
 * (spec examples 15–17): every plate gets its own designed furniture, so it
 * reads as a stamped sheet rather than a rectangle with text:
 *
 *   ┌──────────────────────────────┐
 *   │ ▚ LABEL            · · ·     │ ← tinted header strip + motif dots
 *   │                              │
 *   │  1,234  kg          [ ▤ ]    │ ← big figure + recessed icon well
 *   │  hint text                   │
 *   └──────────────────────────────┘
 *
 * Everything is drawn in `accent`, so a card's colour identity is consistent
 * from header to well. The tint is only a few percent of alpha, so it never
 * reduces text contrast (the figure and hint sit on the base plate, not on the
 * tint).
 */
export function StatCard({
  label,
  value,
  unit,
  accent = colors.boneWhite,
  hint,
  motif = 'dots',
  style,
}: {
  label: string;
  value: string | number;
  unit?: string;
  accent?: string;
  hint?: string;
  /** Decorative motif in the header — 'dots', 'slashes', or 'none'. */
  motif?: 'dots' | 'slashes' | 'none';
  style?: ViewStyle;
}) {
  return (
    <Panel accent={accent} depth="raised" ornate style={[styles.statCard, style]}>
      {/* Header strip: label + motif, tinted with the accent. */}
      <View style={[styles.statHeader, { borderBottomColor: `${accent}55` }]}>
        <View style={[styles.statHeaderTick, { backgroundColor: accent }]} />
        <AppText variant="pixelSmall" caps color={accent} style={styles.statHeaderLabel}>
          {label}
        </AppText>
        <Motif kind={motif} color={accent} />
      </View>

      <View style={styles.statBody}>
        <View style={styles.statValueRow}>
          {/* Tabular Inter rather than the display face: New Rocker is
              decorative and its digits are hard to scan at a glance. Long
              values (e.g. "438,464") shrink to fit one line rather than wrap. */}
          <AppText
            variant="mono"
            color={accent}
            style={styles.statValue}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.55}
          >
            {value}
          </AppText>
          {unit ? (
            <AppText variant="label" style={styles.statUnit}>
              {unit}
            </AppText>
          ) : null}
        </View>
        {/* Recessed icon well — a small sunken square that gives the card a
            "dial/gauge" affordance and balances the big figure. */}
        <View style={[styles.statWell, { borderColor: `${accent}66` }]}>
          <View style={[styles.statWellInner, { backgroundColor: `${accent}33` }]} />
        </View>
      </View>

      {hint ? (
        <AppText variant="caption" numberOfLines={2} style={styles.statHint}>
          {hint}
        </AppText>
      ) : null}
    </Panel>
  );
}

/** Tiny decorative row of marks — the "not just a box" header furniture. */
function Motif({ kind, color }: { kind: 'dots' | 'slashes' | 'none'; color: string }) {
  if (kind === 'none') return null;
  if (kind === 'slashes') {
    return (
      <View style={styles.motifRow}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={[styles.motifSlash, { backgroundColor: color, opacity: 0.7 - i * 0.18 }]}
          />
        ))}
      </View>
    );
  }
  return (
    <View style={styles.motifRow}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[styles.motifDot, { backgroundColor: color, opacity: 0.8 - i * 0.22 }]}
        />
      ))}
    </View>
  );
}

/**
 * Macronutrient ring. Rendered with SVG so the arc is crisp and themeable.
 * `value`/`target` drive the sweep; the centre shows the remaining amount.
 */
export function MacroRing({
  value,
  target,
  color,
  label,
  size = 92,
  stroke = 8,
}: {
  value: number;
  target: number;
  color: string;
  label: string;
  size?: number;
  stroke?: number;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const hasTarget = target > 0;
  const ratio = hasTarget ? Math.min(1, value / target) : 0;
  const remaining = Math.max(0, Math.round(target - value));
  // Only meaningful against a target — a zero target is not a target, so
  // "over" must not fire just because something was logged.
  const over = hasTarget && value > target;

  return (
    <View style={styles.ringWrap}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.stoneGrey}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? colors.rustOrange : color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c * ratio} ${c}`}
          strokeLinecap="butt"
          // Start the sweep at 12 o'clock.
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <AppText variant="mono" color={over ? colors.rustOrange : colors.boneWhite}>
          {Math.round(value)}
        </AppText>
        {hasTarget ? (
          <AppText variant="pixelSmall" caps>
            /{Math.round(target)}
          </AppText>
        ) : null}
      </View>
      <AppText variant="caption" color={color} caps style={styles.ringLabel}>
        {label}
      </AppText>
      <AppText variant="caption" color={colors.ashGrey}>
        {!hasTarget
          ? 'no target'
          : over
            ? `${Math.round(value - target)} over`
            : `${remaining} left`}
      </AppText>
    </View>
  );
}

/** Labelled progress row used for macro targets in a compact layout. */
export function MacroBar({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const ratio = target > 0 ? value / target : 0;
  return (
    <View style={styles.macroBar}>
      <View style={styles.macroBarHead}>
        <AppText variant="caption" color={color} caps>
          {label}
        </AppText>
        <AppText variant="caption" color={colors.ashGrey}>
          {/* Show a single figure when no target is set, rather than a
              meaningless "0 / 0g". */}
          {target > 0
            ? `${Math.round(value)} / ${Math.round(target)}g`
            : `${Math.round(value)}g`}
        </AppText>
      </View>
      <ProgressBar ratio={ratio} color={color} height={8} />
    </View>
  );
}

/** Muscle-group bar with its themed accent colour and level. */
export function MuscleBar({
  name,
  level,
  ratio,
  nextRatio,
  estimated1rm,
}: {
  name: string;
  level: number;
  ratio: number;
  nextRatio: number;
  estimated1rm: number;
}) {
  const color = muscleColors[name.toLowerCase()] ?? colors.boneWhite;
  const progress = nextRatio > 0 ? Math.min(1, ratio / nextRatio) : 1;
  return (
    <View style={styles.muscleRow}>
      <View style={styles.muscleHead}>
        <AppText variant="body" color={color}>
          {name}
        </AppText>
        <AppText variant="pixelSmall" color={color} caps>
          Lv {level}
        </AppText>
      </View>
      <ProgressBar ratio={progress} color={color} height={10} />
      <View style={styles.muscleFoot}>
        <AppText variant="caption">
          {ratio.toFixed(2)}x bw
        </AppText>
        <AppText variant="caption">
          {estimated1rm > 0 ? `1RM ${estimated1rm}kg` : 'no data'}
        </AppText>
      </View>
    </View>
  );
}

/** Dashed placeholder for empty lists, with a taunting line. */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <Panel accent={colors.tombGrey} style={styles.empty}>
      <AppText variant="heading" center>
        {title}
      </AppText>
      <AppText variant="bodyMuted" center style={styles.emptyMsg}>
        {message}
      </AppText>
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </Panel>
  );
}

/** Section heading separating blocks of content. */
export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionRow}>
        {/* Heavy left block + label: the section marker used throughout the
            reference art. Reads as a stamped tab, not just coloured text. */}
        <View style={styles.sectionBar} />
        <AppText variant="pixel" caps color={colors.bloodRed}>
          {title}
        </AppText>
        <View style={styles.sectionRule} />
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statCard: { flex: 1, padding: 0 },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderBottomWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  statHeaderTick: { width: 3, height: 9 },
  statHeaderLabel: { flexShrink: 1 },
  motifRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginLeft: 'auto' },
  motifDot: { width: 3, height: 3 },
  motifSlash: { width: 2, height: 8, transform: [{ rotate: '20deg' }] },
  statBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  statValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 4, flexShrink: 1 },
  statValue: { fontSize: fontSize.xxl, flexShrink: 1 },
  statUnit: { paddingBottom: 2 },
  statWell: {
    width: 26,
    height: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.voidBlack,
  },
  statWellInner: { width: 10, height: 10 },
  statHint: { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  ringWrap: { alignItems: 'center', gap: 2 },
  ringCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 92,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ringLabel: { marginTop: spacing.xs },
  macroBar: { gap: spacing.xs },
  macroBarHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muscleRow: { gap: spacing.xs, marginBottom: spacing.md },
  muscleHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  muscleFoot: { flexDirection: 'row', justifyContent: 'space-between' },
  empty: { gap: spacing.sm, paddingVertical: spacing.xl },
  emptyMsg: { paddingHorizontal: spacing.md },
  emptyAction: { alignItems: 'center', marginTop: spacing.sm },
  sectionHeader: {
    marginTop: spacing.lg,
    // Extra room below so a stamped button shadow in `action` never lands on
    // the panel border that follows this header.
    marginBottom: spacing.md,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 24,
  },
  sectionBar: {
    width: 4,
    height: 18,
    backgroundColor: colors.bloodRed,
  },
  sectionRule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.stoneGrey,
  },
});
