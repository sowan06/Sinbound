/**
 * ChromeShell — the "device" the whole app lives inside.
 *
 * The brief (refs example4–8) is that the UI should not read like a normal app
 * stacked out of cards. Retro game/terminal interfaces get that feel from a few
 * consistent devices, all of which are reproduced here:
 *
 *   1. A HARDWARE FRAME   — corner brackets + rivets, so the screen is clearly
 *                           a panel bolted into a machine, not a page.
 *   2. A HUD STATUS STRIP — a thin readout bar across the top carrying run
 *                           stats (level, xp, streak, a blinking live dot).
 *   3. SIDE RAILS         — sparse icon columns pinned to the edges, which is
 *                           what makes the centre read as a "screen".
 *   4. SCATTERED DECOR    — halftone dot fields, accent bars and small
 *                           geometric shapes sprinkled behind the content so
 *                           the background is composed rather than empty.
 *
 * Everything decorative is `pointerEvents="none"` and sits behind the content,
 * so it can never intercept a tap or reduce text contrast. The frame strokes
 * are drawn in the app's own iron/blood palette — the structure is borrowed
 * from the references, the identity stays SINBOUND.
 */

import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';

import { AppText } from './AppText';
import { GrungeDecor } from './GrungeDecor';
import { colors, spacing } from '../theme/tokens';

/** Run stats shown in the HUD strip. Any missing value is simply omitted. */
export interface HudStats {
  level?: number;
  xpInto?: number;
  xpSpan?: number;
  streak?: number;
  /** Right-hand slot — usually the active section name. */
  tag?: string;
}

export interface ChromeShellProps {
  children: React.ReactNode;
  hud?: HudStats;
  /**
   * Number of rail marks down each edge. Rails are drawn as small solid
   * shapes (never font glyphs), so they render identically on every device.
   */
  railCount?: number;
  /**
   * Stable id for this screen, used to seed the grunge decor so different
   * screens get a different wound/sigil layout (and the same screen always
   * renders the same one).
   */
  decorKey?: string;
  /** Disables the blood/decor layer — for dense input screens. */
  plain?: boolean;
}

/** A single rivet — a lit dot inside a dark seat. */
function Rivet({ size = 6 }: { size?: number }) {
  return (
    <View
      style={[
        styles.rivet,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    />
  );
}

/** One rail mark: a solid block, a hollow square, alternating. */
function RailMark({ solid }: { solid: boolean }) {
  return solid ? (
    <View style={styles.railSolid} />
  ) : (
    <View style={styles.railHollow} />
  );
}

/**
 * Halftone dot field. One tiled pattern, so the cost is constant no matter how
 * tall the screen is — no per-dot Views.
 */
function DotField() {
  return (
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern
          id="chrome-dots"
          x="0"
          y="0"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <Circle cx="1.5" cy="1.5" r="1" fill={colors.tombGrey} opacity={0.35} />
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#chrome-dots)" />
    </Svg>
  );
}

export function ChromeShell({
  children,
  hud,
  railCount = 3,
  decorKey = 'default',
  plain = false,
}: ChromeShellProps) {
  const insets = useSafeAreaInsets();

  const marks = Array.from({ length: railCount }, (_, i) => i % 2 === 0);

  return (
    <View style={styles.root}>
      {/* ── Layer 1: composed background ──────────────────────────────
          Base wash + dot field + a couple of solid accent bars, so the void
          behind the content has structure instead of being empty black.

          The base wash lives HERE rather than in Screen because anything a
          Screen renders lands inside layer 3 (the body), which would put an
          opaque full-screen gradient on top of the grunge sheet and hide it. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={['#101014', colors.voidBlack, '#050506']}
          locations={[0, 0.42, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <DotField />
        <View style={[styles.decorBar, styles.decorBarTop]} />
        <View style={[styles.decorBar, styles.decorBarMid]} />
        <View style={[styles.decorBlock, styles.decorBlockLow]} />
      </View>

      {/* ── Layer 1b: the grunge sheet — wound, blood, sigils, scratches.
          Sits above the dot field and below the frame, entirely pointer-
          transparent, so it can never intercept a tap or dim the text. */}
      {!plain ? <GrungeDecor screenKey={decorKey} /> : null}

      {/* ── Layer 2: hardware frame ───────────────────────────────────
          Corner brackets pinned to the safe area, so the content reads as
          bolted inside a bezel. */}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { top: insets.top, bottom: insets.bottom },
        ]}
      >
        <View style={[styles.bracket, styles.bracketTL]} />
        <View style={[styles.bracket, styles.bracketTR]} />
        <View style={[styles.bracket, styles.bracketBL]} />
        <View style={[styles.bracket, styles.bracketBR]} />

        {/* Rivets: two per side, near the corners. */}
        <View style={[styles.rivetRow, { top: 10 }, styles.rivetRowLeft]}>
          <Rivet />
        </View>
        <View style={[styles.rivetRow, { top: 10 }, styles.rivetRowRight]}>
          <Rivet />
        </View>

        {/* Side rails: sparse marks down each edge. */}
        {railCount > 0 ? (
          <>
            <View style={[styles.rail, styles.railLeft]}>
              {marks.map((solid, i) => (
                <RailMark key={`l${i}`} solid={solid} />
              ))}
            </View>
            <View style={[styles.rail, styles.railRight]}>
              {marks.map((solid, i) => (
                <RailMark key={`r${i}`} solid={solid} />
              ))}
            </View>
          </>
        ) : null}
      </View>

      {/* ── Layer 3: HUD status strip + content ─────────────────────── */}
      <View style={{ height: insets.top }} />
      {hud ? <HudBar hud={hud} /> : null}
      <View style={styles.body}>{children}</View>
    </View>
  );
}

