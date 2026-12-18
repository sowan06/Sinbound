/**
 * NavCard — a tappable panel that navigates to a deeper screen.
 *
 * This is the entry-point pattern used across Lair / Raid / Feast / Grimoire:
 * a titled plate, a one-line hint, and a chevron. It was previously copy-pasted
 * into each hub screen with slightly different styling, which made the hubs
 * look inconsistent. Centralising it here keeps every entry point identical.
 *
 * Accessibility: the whole card is one `Pressable` with a button role and a
 * composed label ("Weight — trend and bodyweight log"), so assistive tech reads
 * the pair as a single action rather than two loose text nodes. The chevron is
 * decorative and hidden from the tree.
 */

import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

import { AppText } from './AppText';
import { Panel } from './Panel';
import { IconChevronRight } from './icons';
import { colors, spacing } from '../theme/tokens';

export interface NavCardProps {
  label: string;
  hint: string;
  /** Accent for the border, title and chevron. */
  accent?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  /** Optional trailing value, e.g. a count or a delta. */
  trailing?: string;
}

export function NavCard({
  label,
  hint,
  accent = colors.tombGrey,
  onPress,
  style,
  trailing,
}: NavCardProps) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${hint}`}
      accessibilityHint="Opens the detail screen"
      style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }, style]}
    >
      <Panel accent={accent}>
        <View style={styles.row}>
          <View style={styles.text}>
            <AppText variant="body" color={accent}>
              {label}
            </AppText>
            <AppText variant="caption">{hint}</AppText>
          </View>
          {trailing ? (
            <AppText variant="mono" color={accent} style={styles.trailing}>
              {trailing}
            </AppText>
          ) : null}
          {/* Heavier stroke so the square cap reads at this size — matching
              the tab bar's chunky chevron treatment. */}
          <IconChevronRight color={accent} size={18} strokeWidth={3} />
        </View>
      </Panel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  text: { flex: 1, gap: 2 },
  trailing: { fontSize: 15 },
});
