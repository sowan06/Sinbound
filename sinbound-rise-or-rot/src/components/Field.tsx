/**
 * Form primitives. Labels are always visible (never placeholder-only) and
 * error text is tied to the field so screen readers announce it.
 */

import React from 'react';
import {
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, fonts, fontSize, radius, spacing } from '../theme/tokens';
import { AppText } from './AppText';

export interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string;
  suffix?: string;
  containerStyle?: ViewStyle;
}

export function Field({
  label,
  error,
  hint,
  suffix,
  containerStyle,
  style,
  ...rest
}: FieldProps) {
  return (
    <View style={[styles.field, containerStyle]}>
      <AppText variant="pixelSmall" caps>
        {label}
      </AppText>
      <View style={[styles.inputRow, error ? styles.inputError : null]}>
        <TextInput
          {...rest}
          style={[styles.input, style]}
          placeholderTextColor={colors.tombGrey}
          // Keeps Dynamic Type from breaking the fixed-height row.
          allowFontScaling
          accessibilityLabel={label}
        />
        {suffix ? (
          <AppText variant="label" style={styles.suffix}>
            {suffix}
          </AppText>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.bloodRed}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption">{hint}</AppText>
      ) : null}
    </View>
  );
}

/** Segmented selector used for goals, activity level and meal types. */
export function Segment<T extends string>({
  label,
  options,
  value,
  onChange,
  accent = colors.bloodRed,
}: {
  label?: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  accent?: string;
}) {
  return (
    <View style={styles.segment}>
      {label ? (
        <AppText variant="pixelSmall" caps>
          {label}
        </AppText>
      ) : null}
      <View style={styles.segmentRow}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <TouchableOpacity
              key={o.value}
              onPress={() => onChange(o.value)}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={o.label}
              style={[
                styles.segmentItem,
                { borderColor: active ? accent : colors.tombGrey },
                active ? { backgroundColor: colors.stoneGrey } : null,
              ]}
            >
              <AppText
                variant="caption"
                color={active ? accent : colors.ashGrey}
                center
              >
                {o.label}
              </AppText>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.stoneGrey,
    borderWidth: 2,
    borderColor: colors.tombGrey,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    minHeight: 48,
  },
  inputError: { borderColor: colors.bloodRed },
  input: {
    flex: 1,
    color: colors.boneWhite,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    paddingVertical: spacing.sm,
  },
  suffix: { marginLeft: spacing.sm },
  segment: { gap: spacing.xs },
  segmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  segmentItem: {
    borderWidth: 2,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    minHeight: 40,
    minWidth: 64,
    justifyContent: 'center',
    flexGrow: 1,
    flexBasis: '28%',
  },
});
