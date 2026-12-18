/**
 * Screen scaffold: safe-area aware, themed background, optional scroll body
 * and a consistently styled header. Every screen uses this so spacing and
 * insets stay uniform.
 */

import React from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { border, colors, spacing } from '../theme/tokens';
import { AppText } from './AppText';
import { Atmosphere } from './Atmosphere';
import { ChromeShell, type HudStats } from './ChromeShell';

export interface ScreenProps {
  children: React.ReactNode;
  /** Scrollable body (default true). Set false for full-bleed layouts. */
  scroll?: boolean;
  /** Screen title rendered in the New Rocker display face. */
  title?: string;
  /** Small pixel subtitle under the title. */
  subtitle?: string;
  /** Right-hand element in the header, e.g. an action button. */
  headerRight?: React.ReactNode;
  /** Adds top padding equal to the safe-area inset (use for non-header screens). */
  paddedTop?: boolean;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
  /** Renders the grunge/CRT atmosphere layer. Disable on dense input screens. */
  scanlines?: boolean;
  /** Texture strength multiplier. Pass 0 to disable grain/scanlines/vignette. */
  atmosphere?: number;
  /**
   * Run stats for the HUD strip in the device chrome. Screens that can supply
   * level/streak pass them; screens that can't simply omit it and get the
   * frame without the readout.
   */
  hud?: HudStats;
  /**
   * Number of decorative marks down each device rail. Shapes, not glyphs.
   */
  railCount?: number;
  /**
   * Stable id for the grunge decor seed. Two screens with different keys get
   * different wound/sigil layouts; the same key is always identical.
   */
  decorKey?: string;
  /** Disables the blood/grunge decor — for dense input screens. */
  plain?: boolean;
}

export function Screen({
  children,
  scroll = true,
  title,
  subtitle,
  headerRight,
  paddedTop,
  contentStyle,
  scanlines = true,
  atmosphere = 1,
  hud,
  railCount,
  decorKey,
  plain = false,
}: ScreenProps) {
  const insets = useSafeAreaInsets();

  const header =
    title || subtitle ? (
      <View style={styles.header}>
        <View style={styles.headerText}>
          {title ? <AppText variant="title">{title}</AppText> : null}
          {subtitle ? (
            <AppText variant="label" style={styles.subtitle}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {headerRight ? <View>{headerRight}</View> : null}
        {/* Etched rule under the header — a printed section break. */}
        <View style={styles.headerRule}>
          <View style={[styles.ruleSeg, { backgroundColor: colors.bloodRed }]} />
          <View style={[styles.ruleSeg, styles.ruleRest]} />
        </View>
      </View>
    ) : null;

  const body = (
    <>
      {header}
      {children}
    </>
  );

  return (
    <ChromeShell hud={hud} railCount={railCount} decorKey={decorKey} plain={plain}>
      {/* The base wash + dot field + grunge sheet all live inside ChromeShell's
          background layers, so nothing here can paint over them. */}
      <View style={{ height: paddedTop ? spacing.md : 0 }} />
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + spacing.xxl },
            contentStyle,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {body}
        </ScrollView>
      ) : (
        <View
          style={[
            styles.flex,
            styles.content,
            { paddingBottom: insets.bottom + spacing.md },
            contentStyle,
          ]}
        >
          {body}
        </View>
      )}

      {/* Texture sits on top of the background wash but is pointer-transparent
          and low-opacity so it never affects text contrast or taps. */}
      {scanlines ? <Atmosphere intensity={atmosphere} /> : null}
    </ChromeShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  headerText: { flex: 1, minWidth: 160 },
  subtitle: { marginTop: spacing.xs },
  headerRule: {
    width: '100%',
    flexDirection: 'row',
    height: border.hair,
    marginTop: spacing.sm,
  },
  ruleSeg: { height: border.hair },
  ruleRest: { flex: 1, backgroundColor: colors.stoneGrey },
});
