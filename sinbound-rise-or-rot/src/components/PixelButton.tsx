/**
 * Pixel button.
 *
 * Press feedback is delivered by offsetting the label + border (a 2px "stamp"),
 * never by changing layout bounds — this keeps surrounding content still and
 * avoids the jitter the skill's App-UI checklist warns about.
 *
 * Minimum target height is 48dp, per the platform touch-target guidance.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { border, colors, fontSize, spacing } from '../theme/tokens';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface PixelButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Full-width block button. */
  block?: boolean;
  /** Optional leading icon element. */
  icon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  haptic?: boolean;
}

const VARIANT_STYLES: Record<
  ButtonVariant,
  {
    border: string;
    text: string;
    bg: string;
    shadow: string;
    ramp: readonly [string, string];
    /** Stamped shadow offset. 0 = none (ghost), 4 = heavy (primary). */
    lift: number;
  }
> = {
  // Primary reads as a heavy, cast-metal plate: filled, warm, aggressive.
  primary: {
    border: colors.bloodRed,
    text: colors.boneWhite,
    bg: colors.stoneGrey,
    shadow: colors.bloodRed,
    ramp: ['#2A1A1A', '#140A0A'],
    lift: 4,
  },
  // Secondary is an etched outline — ink on the plate, no fill.
  secondary: {
    border: colors.cyanRune,
    text: colors.cyanRune,
    bg: 'transparent',
    shadow: colors.cyanRune,
    ramp: ['rgba(6,182,212,0.10)', 'rgba(6,182,212,0.02)'],
    lift: 3,
  },
  // Ghost is the quietest: a bare rule, for tertiary actions. No stamped
  // shadow — a loud offset block behind a "quiet" button reads as a filled
  // button and muddles the hierarchy.
  ghost: {
    border: colors.tombGrey,
    text: colors.ashGrey,
    bg: 'transparent',
    shadow: colors.tombGrey,
    ramp: ['rgba(232,228,217,0.05)', 'transparent'],
    lift: 0,
  },
  // Danger is rust-orange — decayed metal, used for destructive acts.
  danger: {
    border: colors.rustOrange,
    text: colors.rustOrange,
    bg: 'transparent',
    shadow: colors.rustOrange,
    ramp: ['rgba(234,88,12,0.14)', 'rgba(234,88,12,0.03)'],
    lift: 3,
  },
};

const SIZE_STYLES = {
  // Heights meet the 48dp Android / 44pt iOS touch-target minimum, with `sm`
  // at 48 too — a smaller visual button still needs a full tap area.
  sm: { height: 48, padH: spacing.md, font: fontSize.micro },
  md: { height: 50, padH: spacing.md, font: fontSize.micro },
  lg: { height: 60, padH: spacing.lg, font: fontSize.tiny },
} as const;

/**
 * Press Start 2P is extremely wide — a long label at full size wraps to two
 * lines and breaks the button's fixed height. Rather than clip or ellipsize
 * (which loses the instruction), step the size down until the label fits.
 */
const MAX_LABEL_CHARS = { sm: 14, md: 20, lg: 24 } as const;

function fitFontSize(base: number, size: keyof typeof SIZE_STYLES, label: string) {
  const room = MAX_LABEL_CHARS[size];
  const len = label.length;
  if (len <= room) return base;
  // Scale down proportionally, with a hard floor so labels stay legible.
  return Math.max(fontSize.micro - 2, Math.floor((base * room) / len));
}

export function PixelButton({
  label,
  onPress,
  variant = 'primary',
  disabled,
  block,
  icon,
  size = 'md',
  style,
  accessibilityHint,
  haptic = true,
}: PixelButtonProps) {
  // A single Animated.Value that lives for the component's lifetime. Held in
  // state (lazily initialised, never updated) rather than a ref so it can be
  // read during render without tripping the refs-during-render rule.
  const [offset] = useState(() => new Animated.Value(0));

  const v = VARIANT_STYLES[variant];
  const s = SIZE_STYLES[size];

  // Interpolation depends only on the stable Animated.Value, so it is created
  // once for the component's lifetime.
  const translate = useMemo(
    () =>
      offset.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 2],
      }),
    [offset]
  );

  const animateTo = useCallback(
    (to: number) => {
      Animated.timing(offset, {
        toValue: to,
        duration: 60,
        useNativeDriver: true,
      }).start();
    },
    [offset]
  );

  const handlePressIn = useCallback(() => animateTo(1), [animateTo]);

  const handlePressOut = useCallback(() => animateTo(0), [animateTo]);

  const handlePress = useCallback(() => {
    if (haptic) {
      // A single medium impact per intentional action — not on every touch.
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    onPress?.();
  }, [haptic, onPress]);

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={[block ? styles.block : styles.inline, style]}
    >
      <Animated.View
        style={[
          styles.button,
          {
            height: s.height,
            paddingHorizontal: s.padH,
            borderColor: disabled ? colors.tombGrey : v.border,
            backgroundColor: disabled ? colors.dungeonGrey : v.bg,
            transform: [{ translateY: translate }],
            shadowColor: disabled ? colors.voidBlack : v.shadow,
            // Lift is per-variant: ghost buttons carry no stamped shadow.
            shadowOffset: { width: 0, height: disabled ? 0 : v.lift },
            shadowOpacity: v.lift > 0 ? 1 : 0,
            shadowRadius: 0,
            elevation: disabled ? 0 : v.lift,
          },
        ]}
      >
        {/* Surface ramp + bright top lip: makes the button a physical plate. */}
        {!disabled ? (
          <LinearGradient
            pointerEvents="none"
            colors={[v.ramp[0], v.ramp[1]]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={[styles.innerLip, { backgroundColor: v.ramp[0] }]} pointerEvents="none" />

        {icon ? <View style={styles.icon}>{icon}</View> : null}
        <AppText
          variant="pixel"
          caps
          numberOfLines={1}
          color={disabled ? colors.ashGrey : v.text}
          style={{ fontSize: fitFontSize(s.font, size, label) }}
        >
          {label}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The hard shadow can extend past the button, so the wrapper reserves the
  // space — otherwise a stamped shadow lands on whatever sits below it.
  block: { width: '100%', paddingBottom: 4 },
  inline: { alignSelf: 'flex-start', paddingBottom: 4 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.thin,
    borderRadius: 0,
    overflow: 'hidden',
    gap: spacing.sm,
    // Shadow is set per-variant in the render (see `lift`), so it can be
    // turned off entirely for ghost buttons.
  },
  innerLip: {
    position: 'absolute',
    top: 1,
    left: 1,
    right: 1,
    height: 1,
    opacity: 0.7,
  },
  icon: { justifyContent: 'center', alignItems: 'center' },
});

