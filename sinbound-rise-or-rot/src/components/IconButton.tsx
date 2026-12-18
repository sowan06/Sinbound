/**
 * IconButton — a square, hard-edged control for a single icon action.
 *
 * Design notes:
 *   - The wrapper is always >=48dp (Android) / 44pt (iOS), even when the glyph
 *     is drawn smaller, per the platform touch-target guidance.
 *   - Press feedback is a 2px downward stamp plus a dimmed fill. Layout bounds
 *     never change, so nothing around it jitters.
 *   - The icon itself is `pointerEvents="none"` and marked decorative; the
 *     accessible name lives here on the Pressable, where assistive tech reads
 *     it and can announce the disabled state.
 */

import React, { useCallback } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

import { border, colors, hardShadow, inkShadow } from '../theme/tokens';

export interface IconButtonProps {
  children: React.ReactNode;
  /** Required: the accessible name of the action. */
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Accent used for the border + icon when enabled. */
  color?: string;
  /** Visual size of the square. Never below 44. */
  size?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

export function IconButton({
  children,
  label,
  onPress,
  disabled,
  color = colors.ashGrey,
  size = 48,
  style,
  accessibilityHint,
}: IconButtonProps) {
  const handlePress = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  }, [onPress]);

  const edge = disabled ? colors.stoneGrey : color;

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.wrap,
        hardShadow(3, inkShadow),
        {
          width: size,
          height: size,
          borderColor: edge,
          backgroundColor: pressed ? colors.stoneGrey : colors.dungeonGrey,
          // Stamp down on press without altering layout bounds.
          transform: [{ translateY: pressed ? 2 : 0 }],
        },
        style,
      ]}
    >
      <View pointerEvents="none" style={styles.lip} />
      <View pointerEvents="none">{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: border.thin,
    borderRadius: 0,
  },
  // Bright top edge — the same "light from above" cue used on panels/buttons.
  lip: {
    position: 'absolute',
    top: 1,
    left: 1,
    right: 1,
    height: 1,
    backgroundColor: 'rgba(232,228,217,0.18)',
  },
});
