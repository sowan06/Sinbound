/**
 * Pixel-art surfaces — now with grunge depth.
 *
 * Design rationale: the previous version drew a flat fill with one hairline
 * border, which read as "generic dark card". These panels instead build a
 * *plate* using three layers, matching the reference aesthetic:
 *
 *   ┌─────────────────────────────┐  ← bright inner stroke (top light)
 *   │ ░░ dark outer stroke ░░░░░░ │
 *   │                             │
 *   │  body: vertical ramp so the │
 *   │  surface catches light      │
 *   └─────────────────────────────┘
 *      ████ hard offset shadow ████     ← stamped ink, no blur
 *
 * All borders stay hard-edged with square corners — never rounded — so the
 * 8-bit pixel language is preserved. Nothing here reduces text contrast; the
 * fills only differ by a few percent of luminance.
 */

import React from 'react';
import { StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import {
  border,
  colors,
  hardShadow,
  inkShadow,
  plateBase,
  plateSunken,
  plateHighlight,
  radius,
  spacing,
  surfaceRamp,
} from '../theme/tokens';
import { AppText } from './AppText';

export interface PanelProps extends ViewProps {
  /** Accent colour for the border + title underline. */
  accent?: string;
  /** Optional uppercase pixel heading rendered in a header strip. */
  title?: string;
  /** Removes default inner padding — useful when the panel wraps a list. */
  flush?: boolean;
  padded?: boolean;
  /**
   * Visual weight.
   *  - `raised` (default): stamped shadow, light-from-above ramp
   *  - `sunken`: inset look for wells/tracks
   *  - `flat`: no shadow — use when nesting inside another plate
   */
  depth?: 'raised' | 'sunken' | 'flat';
  /** Content behind the panel, so the stamped shadow reads against it. */
  shadow?: boolean;
  /**
   * Bleeds a faint wash of the accent colour into the top of the plate. Use
   * sparingly — one per screen — to mark the hero element. Very low alpha so
   * it never reduces text contrast.
   */
  glow?: boolean;
  /**
   * "Alive" card treatment (refs ex.15–17): a thick accent SPINE down the left
   * edge bleeding to the panel edge, a pixel-notch CUT out of the top-right
   * corner, and a faint DIAGONAL HATCH wash. Turns a uniform rectangle into a
   * sheet with a front edge and a torn corner. Decorative only — never over
   * text, never affects layout.
   *
   * DEFAULTS ON for any panel with a `title` (i.e. anything that is a card),
   * so the whole app gets the treatment without touching every call site. Pass
   * `ornate={false}` to opt a specific panel back to a plain plate.
   */
  ornate?: boolean;
}

export function Panel({
  accent = colors.tombGrey,
  title,
  flush,
  padded = true,
  depth = 'raised',
  shadow = true,
  glow = false,
  ornate,
  style,
  children,
  ...rest
}: PanelProps) {
  // Titled panels are cards → they get the "alive" furniture by default.
  const showOrnate = ornate ?? Boolean(title);
  // A raised plate casts a hard shadow; a sunken well is drawn recessed.
  const shadowStyle =
    depth === 'raised' && shadow
      ? hardShadow(4, inkShadow)
      : depth === 'sunken'
        ? { borderTopColor: inkShadow, borderLeftColor: inkShadow }
        : null;

  return (
    <View {...rest} style={[styles.plateWrap, shadowStyle, style]}>
      {/* Outer dark stroke — the etched edge. */}
      <View style={[styles.plate, { borderColor: accent }]}>
        {/* Inner bright lip — catches the light, reads as 3D. */}
        <View style={styles.innerLip} pointerEvents="none" />

        {/* Base surface ramp — the opaque plate body, drawn FIRST so everything
            decorative below sits on top of it. */}
        {depth !== 'flat' ? (
          <LinearGradient
            pointerEvents="none"
            colors={
              depth === 'sunken'
                ? [surfaceRamp.sunken[0], surfaceRamp.sunken[1]]
                : [surfaceRamp.raised[0], surfaceRamp.raised[1]]
            }
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {/* Accent wash — a few percent of tint, only for hero panels. */}
        {glow ? (
          <LinearGradient
            pointerEvents="none"
            colors={[`${accent}22`, `${accent}00`, `${accent}00`]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}

        {/* ── "Alive" furniture ───────────────────────────────────────────────
            Turn a rectangle into a designed sheet: a diagonal hatch wash, a
            thick accent spine down the left edge, and a notched top-right
            corner. Drawn on top of the opaque base ramp, behind the content.
            All decorative and inset, so none of it ever sits over text. */}
        {showOrnate ? (
          <>
            {/* Faint diagonal hatch — a few hairlines as thin rotated bars.
                Too low-contrast to fight the content. */}
            <View pointerEvents="none" style={styles.hatch}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.hatchLine,
                    { top: i * 22 - 10, borderColor: `${accent}18` },
                  ]}
                />
              ))}
            </View>

            {/* Accent spine — a thick bar down the left edge that bleeds to the
                panel border, so the card has a clear "front edge". */}
            <View
              pointerEvents="none"
              style={[styles.spine, { backgroundColor: accent }]}
            >
              <View style={styles.spineNotch} />
              <View style={[styles.spineNotch, styles.spineNotch2]} />
            </View>

            {/* Notched top-right corner — the corner is filled with the plate
                colour to hide the frame's corner, and an accent diagonal is
                stroked across it, i.e. a cut corner (a torn index card). */}
            <View pointerEvents="none" style={styles.cutCorner}>
              <View style={styles.cutFill} />
              <View style={[styles.cutEdge, { borderColor: accent }]} />
            </View>
          </>
        ) : null}

        {/* Corner marks — four small L-brackets inset from the plate corner.
            This is what turns a plain rectangle into a "designed sheet"
            (refs ex.16/ex.17): the frame looks drawn, not just bordered.
            Purely decorative and inset, so they never approach the text. */}
        {depth !== 'flat' ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <View style={[styles.corner, styles.cornerTL, { borderColor: accent }]} />
            <View style={[styles.corner, styles.cornerTR, { borderColor: accent }]} />
            <View style={[styles.corner, styles.cornerBL, { borderColor: accent }]} />
            <View style={[styles.corner, styles.cornerBR, { borderColor: accent }]} />
          </View>
        ) : null}

        {title ? (
          <View
            style={[
              styles.header,
              showOrnate && styles.headerOrnate,
              { borderBottomColor: accent },
            ]}
          >
            {/* Small filled square — a terminal/print register mark. */}
            <View style={[styles.headerTick, { backgroundColor: accent }]} />
            <AppText variant="pixel" color={accent} caps style={styles.headerText}>
              {title}
            </AppText>
            {/* Decorative end-cap: a rule that runs to the edge and ends in a
                tick, so a titled plate reads as a *printed header* rather than
                a label floating in a box (refs ex.16/ex.17). */}
            <View style={styles.headerRule}>
              <View style={[styles.headerRuleLine, { backgroundColor: accent }]} />
              <View style={[styles.headerRuleTick, { borderColor: accent }]} />
            </View>
          </View>
        ) : null}

        <View
          style={
            padded && !flush
              ? [styles.padded, showOrnate && styles.paddedOrnate]
              : styles.flushContent
          }
        >
          {children}
        </View>
      </View>
    </View>
  );
}