/**
 * The HUD readout. Fixed-height so it never reflows with its numbers, and the
 * live dot pulses via opacity on a static view (no layout shift).
 */
function HudBar({ hud }: { hud: HudStats }) {
  const cells: { k: string; v: string; color: string }[] = [];

  if (hud.level !== undefined) {
    cells.push({ k: 'LV', v: String(hud.level), color: colors.bloodRed });
  }
  if (hud.xpInto !== undefined && hud.xpSpan !== undefined) {
    cells.push({ k: 'XP', v: `${hud.xpInto}/${hud.xpSpan}`, color: colors.rustOrange });
  }
  if (hud.streak !== undefined) {
    cells.push({ k: 'STK', v: String(hud.streak), color: colors.toxicGreen });
  }

  return (
    <View style={styles.hud}>
      {/* Live indicator — a small blinking lamp, as on real equipment. */}
      <View style={styles.hudLamp}>
        <View style={styles.lampDot} />
      </View>

      {cells.map((c) => (
        <View key={c.k} style={styles.hudCell}>
          <AppText variant="pixelSmall" color={colors.ashGrey}>
            {c.k}
          </AppText>
          <AppText variant="pixelSmall" color={c.color}>
            {c.v}
          </AppText>
        </View>
      ))}

      <View style={styles.hudSpacer} />

      {hud.tag ? (
        <AppText variant="pixelSmall" color={colors.ashGrey} caps>
          {hud.tag}
        </AppText>
      ) : null}

      {/* Sensor notch on the right, mirroring the lamp on the left. */}
      <View style={styles.hudNotch} />
    </View>
  );
}

const RAIL_INSET = 2;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.voidBlack },
  body: { flex: 1 },

  // ── Background decor ──
  decorBar: {
    position: 'absolute',
    width: 3,
    backgroundColor: colors.bloodRed,
    opacity: 0.25,
  },
  decorBarTop: { top: 140, left: 6, height: 64 },
  decorBarMid: { top: 420, right: 6, height: 96, opacity: 0.18 },
  decorBlock: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderWidth: 2,
    borderColor: colors.tombGrey,
    opacity: 0.22,
  },
  decorBlockLow: { bottom: 160, left: 10, transform: [{ rotate: '12deg' }] },

  // ── Corner brackets ──
  bracket: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderColor: colors.tombGrey,
  },
  bracketTL: {
    top: 0,
    left: 0,
    borderTopWidth: 2,
    borderLeftWidth: 2,
  },
  bracketTR: {
    top: 0,
    right: 0,
    borderTopWidth: 2,
    borderRightWidth: 2,
  },
  bracketBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 2,
    borderLeftWidth: 2,
  },
  bracketBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 2,
    borderRightWidth: 2,
  },

  // ── Rivets ──
  rivetRow: { position: 'absolute' },
  rivetRowLeft: { left: 6 },
  rivetRowRight: { right: 6 },
  rivet: {
    backgroundColor: colors.stoneGrey,
    borderWidth: 1,
    borderColor: colors.tombGrey,
  },

  // ── Rails ──
  rail: {
    position: 'absolute',
    top: '30%',
    gap: spacing.lg,
    alignItems: 'center',
  },
  railLeft: { left: RAIL_INSET },
  railRight: { right: RAIL_INSET },
  railSolid: {
    width: 7,
    height: 7,
    backgroundColor: colors.tombGrey,
    opacity: 0.5,
  },
  railHollow: {
    width: 7,
    height: 7,
    borderWidth: 1,
    borderColor: colors.tombGrey,
    opacity: 0.5,
  },

  // ── HUD ──
  hud: {
    height: 26,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.dungeonGrey,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.tombGrey,
  },
  hudLamp: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.tombGrey,
  },
  lampDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.toxicGreen,
    // A quiet phosphor glow — done with shadow, not opacity animation, so it
    // never re-renders the tree.
    shadowColor: colors.toxicGreen,
    shadowOpacity: 0.9,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    ...Platform.select({ android: { elevation: 0 } }),
  },
  hudCell: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  hudSpacer: { flex: 1 },
  hudNotch: {
    width: 18,
    height: 3,
    backgroundColor: colors.tombGrey,
  },
});
