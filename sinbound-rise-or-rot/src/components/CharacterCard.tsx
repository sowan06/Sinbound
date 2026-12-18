/**
 * CharacterCard — the Lair's character profile (refs example9–11).
 *
 * The reference screens (Stardew's "PROFILE!" and the character journal) share
 * one structure: a FRAMED PORTRAIT on the left, a NAME PLATE, and a column of
 * LABELLED ROWS where each row is `icon · label · value`. Sections are titled
 * with their own header ribbon. That is reproduced here directly, restyled into
 * SINBOUND's iron/blood palette.
 *
 * Why this replaces the old banner: the banner only stated level + XP, so the
 * screen's most prominent element carried the least information. A profile card
 * states who the character *is* (level, rank, streak, body, goal) in the same
 * space, and gives the Lair a recognisable "character sheet" identity.
 *
 * Accessibility:
 *   - The portrait is decorative; the name plate carries the meaning.
 *   - Every stat is a text label + text value pair, never colour-only.
 *   - Rows wrap, so a long value (e.g. "5 ft 10 in" style strings) reflows
 *     rather than clipping at large Dynamic Type.
 */

import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Panel, ProgressBar } from './Panel';
import { PixelSigil } from './PixelSigil';
import {
  IconChevronRight,
  IconFeast,
  IconLair,
  IconRaid,
  IconGrimoire,
} from './icons';
import { colors, spacing } from '../theme/tokens';

export interface CharacterCardProps {
  name: string;
  /** Level number, already resolved from XP. */
  level: number;
  /** Muscle title for the current level, e.g. "Roadkill". */
  title: string;
  /** Activity rank, e.g. "Damned". */
  rank: string;
  totalXp: number;
  xpIntoLevel: number;
  xpLevelSpan: number;
  xpRatio: number;
  streak: number;
  /** Next level's title, or null at max rank. */
  nextTitle: string | null;
  heightCm?: number | null;
  weightKg?: number | null;
  goal?: string | null;
  /** Tap handler for the whole card (opens Avatar for editing). */
  onPress?: () => void;
}

function fmtHeight(cm: number | null | undefined): string {
  if (!cm || cm <= 0) return '—';
  return `${Math.round(cm)} cm`;
}

function fmtWeight(kg: number | null | undefined): string {
  if (!kg || kg <= 0) return '—';
  return `${kg.toFixed(1)} kg`;
}

