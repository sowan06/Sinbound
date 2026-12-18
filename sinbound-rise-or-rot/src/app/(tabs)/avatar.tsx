/**
 * Avatar — profile hub (spec §6).
 * Character sheet, streaks, and entries into goals / achievements / settings.
 */

import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, ProgressBar, Divider, Chip } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { SectionHeader, StatCard } from '../../components/Stats';
import { IconChevronRight } from '../../components/icons';
import { useQuery } from '../../hooks/useQuery';
import {
  getAchievements,
  getActiveGoal,
  getProfile,
  getProgress,
  getRecentSessions,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import {
  MAIN_LEVEL_TITLES,
  xpForLevel,
  xpProgress,
  activityTierFromXp,
} from '../../lib/gamification';
import { calculateAge } from '../../lib/age';

const MENU: { label: string; hint: string; href: string; accent: string }[] = [
  { label: 'Achievements', hint: 'Trophies of the Damned', href: '/profile/achievements', accent: '#FACC15' },
  { label: 'Blood Contracts', hint: 'Daily and weekly quests', href: '/profile/quests', accent: '#A855F7' },
  { label: 'Goals', hint: 'Calorie and macro targets', href: '/profile/goals', accent: '#84CC16' },
  { label: 'Macro Method', hint: 'How your split is built', href: '/profile/macro-method', accent: '#06B6D4' },
  { label: 'Export Data', hint: 'Take your record with you', href: '/profile/export', accent: '#EA580C' },
  { label: 'Settings', hint: 'Identity, units, danger zone', href: '/profile/settings', accent: '#8A8A8A' },
];

export default function AvatarScreen() {
  const { data } = useQuery(
    async (db) => {
      const [profile, progress, goal, achievements, sessions] = await Promise.all([
        getProfile(db),
        getProgress(db),
        getActiveGoal(db),
        getAchievements(db),
        getRecentSessions(db, 1000),
      ]);
      return { profile, progress, goal, achievements, sessions };
    },
    {
      profile: null as Awaited<ReturnType<typeof getProfile>>,
      progress: null as Awaited<ReturnType<typeof getProgress>>,
      goal: null as Awaited<ReturnType<typeof getActiveGoal>>,
      achievements: [] as Awaited<ReturnType<typeof getAchievements>>,
      sessions: [] as Awaited<ReturnType<typeof getRecentSessions>>,
    },
    []
  );

  const xp = xpProgress(data.progress?.total_xp ?? 0);
  const unlocked = data.achievements.filter((a) => a.unlocked_at).length;
  const total = data.achievements.length;
  const tier = activityTierFromXp(data.progress?.activity_xp ?? 0);
  const nextTierXp = xpForLevel(xp.level + 1);

  if (!data.profile) {
    return (
      <Screen title="Avatar" subtitle="Unbound">
        <Panel accent={colors.tombGrey}>
          <AppText variant="bodyMuted">No soul bound to this vessel yet.</AppText>
          <View style={styles.setupBtn}>
            <PixelButton
              label="Begin the Binding"
              onPress={() => router.push('/onboarding')}
            />
          </View>
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen
      title="Avatar"
      subtitle="Your character sheet."
      decorKey="AVATAR"
      hud={{
        level: xp.level,
        xpInto: xp.intoLevel,
        xpSpan: xp.levelSpan,
        streak: data.progress?.workout_streak ?? 0,
        tag: 'AVATAR',
      }}
    >
      {/* ── Identity ─────────────────────────────────────────────── */}
      <Panel accent={colors.bloodRed} title={`Level ${xp.level} · ${data.progress?.main_level_title ?? 'Roadkill'}`}>
        <View style={styles.identity}>
          <View style={styles.identityLeft}>
            <AppText variant="heading">{data.profile.name ?? 'Nameless'}</AppText>
            <AppText variant="caption">
              {data.profile.gender === 'female' ? 'Female' : 'Male'} ·{' '}
              {calculateAge(data.profile.birth_date)} yrs ·{' '}
              {data.profile.height_cm ?? '—'} cm
            </AppText>
            <View style={styles.chipRow}>
              <Chip label={data.progress?.activity_rank ?? 'Damned'} color={colors.voidPurple} />
              <Chip
                label={data.profile.goal ?? 'maintain'}
                color={colors.toxicGreen}
              />
            </View>
          </View>
          <View style={styles.identityRight}>
            <AppText variant="title" color={colors.bloodRed}>
              {data.profile.current_weight_kg ?? '—'}
            </AppText>
            <AppText variant="caption">kg</AppText>
          </View>
        </View>

        <Divider />

        <View style={styles.xpBlock}>
          <View style={styles.xpHead}>
            <AppText variant="caption">
              {xp.intoLevel} / {xp.levelSpan} XP
            </AppText>
            <AppText variant="caption" color={colors.bloodRed}>
              {data.progress?.total_xp ?? 0} total
            </AppText>
          </View>
          <ProgressBar ratio={xp.ratio} color={colors.bloodRed} height={10} />
          {xp.level < 10 ? (
            <AppText variant="caption">
              {nextTierXp - (data.progress?.total_xp ?? 0)} XP to{' '}
              {MAIN_LEVEL_TITLES[Math.min(xp.level, MAIN_LEVEL_TITLES.length - 1)]}
            </AppText>
          ) : (
            <AppText variant="caption" color={colors.hotPink}>
              Eternal Tormentor. The ladder ends here.
            </AppText>
          )}
        </View>
      </Panel>

      {/* ── Vitals ───────────────────────────────────────────────── */}
      <SectionHeader title="Vitals" />
      <View style={styles.statRow}>
        <StatCard
          label="Raid Streak"
          value={`${data.progress?.workout_streak ?? 0}`}
          unit="days"
          accent={colors.rustOrange}
          hint="Consecutive workout days"
          motif="dots"
        />
        <StatCard
          label="Log Streak"
          value={`${data.progress?.logging_streak ?? 0}`}
          unit="days"
          accent={colors.toxicGreen}
          hint="Consecutive logging days"
          motif="slashes"
        />
      </View>

      <View style={styles.statRow}>
        <StatCard
          label="Raids"
          value={data.sessions.length}
          accent={colors.bloodRed}
          hint="Completed sessions"
          motif="slashes"
        />
        <StatCard
          label="Trophies"
          value={`${unlocked}/${total}`}
          accent={colors.sulfurYellow}
          hint="Achievements claimed"
          motif="dots"
        />
      </View>

      {/* ── Rank progress ────────────────────────────────────────── */}
      <SectionHeader title="Activity Rank" />
      <Panel accent={colors.voidPurple} glow>
        <View style={styles.rankRow}>
          <AppText variant="heading" color={colors.voidPurple}>
            {data.progress?.activity_rank ?? 'Damned'}
          </AppText>
          <Chip label={`Tier ${tier}`} color={colors.voidPurple} />
        </View>
        <AppText variant="caption" style={styles.rankHint}>
          Activity rank tracks how much you actually train and log — separate
          from your strength level.
        </AppText>
      </Panel>

      {/* ── Menu ─────────────────────────────────────────────────── */}
      <SectionHeader title="Ledger" />
      <View style={styles.menuList}>
        {MENU.map((m) => (
          <TouchableOpacity
            key={m.href}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${m.label} — ${m.hint}`}
            onPress={() => router.push(m.href as never)}
          >
            <Panel accent={m.accent}>
              <View style={styles.menuRow}>
                <View style={styles.menuText}>
                  <AppText variant="body" color={m.accent}>
                    {m.label}
                  </AppText>
                  <AppText variant="caption">{m.hint}</AppText>
                </View>
                <IconChevronRight color={m.accent} size={18} />
              </View>
            </Panel>
          </TouchableOpacity>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  setupBtn: { marginTop: spacing.md },
  identity: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  identityLeft: { flex: 1, gap: spacing.xs },
  identityRight: { alignItems: 'flex-end' },
  chipRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs, flexWrap: 'wrap' },
  xpBlock: { gap: spacing.xs },
  xpHead: { flexDirection: 'row', justifyContent: 'space-between' },
  statRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  rankRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
  },
  rankHint: { marginTop: spacing.sm },
  menuList: { gap: spacing.sm },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  menuText: { flex: 1, gap: 2 },
});