/** Thin horizontal divider, themed. Doubled hairline reads as an etched rule. */
export function Divider({ color = colors.tombGrey }: { color?: string }) {
  return (
    <View style={styles.dividerWrap}>
      <View style={[styles.divider, { backgroundColor: color, opacity: 0.6 }]} />
      <View style={[styles.divider, { backgroundColor: inkShadow }]} />
    </View>
  );
}

/**
 * Pixel progress bar. Solid block fill — no gradient on the value itself — but
 * the *track* is recessed and the *fill* carries a bright top lip, so the bar
 * reads as a physical channel rather than a flat swatch.
 */
export function ProgressBar({
  ratio,
  color = colors.bloodRed,
  height = 12,
  track = plateSunken,
  style,
}: {
  ratio: number;
  color?: string;
  height?: number;
  track?: string;
  style?: ViewStyle;
}) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const pct = `${clamped * 100}%` as const;
  return (
    <View
      style={[
        styles.track,
        { height, backgroundColor: track, borderColor: inkShadow },
        style,
      ]}
    >
      {clamped > 0 ? (
        <View style={[styles.fill, { width: pct, backgroundColor: color }]}>
          {/* Bright lip along the top of the fill. */}
          <View style={[styles.fillLip, { backgroundColor: colors.boneWhite }]} />
        </View>
      ) : null}
    </View>
  );
}