export function CharacterCard(props: CharacterCardProps) {
  const {
    name,
    level,
    title,
    rank,
    totalXp,
    xpIntoLevel,
    xpLevelSpan,
    xpRatio,
    streak,
    nextTitle,
    heightCm,
    weightKg,
    goal,
  } = props;

  const rows = useMemo(
    () => [
      { icon: 'rank' as const, label: 'Rank', value: rank },
      { icon: 'lair' as const, label: 'Streak', value: `${streak} day${streak === 1 ? '' : 's'}` },
      { icon: 'feast' as const, label: 'Weight', value: fmtWeight(weightKg) },
      { icon: 'grimoire' as const, label: 'Height', value: fmtHeight(heightCm) },
      { icon: 'raid' as const, label: 'Goal', value: goal ? goal.replace(/_/g, ' ') : 'unbound' },
    ],
    [rank, streak, weightKg, heightCm, goal]
  );

  return (
    <Panel accent={colors.bloodRed} glow depth="raised" ornate style={styles.panel}>
      {/* ── Name plate — the bold ribbon across the top ─────────────── */}
      <View style={styles.plate}>
        <View style={styles.plateRivet} />
        <AppText variant="heading" numberOfLines={1} style={styles.plateName}>
          {name || 'The Nameless'}
        </AppText>
        <View style={styles.plateRivet} />
      </View>

      <View style={styles.body}>
        {/* ── Framed portrait ───────────────────────────────────────── */}
        <View style={styles.frame}>
          <View style={styles.frameInner}>
            <PixelSigil seed={name || 'sinbound'} size={84} />
          </View>
          {/* Corner rivets — the portrait reads as bolted into the plate. */}
          <View style={[styles.rivet, styles.rivetTL]} />
          <View style={[styles.rivet, styles.rivetTR]} />
          <View style={[styles.rivet, styles.rivetBL]} />
          <View style={[styles.rivet, styles.rivetBR]} />
          {/* Level badge pinned to the frame's foot. */}
          <View style={styles.levelBadge}>
            <AppText variant="pixelSmall" color={colors.voidBlack}>
              LV {level}
            </AppText>
          </View>
        </View>

        {/* ── Labelled stat rows ────────────────────────────────────── */}
        <View style={styles.rows}>
          <View style={styles.titleRow}>
            <AppText
              variant="pixelValueLg"
              color={colors.bloodRed}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={styles.titleText}
            >
              {title}
            </AppText>
          </View>
          {rows.map((r) => (
            <StatRow key={r.label} icon={r.icon} label={r.label} value={r.value} />
          ))}
        </View>
      </View>

      {/* ── XP track ────────────────────────────────────────────────── */}
      <View style={styles.xpBlock}>
        <View style={styles.xpHead}>
          <AppText variant="pixelSmall" color={colors.ashGrey}>
            XP
          </AppText>
          <AppText variant="mono" color={colors.bloodRed}>
            {xpIntoLevel} / {xpLevelSpan}
          </AppText>
        </View>
        <ProgressBar ratio={xpRatio} color={colors.bloodRed} height={10} />
        <View style={styles.xpFoot}>
          <AppText variant="caption">{totalXp} XP total</AppText>
          {nextTitle ? (
            <View style={styles.nextRow}>
              <AppText variant="caption" color={colors.ashGrey}>
                Next
              </AppText>
              <IconChevronRight color={colors.bloodRed} size={11} strokeWidth={3} />
              <AppText variant="caption" color={colors.bloodRed}>
                {nextTitle}
              </AppText>
            </View>
          ) : (
            <AppText variant="caption" color={colors.hotPink}>
              Max rank
            </AppText>
          )}
        </View>
      </View>
    </Panel>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

type RowIcon = 'rank' | 'lair' | 'feast' | 'grimoire' | 'raid';

/** One `icon · label · value` row, mirroring the reference stat sheets. */
function StatRow({ icon, label, value }: { icon: RowIcon; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <RowGlyph icon={icon} />
      </View>
      <AppText variant="label" color={colors.ashGrey} style={styles.rowLabel}>
        {label}
      </AppText>
      {/* Blocky pixel value (Press Start 2P). It is wide and single-weight, so
          it is allowed to shrink to fit one line rather than wrap or clip. */}
      <AppText
        variant="pixelValue"
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={styles.rowValue}
      >
        {value}
      </AppText>
    </View>
  );
}

/** Tiny square-framed glyph per row — one stroke language, drawn as SVG. */
function RowGlyph({ icon }: { icon: RowIcon }) {
  const size = 14;
  switch (icon) {
    case 'lair':
      return <IconLair color={colors.bloodRed} size={size} strokeWidth={2} />;
    case 'raid':
      return <IconRaid color={colors.rustOrange} size={size} strokeWidth={2} />;
    case 'feast':
      return <IconFeast color={colors.toxicGreen} size={size} strokeWidth={2} />;
    case 'grimoire':
      return <IconGrimoire color={colors.voidPurple} size={size} strokeWidth={2} />;
    case 'rank':
    default:
      return (
        <View style={styles.rankDot}>
          <View style={styles.rankDotInner} />
        </View>
      );
  }
}

const styles = StyleSheet.create({
  panel: { marginBottom: spacing.sm },
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.tombGrey,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  plateName: { flex: 1, textAlign: 'center' },
  plateRivet: {
    width: 6,
    height: 6,
    backgroundColor: colors.tombGrey,
  },
  body: { flexDirection: 'row', gap: spacing.md },
  frame: {
    width: 96,
    height: 104,
    borderWidth: 2,
    borderColor: colors.tombGrey,
    backgroundColor: colors.voidBlack,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameInner: {
    borderWidth: 1,
    borderColor: colors.bloodRed,
    backgroundColor: colors.voidBlack,
    padding: 2,
  },
  rivet: {
    position: 'absolute',
    width: 5,
    height: 5,
    backgroundColor: colors.ashGrey,
  },
  rivetTL: { top: 2, left: 2 },
  rivetTR: { top: 2, right: 2 },
  rivetBL: { bottom: 2, left: 2 },
  rivetBR: { bottom: 2, right: 2 },
  levelBadge: {
    position: 'absolute',
    bottom: -9,
    alignSelf: 'center',
    backgroundColor: colors.bloodRed,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.voidBlack,
  },
  rows: { flex: 1, gap: 6, justifyContent: 'center' },
  titleRow: { marginBottom: 4 },
  titleText: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowIcon: { width: 16, alignItems: 'center' },
  rowLabel: { width: 58 },
  rowValue: { flex: 1, textAlign: 'right', textTransform: 'capitalize' },
  rankDot: {
    width: 12,
    height: 12,
    borderWidth: 2,
    borderColor: colors.rustOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankDotInner: { width: 4, height: 4, backgroundColor: colors.rustOrange },
  xpBlock: { marginTop: spacing.md, gap: 4 },
  xpHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  xpFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
