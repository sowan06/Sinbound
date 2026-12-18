/**
 * Template detail (spec §6 — workout/templates/[id]).
 *
 * Shows what the ritual contains and lets the user begin it or archive it.
 */

import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { Screen } from '../../../components/Screen';
import { AppText } from '../../../components/AppText';
import { Panel, Chip, Divider } from '../../../components/Panel';
import { PixelButton } from '../../../components/PixelButton';
import { EmptyState } from '../../../components/Stats';
import { useQuery } from '../../../hooks/useQuery';
import { getTemplate, getTemplateExercises, archiveTemplate } from '../../../db/queries';
import { colors, muscleColors, spacing } from '../../../theme/tokens';

export default function TemplateDetailScreen() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ id?: string }>();
  const templateId = params.id ? Number(params.id) : NaN;
  const [deleting, setDeleting] = useState(false);

  const { data, loading, reload } = useQuery(
    async (d) => {
      if (!Number.isFinite(templateId)) {
        return {
          template: null,
          exercises: [] as Awaited<ReturnType<typeof getTemplateExercises>>,
        };
      }
      const [template, exercises] = await Promise.all([
        getTemplate(d, templateId),
        getTemplateExercises(d, templateId),
      ]);
      return { template, exercises };
    },
    {
      template: null as Awaited<ReturnType<typeof getTemplate>>,
      exercises: [] as Awaited<ReturnType<typeof getTemplateExercises>>,
    },
    [templateId]
  );

  const remove = async () => {
    if (!Number.isFinite(templateId)) return;
    setDeleting(true);
    try {
      await archiveTemplate(db, templateId);
      reload();
      router.back();
    } catch {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <Screen title="Ritual" scanlines={false}>
        <AppText variant="bodyMuted">Reading the binding…</AppText>
      </Screen>
    );
  }

  if (!data.template) {
    return (
      <Screen title="Ritual" scanlines={false}>
        <EmptyState
          title="Ritual not found"
          message="This binding has been undone or never existed."
        />
      </Screen>
    );
  }

  const template = data.template;
  const muscles = template.muscle_groups
    ? template.muscle_groups.split(',').filter(Boolean)
    : [];
  const totalSets = data.exercises.reduce((s, e) => s + e.sets, 0);

  return (
    <Screen title={template.name} subtitle={`${data.exercises.length} exercises`}>
      <View style={styles.chipRow}>
        {muscles.map((m) => (
          <Chip
            key={m}
            label={m}
            color={muscleColors[m.trim().toLowerCase()] ?? colors.ashGrey}
          />
        ))}
      </View>

      {template.description ? (
        <Panel accent={colors.bloodRed} style={styles.desc}>
          <AppText variant="body">{template.description}</AppText>
        </Panel>
      ) : null}

      <View style={styles.statRow}>
        <Panel accent={colors.tombGrey} style={styles.statCell}>
          <AppText variant="pixelSmall" caps>
            Exercises
          </AppText>
          <AppText variant="heading" color={colors.cyanRune}>
            {data.exercises.length}
          </AppText>
        </Panel>
        <Panel accent={colors.tombGrey} style={styles.statCell}>
          <AppText variant="pixelSmall" caps>
            Total Sets
          </AppText>
          <AppText variant="heading" color={colors.toxicGreen}>
            {totalSets}
          </AppText>
        </Panel>
      </View>

      <AppText variant="pixel" caps color={colors.ashGrey} style={styles.sectionTitle}>
        The Sequence
      </AppText>
      {data.exercises.length === 0 ? (
        <EmptyState
          title="Empty ritual"
          message="Nothing is bound to this ritual yet."
        />
      ) : (
        data.exercises.map((e, i) => (
          <Panel key={e.id} accent={colors.tombGrey}>
            <View style={styles.exerciseRow}>
              <AppText variant="pixel" color={colors.bloodRed}>
                {i + 1}
              </AppText>
              <View style={styles.exerciseText}>
                <AppText variant="body">{e.exercise_name}</AppText>
                <AppText variant="caption">
                  {e.sets} × {e.reps ?? '—'} · {e.rest_seconds}s rest
                </AppText>
              </View>
              {e.muscle_group ? (
                <Chip
                  label={e.muscle_group}
                  color={muscleColors[e.muscle_group] ?? colors.ashGrey}
                />
              ) : null}
            </View>
          </Panel>
        ))
      )}

      <Divider />

      <View style={styles.actions}>
        <PixelButton
          label="Begin This Ritual"
          size="lg"
          block
          onPress={() =>
            router.push({
              pathname: '/workout/active',
              params: { templateId: String(template.id) },
            })
          }
        />
        <PixelButton
          label={deleting ? 'Unbinding…' : 'Delete Ritual'}
          variant="danger"
          block
          disabled={deleting}
          onPress={remove}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  desc: { marginBottom: spacing.md },
  statRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  statCell: { flex: 1, gap: spacing.xs },
  sectionTitle: { marginTop: spacing.lg, marginBottom: spacing.sm },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  exerciseText: { flex: 1, gap: 2 },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
});