/** Small coloured label chip used for muscle groups, macros and tags. */
export function Chip({
  label,
  color = colors.ashGrey,
  filled = false,
}: {
  label: string;
  color?: string;
  filled?: boolean;
}) {
  return (
    <View
      style={[
        styles.chip,
        { borderColor: color, backgroundColor: filled ? color : styles_chipBg },
      ]}
    >
      <AppText variant="caption" color={filled ? colors.voidBlack : color} caps>
        {label}
      </AppText>
    </View>
  );
}

/** Slightly lighter than the void so unfilled chips read as objects. */
const styles_chipBg = 'rgba(232,228,217,0.04)';

const styles = StyleSheet.create({
  // Outer wrapper exists so the hard shadow has room and never clips.
  plateWrap: {
    backgroundColor: 'transparent',
  },
  plate: {
    borderWidth: border.thin,
    borderRadius: 0,
    backgroundColor: plateBase,
    overflow: 'hidden',
  },
  innerLip: {
    position: 'absolute',
    top: border.thin,
    left: border.thin,
    right: border.thin,
    height: border.hair,
    backgroundColor: plateHighlight,
    opacity: 0.55,
  },
  // ── Ornate card furniture ────────────────────────────────────────────
  /** Overflow-hidden strip that carries the diagonal hatch hairlines. */
  hatch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  hatchLine: {
    position: 'absolute',
    left: -60,
    width: 600,
    height: 1,
    borderTopWidth: 1,
    transform: [{ rotate: '-24deg' }],
  },
  /** Thick accent bar down the left edge. */
  spine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 4,
  },
  /** Little notch cut out of the spine (register marks). */
  spineNotch: {
    position: 'absolute',
    left: 0,
    width: 4,
    height: 6,
    backgroundColor: plateBase,
  },
  spineNotch2: { top: 14 },
  /** Container for the top-right cut. */
  cutCorner: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 14,
    height: 14,
    overflow: 'hidden',
  },
  /** Opaque fill so the frame's corner is hidden inside the cut. */
  cutFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 14,
    height: 14,
    backgroundColor: plateBase,
  },
  /** Accent diagonal across the cut — its hypotenuse, from top-left to
      bottom-right. */
  cutEdge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 26,
    height: 26,
    borderBottomWidth: 2,
    transform: [{ rotate: '45deg' }],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: border.thin,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  /** Ornate cards carry a left spine — shift the header clear of it. */
  headerOrnate: { paddingLeft: spacing.md + 4 },
  headerText: { flexShrink: 1 },
  headerTick: {
    width: 4,
    height: 10,
  },
  /** Rule running to the header edge, ending in a hollow tick. */
  headerRule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  headerRuleLine: { flex: 1, height: 1, opacity: 0.5 },
  headerRuleTick: {
    width: 5,
    height: 5,
    borderWidth: 1,
    marginLeft: 3,
    transform: [{ rotate: '45deg' }],
  },
  /** Inset L-brackets at each corner of the plate. */
  corner: {
    position: 'absolute',
    width: 9,
    height: 9,
    opacity: 0.7,
  },
  cornerTL: { top: 3, left: 3, borderTopWidth: 2, borderLeftWidth: 2 },
  cornerTR: { top: 3, right: 3, borderTopWidth: 2, borderRightWidth: 2 },
  cornerBL: { bottom: 3, left: 3, borderBottomWidth: 2, borderLeftWidth: 2 },
  cornerBR: { bottom: 3, right: 3, borderBottomWidth: 2, borderRightWidth: 2 },
  padded: {
    padding: spacing.md,
  },
  /** Ornate cards carry a left spine — shift the body clear of it. */
  paddedOrnate: { paddingLeft: spacing.md + 4 },
  flushContent: { padding: 0 },
  dividerWrap: {
    width: '100%',
    marginVertical: spacing.sm,
  },
  divider: {
    height: 1,
    width: '100%',
  },
  track: {
    width: '100%',
    borderWidth: border.hair,
    borderRadius: 0,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  fill: {
    height: '100%',
    justifyContent: 'flex-start',
  },
  fillLip: {
    height: 1,
    width: '100%',
    opacity: 0.45,
  },
  chip: {
    borderWidth: border.hair,
    borderRadius: radius.none,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
});
