/**
 * Bottom tab navigator — spec §6.
 *
 * Tab names follow the app's fiction (Lair / Raid / Feast / Grimoire / Avatar).
 * JS tabs are used (rather than native tabs) because the tab bar is a core part
 * of the aesthetic — square, bordered, pixel-labelled — and native tabs would
 * fight that styling.
 *
 * Icons are simple inline SVG glyphs so nothing renders as an invisible glyph
 * on first paint and the set stays visually consistent (no emoji).
 */

import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { colors, fonts, fontSize, spacing } from '../../theme/tokens';
import {
  IconAvatar,
  IconFeast,
  IconGrimoire,
  IconLair,
  IconRaid,
} from '../../components/icons';

/** Pixel-style tab label. Kept below the icon at all sizes. */
function TabLabel({
  label,
  color,
  focused,
}: {
  label: string;
  color: string | import('react-native').ColorValue;
  focused: boolean;
}) {
  return (
    <View style={styles.labelWrap}>
      <Text
        numberOfLines={1}
        style={[styles.label, { color: focused ? color : colors.ashGrey }]}
      >
        {label}
      </Text>
      {/* Active register mark: a solid block under the label, as on printed
          terminal chrome. Gives the current tab a hard, unmistakable anchor. */}
      <View
        style={[
          styles.labelUnderline,
          focused ? { backgroundColor: color } : styles.labelUnderlineIdle,
        ]}
      />
    </View>
  );
}

const ICON_SIZE = 22;

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.bloodRed,
        tabBarInactiveTintColor: colors.ashGrey,
        tabBarStyle: styles.tabBar,
        tabBarItemStyle: styles.tabItem,
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: colors.voidBlack },
      }}
    >
      <Tabs.Screen
        name="lair"
        options={{
          title: 'Lair',
          tabBarAccessibilityLabel: 'Lair — dashboard',
          tabBarIcon: ({ color }) => <IconLair color={color} size={ICON_SIZE} />,
          tabBarLabel: ({ color, focused }) => (
            <TabLabel label="LAIR" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="raid"
        options={{
          title: 'Raid',
          tabBarAccessibilityLabel: 'Raid — workout tracker',
          tabBarIcon: ({ color }) => <IconRaid color={color} size={ICON_SIZE} />,
          tabBarLabel: ({ color, focused }) => (
            <TabLabel label="RAID" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="feast"
        options={{
          title: 'Feast',
          tabBarAccessibilityLabel: 'Feast — nutrition tracker',
          tabBarIcon: ({ color }) => <IconFeast color={color} size={ICON_SIZE} />,
          tabBarLabel: ({ color, focused }) => (
            <TabLabel label="FEAST" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="grimoire"
        options={{
          title: 'Grimoire',
          tabBarAccessibilityLabel: 'Grimoire — progress and charts',
          tabBarIcon: ({ color }) => <IconGrimoire color={color} size={ICON_SIZE} />,
          tabBarLabel: ({ color, focused }) => (
            <TabLabel label="GRIMOIRE" color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="avatar"
        options={{
          title: 'Avatar',
          tabBarAccessibilityLabel: 'Avatar — profile and settings',
          tabBarIcon: ({ color }) => <IconAvatar color={color} size={ICON_SIZE} />,
          tabBarLabel: ({ color, focused }) => (
            <TabLabel label="AVATAR" color={color} focused={focused} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.dungeonGrey,
    // A bright etched rule above the bar, over a darker shadow line — reads as
    // a machined edge rather than a soft app divider.
    borderTopColor: colors.tombGrey,
    borderTopWidth: 2,
    height: Platform.select({ ios: 92, android: 72, default: 72 }),
    paddingTop: spacing.sm,
    // Hard offset shadow upward, so the bar sits above the content plane.
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 12,
  },
  tabItem: { paddingVertical: 2 },
  labelWrap: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: {
    fontFamily: fonts.pixel,
    fontSize: fontSize.micro,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  labelUnderline: {
    height: 2,
    width: 18,
  },
  labelUnderlineIdle: {
    backgroundColor: 'transparent',
  },
});
