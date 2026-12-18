/**
 * GrungeDecor — the atmosphere layer that makes SINBOUND read as a haunted
 * object rather than an app.
 *
 * Research summary (horror / dark-fantasy UI kits, verified references):
 * every kit in the genre leans on the *same* four devices —
 *   1. BLOOD      — drips, splatter, a wound with runoff. The single most
 *                   recognisable horror motif.
 *   2. IRON       — rivets, rusted plate, bolted seams.
 *   3. SIGILS     — runes, inverted crosses, pentagram scratchings, drawn thin.
 *   4. TOOLMARKS  — scratches, hatched wear, ink overprint, dust.
 *
 * This component supplies (1) and (3) as SVG, drawn UNDER the content and
 * `pointerEvents="none"`, so they can never intercept a tap or reduce text
 * contrast. Everything is a vector path: it scales to any screen, costs a
 * constant amount, and ships no raster assets.
 *
 * Geometry is seeded per-instance, so a given screen always renders the exact
 * same wound and drips (stable across re-renders) while different screens look
 * different.
 */

import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { colors } from '../theme/tokens';

/** Deterministic 0..1 from a string seed, so decor never shimmers. */
function seedUnit(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * A stab wound with blood running down.
 *
 * `x` is the impact point across the top edge; the blade enters downward, a
 * jagged tear sits at the entry, and two or three uneven runs pour down the
 * screen with rounded heads. The runs stop short of the bottom so the content
 * area stays legible.
 */
function StabWound({
  x,
  length,
  seed,
  dropWidth = 3,
}: {
  /** 0..1 position across the width. */
  x: number;
  /** How far down the blood pours, in px. */
  length: number;
  seed: string;
  dropWidth?: number;
}) {
  const { width } = useWindowDimensions();
  const cx = x * width;

  // Two runs, each with its own wobble and a slight horizontal drift.
  const runs = useMemo(() => {
    const out: { d: string; headY: number; headR: number; headX: number }[] = [];
    for (let r = 0; r < 2; r += 1) {
      const phase = seedUnit(`${seed}:${r}:phase`);
      const drift = (seedUnit(`${seed}:${r}:drift`) - 0.5) * 10;
      const scale = 0.55 + seedUnit(`${seed}:${r}:scale`) * 0.45;
      const len = length * scale;
      const startX = cx + (r === 0 ? 0 : dropWidth * 1.1);
      // A 4-segment polyline gives the run a wavering, viscous edge.
      const seg = len / 4;
      let d = `M ${startX} 0`;
      let lastX = startX;
      for (let i = 1; i <= 4; i += 1) {
        const wob = (seedUnit(`${seed}:${r}:${i}`) - 0.5) * (4 + phase * 3);
        const nx = startX + drift * (i / 4) + wob;
        d += ` L ${nx.toFixed(1)} ${(seg * i).toFixed(1)}`;
        lastX = nx;
      }
      out.push({
        d,
        headX: lastX,
        headY: len,
        headR: dropWidth * (0.55 + seedUnit(`${seed}:${r}:head`) * 0.35),
      });
    }
    return out;
  }, [seed, cx, length, dropWidth]);

  return (
    <G>
      {/* Entry tear — a jagged slit notched into the top edge. */}
      <Path
        d={`M ${cx - 13} 0 L ${cx - 4} 6 L ${cx - 6} 1 L ${cx + 2} 9
            L ${cx + 6} 2 L ${cx + 10} 5 L ${cx + 13} 0 Z`}
        fill={colors.bloodRed}
        opacity={0.5}
      />
      {/* The wound itself — a dark puncture with a red interior. */}
      <Circle cx={cx} cy={-2} r={9} fill="#000000" opacity={0.85} />
      <Circle cx={cx} cy={0} r={5.5} fill={colors.bloodRed} opacity={0.75} />
      <Circle cx={cx - 1.4} cy={-0.6} r={2} fill="#1a0303" opacity={0.9} />

      {/* Runs. */}
      {runs.map((run, i) => (
        <G key={i}>
          <Path
            d={run.d}
            stroke={colors.bloodRed}
            strokeWidth={dropWidth}
            strokeLinecap="round"
            fill="none"
            opacity={0.62 - i * 0.12}
          />
          {/* Rounded bead at the head of the run — gravity's signature. */}
          <Circle
            cx={run.headX}
            cy={run.headY}
            r={run.headR}
            fill={colors.bloodRed}
            opacity={0.6 - i * 0.12}
          />
        </G>
      ))}
    </G>
  );
}

/** A scratched occult sigil: a circle with an inscribed star + rune ticks. */
function Sigil({ cx, cy, r, opacity }: { cx: number; cy: number; r: number; opacity: number }) {
  // Five points of a pentagram inscribed in the circle.
  const pts = Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI * 2) / 5;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
  return (
    <G opacity={opacity}>
      <Circle cx={cx} cy={cy} r={r} stroke={colors.tombGrey} strokeWidth={1.5} fill="none" />
      <Circle cx={cx} cy={cy} r={r * 0.82} stroke={colors.bloodRed} strokeWidth={1} fill="none" />
      <Path d={d} stroke={colors.bloodRed} strokeWidth={1.2} fill="none" />
    </G>
  );
}

