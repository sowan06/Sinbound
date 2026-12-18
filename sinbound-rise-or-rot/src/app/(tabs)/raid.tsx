/**
 * Raid — workout hub (spec §6).
 * Entry points for starting a session, using a template, and browsing history.
 */

import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Chip, Divider } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { SectionHeader, EmptyState } from '../../components/Stats';
import { VolumeDrilldown } from '../../components/VolumeDrilldown';
import { IconChevronRight } from '../../components/icons';
import { useQuery } from '../../hooks/useQuery';
import { useHud } from '../../hooks/useHud';
import {
  getRecentSessions,
  getTemplates,
  getTemplateExercises,
} from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';

export default function RaidScreen() {
  const hud = useHud('RAID');
  const { data } = useQuery(
    async (db) => {
      const [templates, sessions] = await Promise.all([
        getTemplates(db),
        getRecentSessions(db, 6),
      ]);
      // Pull exercise counts so each template card shows its contents.
      const withCounts = await Promise.all(
        templates.map(async (t) => ({
          template: t,
          exercises: await getTemplateExercises(db, t.id),
        }))
      );
      return { templates: withCounts, sessions };
    },
    {
      templates: [] as {
        template: Awaited<ReturnType<typeof getTemplates>>[number];
        exercises: Awaited<ReturnType<typeof getTemplateExercises>>;
      }[],
      sessions: [] as Awaited<ReturnType<typeof getRecentSessions>>,
    },
    []
  );

  return (
    <Screen title="The Raid" subtitle={FLAVOR.startWorkout} hud={hud} decorKey="RAID">
      <PixelButton
        label="Begin Empty Raid"
        size="lg"
        block
        onPress={() => router.push('/workout/active')}
      />

      <VolumeDrilldown />

      <SectionHeader
        title="Rituals"
        action={
          <PixelButton
            label="New"
            variant="secondary"
            size="sm"
            onPress={() => router.push('/workout/templates/create')}
          />
        }
      />

      {data.templates.length === 0 ? (
        <EmptyState
          title="No rituals bound"
          message="Templates let you summon the same raid again and again. Forge one."
          action={
            <PixelButton
              label="Forge a Template"
              variant="secondary"
              onPress={() => router.push('/workout/templates/create')}
            />
          }
        />
      ) : (
        <View style={styles.list}>
          {data.templates.map(({ template, exercises }) => {
            const muscles = template.muscle_groups
              ? template.muscle_groups.split(',').filter(Boolean)
              : [];
            const totalSets = exercises.reduce((s, e) => s + e.sets, 0);
            return (
              <TouchableOpacity
                key={template.id}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Start template ${template.name}`}
                onPress={() =>
                  router.push({
                    pathname: '/workout/active',
                    params: { templateId: String(template.id) },
                  })
                }
              >
                <Panel accent={colors.bloodRed} title={template.name}>
                  {template.description ? (
                    <AppText variant="caption" style={styles.templateDesc}>
                      {template.description}
                    </AppText>
                  ) : null}
                  <View style={styles.chipRow}>
                    {muscles.map((m) => (
                      <Chip
                        key={m}
                        label={m}
                        color={colors[muscleColorKey(m)] ?? colors.ashGrey}
                      />
                    ))}
                  </View>
                  <Divider />
                  <View style={styles.templateFoot}>
                    <AppText variant="caption">
                      {exercises.length} exercises · {totalSets} sets
                    </AppText>
                    <View style={styles.beginCta}>
                      <AppText variant="pixelSmall" color={colors.bloodRed} caps>
                        Begin
                      </AppText>
                      <IconChevronRight color={colors.bloodRed} size={14} strokeWidth={3} />
                    </View>
                  </View>
                </Panel>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <SectionHeader
        title="Chronicle"
        action={
          <PixelButton
            label="Records"
            variant="ghost"
            size="sm"
            onPress={() => router.push('/progress/prs')}
          />
        }
      />

      {data.sessions.length === 0 ? (
        <Panel accent={colors.tombGrey}>
          <AppText variant="bodyMuted">
            No raids recorded. The pit has never known your weight.
          </AppText>
        </Panel>
      ) : (
        <View style={styles.list}>
          {data.sessions.map((s) => (
            <TouchableOpacity
              key={s.id}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Workout ${s.name} on ${s.date}`}
              onPress={() =>
                router.push({
                  pathname: '/progress/history/[date]',
                  params: { date: s.date },
                })
              }
            >
              <Panel accent={colors.tombGrey}>
                <View style={styles.sessionRow}>
                  <View style={styles.sessionText}>
                    <AppText variant="body">{s.name}</AppText>
                    <AppText variant="caption">
                      {s.date}
                      {s.duration_seconds
                        ? ` · ${Math.round(s.duration_seconds / 60)} min`
                        : ''}
                    </AppText>
                  </View>
                  <View style={styles.sessionStats}>
                    <AppText variant="mono" color={colors.toxicGreen}>
                      {Math.round(s.total_volume ?? 0).toLocaleString()}
                    </AppText>
                    <AppText variant="caption">kg</AppText>
                  </View>
                </View>
              </Panel>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <SectionHeader title="Armoury" />
      <View style={styles.statRow}>
        <PixelButton
          label="Exercises"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/workout/exercises')}
          style={styles.flexBtn}
        />
        <PixelButton
          label="New Ritual"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/workout/templates/create')}
          style={styles.flexBtn}
        />
      </View>
    </Screen>
  );
}

/** Map a muscle key to a token name for the chip colour lookup. */
function muscleColorKey(m: string): keyof typeof colors {
  switch (m.trim().toLowerCase()) {
    case 'chest':
      return 'bloodRed';
    case 'back':
      return 'voidPurple';
    case 'legs':
      return 'rustOrange';
    case 'shoulders':
      return 'cyanRune';
    case 'arms':
      return 'toxicGreen';
    case 'core':
      return 'sulfurYellow';
    default:
      return 'ashGrey';
  }
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  templateDesc: { marginTop: spacing.xs },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  templateFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  beginCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sessionText: { flex: 1, gap: 2 },
  sessionStats: { alignItems: 'flex-end' },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  flexBtn: { flex: 1 },
});
