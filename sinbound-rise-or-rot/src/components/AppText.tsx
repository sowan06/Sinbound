/**
 * Typography primitives.
 *
 * `<Text>` variants map to the three fonts from spec §3:
 * display (New Rocker), pixel (Press Start 2P), body (Inter).
 */

import React from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { colors, fonts, fontSize } from '../theme/tokens';

type Variant =
  | 'display'
  | 'title'
  | 'heading'
  | 'pixelValue'
  | 'pixelValueLg'
  | 'pixel'
  | 'pixelSmall'
  | 'body'
  | 'bodyMuted'
  | 'label'
  | 'mono'
  | 'caption';

export interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  center?: boolean;
  /** Uppercase transform, common for pixel labels. */
  caps?: boolean;
}

const VARIANTS: Record<Variant, TextStyle> = {
  display: {
    fontFamily: fonts.display,
    fontSize: fontSize.display,
    color: colors.boneWhite,
    letterSpacing: 0.5,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: fontSize.xxl,
    color: colors.boneWhite,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: fontSize.lg,
    color: colors.boneWhite,
  },
  /**
   * Pixel value: the blocky Press Start 2P face used for short, high-flavor
   * values on the character sheet ("Damned", "0 Days", "63.0 Kg"). It is a
   * single-weight, wide face, so the host must give it room and let it shrink
   * (`adjustsFontSizeToFit`) — never use it for long strings or body copy.
   */
  pixelValue: {
    fontFamily: fonts.pixel,
    fontSize: fontSize.sm,
    color: colors.boneWhite,
    letterSpacing: 1,
  },
  /** One step up — for the class title / hero word on the character sheet. */
  pixelValueLg: {
    fontFamily: fonts.pixel,
    fontSize: fontSize.md,
    color: colors.boneWhite,
    letterSpacing: 1,
  },
  pixel: {
    fontFamily: fonts.pixel,
    fontSize: fontSize.tiny,
    color: colors.boneWhite,
    letterSpacing: 0.5,
  },
  pixelSmall: {
    fontFamily: fonts.pixel,
    fontSize: fontSize.micro,
    color: colors.ashGrey,
    letterSpacing: 0.5,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.boneWhite,
  },
  bodyMuted: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.ashGrey,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: fontSize.sm,
    color: colors.ashGrey,
  },
  mono: {
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: colors.boneWhite,
    fontVariant: ['tabular-nums'],
  },
  caption: {
    fontFamily: fonts.body,
    fontSize: fontSize.xs,
    color: colors.ashGrey,
  },
};

export function AppText({
  variant = 'body',
  color,
  center,
  caps,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[
        VARIANTS[variant],
        color ? { color } : null,
        center ? styles.center : null,
        caps ? styles.caps : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  caps: { textTransform: 'uppercase' },
});