/** A short scratch cluster — three parallel gashes of varying length. */
function Scratches({ cx, cy, angle, length, opacity }: { cx: number; cy: number; angle: number; length: number; opacity: number }) {
  const rad = (angle * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  return (
    <G opacity={opacity}>
      {[0, 1, 2].map((i) => {
        const off = (i - 1) * 5;
        const len = length * (1 - Math.abs(i - 1) * 0.22);
        // Offset perpendicular to the scratch direction.
        const ox = -dy * off;
        const oy = dx * off;
        return (
          <Line
            key={i}
            x1={cx + ox}
            y1={cy + oy}
            x2={cx + ox + dx * len}
            y2={cy + oy + dy * len}
            stroke={colors.tombGrey}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        );
      })}
    </G>
  );
}

export interface GrungeDecorProps {
  /**
   * A stable key for this screen (e.g. 'lair'). Different keys place the wound,
   * sigils and scratches differently so screens do not look cloned.
   */
  screenKey: string;
  /** Turn the blood off on dense input screens where it would distract. */
  blood?: boolean;
  /** Overall strength multiplier. */
  intensity?: number;
}

/**
 * The full decorative sheet. Rendered once per screen, behind everything.
 */
export function GrungeDecor({ screenKey, blood = true, intensity = 1 }: GrungeDecorProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Place the wound in a lane near one edge — never the centre. Screen titles
  // are left-aligned, so a centre lane would put a red run straight through the
  // title text and break the ≥4.5:1 requirement. Edge lanes sit over empty
  // chrome instead. Seeded by screen, so it is stable but not identical.
  const woundLane = useMemo(() => {
    const lanes = [0.14, 0.86];
    return lanes[Math.floor(seedUnit(`${screenKey}:lane`) * lanes.length) % lanes.length];
  }, [screenKey]);

  // The wound hangs from the app's visible top edge (below the OS status bar),
  // and the runs pour over the HUD strip into the empty upper chrome — long
  // enough to read as "pouring", short enough not to wash over the first card.
  const dripLength = Math.min(height * 0.34, 360) * (0.7 + intensity * 0.3);

  return (
    <View
      pointerEvents="none"
      style={[styles.sheet, { top: insets.top }]}
    >
      <Svg width={width} height={height - insets.top}>
        <Defs>
          {/* A soft dark bleed under the wound, so the blood reads as soaked
              into the surface rather than pasted on. */}
          <RadialGradient id="grunge-wound-halo" cx="50%" cy="0%" r="60%">
            <Stop offset="0%" stopColor={colors.bloodRed} stopOpacity={0.16} />
            <Stop offset="100%" stopColor={colors.bloodRed} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Soak halo behind the wound. */}
        {blood ? (
          <Rect x={0} y={0} width={width} height={230} fill="url(#grunge-wound-halo)" />
        ) : null}

        {/* The wound + runoff. */}
        {blood ? (
          <StabWound
            x={woundLane}
            length={dripLength}
            seed={`${screenKey}:wound`}
            dropWidth={3}
          />
        ) : null}

        {/* Sigils — a large faint one low-left, a small sharp one upper-right. */}
        <Sigil
          cx={width * 0.16}
          cy={(height - insets.top) * 0.62}
          r={Math.min(width * 0.28, 96)}
          opacity={0.1 * intensity}
        />
        <Sigil
          cx={width * 0.86}
          cy={(height - insets.top) * 0.3}
          r={Math.min(width * 0.13, 44)}
          opacity={0.14 * intensity}
        />

        {/* Scratches — tool marks that sell the surface as worn. */}
        <Scratches
          cx={width * 0.08}
          cy={(height - insets.top) * 0.4}
          angle={72}
          length={70}
          opacity={0.16 * intensity}
        />
        <Scratches
          cx={width * 0.72}
          cy={(height - insets.top) * 0.78}
          angle={-38}
          length={54}
          opacity={0.14 * intensity}
        />
        <Scratches
          cx={width * 0.9}
          cy={(height - insets.top) * 0.52}
          angle={104}
          length={44}
          opacity={0.12 * intensity}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
});
