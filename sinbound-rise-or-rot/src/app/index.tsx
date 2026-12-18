/**
 * Entry route. Decides between onboarding and the main tabs based on whether
 * a profile row exists, and renders the SINBOUND splash while deciding.
 *
 * The splash is a cozy-horror scene, not a metal album cover: the HellSigil
 * imp nestled in its plush ring, a soft candy-plum glow that pulses behind it,
 * pastel sparkles drifting up the void, and the wordmark. Everything is vector
 * (react-native-svg) + Animated opacity, so it costs a fixed amount regardless
 * of screen size and never shifts layout.
 */

import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Redirect } from 'expo-router';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppText } from '../components/AppText';
import { HellSigil } from '../components/HellSigil';
import { Scanlines } from '../components/Scanlines';
import { useQuery } from '../hooks/useQuery';
import { hasProfile } from '../db/queries';
import { colors, spacing } from '../theme/tokens';

/** The soft-satanic brand tone, borrowed from the sigil + icon assets. */
const SIGIL = {
  rose: '#E8175D',
  pink: '#FF7A8A',
  blush: '#FFB8C6',
  plum: '#4A1838',
} as const;

/** Deterministic sparkle field — same on every launch, so it never shimmers. */
function useSparkles(key: string, width: number, height: number, count = 70) {
  return React.useMemo(() => {
    // A tiny self-contained xorshift, seeded from the key. State lives inside
    // the generator closure so nothing is reassigned across renders.
    const makeRnd = () => {
      let h = 2166136261;
      for (let i = 0; i < key.length; i += 1) {
        h ^= key.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return () => {
        h ^= h >>> 15;
        h = Math.imul(h, 0x2c1b3c6d);
        h ^= h >>> 12;
        return ((h >>> 0) % 100000) / 100000;
      };
    };
    const rnd = makeRnd();
    // Candy pastels: rose, blush, warm cream, and a little toxic-green pop.
    const hues = [SIGIL.rose, SIGIL.pink, SIGIL.blush, '#FFE3A3', colors.toxicGreen];
    return Array.from({ length: count }, () => ({
      x: rnd() * width,
      y: rnd() * height,
      r: 0.7 + rnd() * 2.2,
      o: 0.14 + rnd() * 0.5,
      c: hues[Math.floor(rnd() * hues.length) % hues.length],
    }));
  }, [key, width, height, count]);
}

export default function Index() {
  const { data: profileExists, loading } = useQuery((d) => hasProfile(d), false, []);
  const { width, height } = useWindowDimensions();

  // A slow, breathing glow so the pit feels alive rather than printed.
  const [glow] = useState(() => new Animated.Value(0));
  // Ember drift, a touch out of phase so the void is not static.
  const [drift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(glow, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    const sparkleDrift = Animated.loop(
      Animated.timing(drift, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    pulse.start();
    sparkleDrift.start();
    return () => {
      pulse.stop();
      sparkleDrift.stop();
    };
  }, [glow, drift]);

  const glowOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] });
  const glowScale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.04] });
  const sparkleY = drift.interpolate({ inputRange: [0, 1], outputRange: [0, -46] });
  const sparkleOpacity = drift.interpolate({
    inputRange: [0, 0.15, 0.8, 1],
    outputRange: [0.15, 0.7, 0.5, 0],
  });

  const sparkles = useSparkles('sinbound-splash', width, height, 70);
  const sigilSize = Math.min(width * 0.66, 340);

  if (loading) {
    return (
      <View style={styles.root}>
        {/* ── Candy-plum glow behind the mark ───────────────────── */}
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height}>
          <Defs>
            <RadialGradient id="splash-glow" cx="50%" cy="40%" r="62%">
              <Stop offset="0%" stopColor={SIGIL.plum} stopOpacity={0.95} />
              <Stop offset="45%" stopColor="#2A1020" stopOpacity={0.6} />
              <Stop offset="100%" stopColor={colors.voidBlack} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill={colors.voidBlack} />
          <Rect x={0} y={0} width={width} height={height} fill="url(#splash-glow)" />
        </Svg>

        {/* ── Drifting candy sparkles ───────────────────────────── */}
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { opacity: sparkleOpacity, transform: [{ translateY: sparkleY }] },
          ]}
        >
          <Svg width={width} height={height}>
            {sparkles.map((s, i) => (
              <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.c} opacity={s.o} />
            ))}
          </Svg>
        </Animated.View>

        {/* ── Pulsing sigil ─────────────────────────────────────── */}
        <Animated.View
          style={{ opacity: glowOpacity, transform: [{ scale: glowScale }] }}
          accessibilityRole="image"
          accessibilityLabel="SINBOUND"
        >
          <HellSigil size={sigilSize} />
        </Animated.View>

        {/* ── Wordmark ──────────────────────────────────────────── */}
        <AppText variant="display" center color={SIGIL.rose} style={styles.wordmark}>
          SINBOUND
        </AppText>
        <AppText variant="pixel" center caps style={[styles.tag, { color: SIGIL.blush }]}>
          Rise or Rot
        </AppText>

        <Scanlines />

        <View style={styles.spacer} />
        <AppText variant="caption" center color={colors.ashGrey}>
          Summoning your little demon…
        </AppText>
      </View>
    );
  }

  return <Redirect href={profileExists ? '/lair' : '/onboarding'} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.voidBlack,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  wordmark: { marginTop: spacing.md, letterSpacing: 4 },
  tag: { letterSpacing: 2, color: colors.boneWhite },
  spacer: { height: spacing.xxl },
});
