/**
 * Blood Contracts (spec §6 — profile/quests).
 *
 * Verifying quest conditions in SQL is out of scope here, so a Claim simply
 * records the completion (the user asserts they did the work), awards the XP
 * and reloads. Completed contracts read as paid, with the title struck through.
 */

import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Haptics from 'expo-haptics';

import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { Panel, Divider, Chip } from '../../components/Panel';
import { PixelButton } from '../../components/PixelButton';
import { EmptyState, SectionHeader, StatCard } from '../../components/Stats';
import { useQuery } from '../../hooks/useQuery';
import { completeQuest, getTodaysQuests, todayISO } from '../../db/queries';
import { colors, spacing } from '../../theme/tokens';
import { FLAVOR } from '../../lib/flavor';
import { awardXp } from '../../lib/progress';

export default function QuestsScreen() {
  const db = useSQLiteContext();
  const date = todayISO();

  const { data, loading, reload } = useQuery(
    (d) => getTodaysQuests(d, date),
    [] as Awaited<ReturnType<typeof getTodaysQuests>>,
    [date]
  );

  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const stats = useMemo(() => {
    const done = data.filter((q) => q.completed).length;
    const xpAvailable = data
      .filter((q) => !q.completed)
      .reduce((s, q) => s + q.xp_reward, 0);
    return { done, total: data.length, xpAvailable };
  }, [data]);

  const daily = data.filter((q) => q.quest_type !== 'weekly');
  const weekly = data.filter((q) => q.quest_type === 'weekly');

  const claim = async (questId: number) => {
    setBusyId(questId);
    setError(null);
    try {
      await completeQuest(db, questId, date);
      await awardXp(db, 'quest_complete');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
      setFlash(FLAVOR.questComplete);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The contract was refused.');
    } finally {
      setBusyId(null);
    }
  };

  const renderContract = (q: (typeof data)[number]) => {
    const isDone = !!q.completed;
    return (
      <Panel key={q.id} accent={isDone ? colors.tombGrey : colors.voidPurple}>
        <View style={styles.contractHead}>
          <View style={styles.contractText}>
            <AppText
              variant="body"
              color={isDone ? colors.ashGrey : colors.boneWhite}
              style={isDone ? styles.struck : undefined}
            >
              {q.title}
            </AppText>
            <AppText variant="caption">{q.description ?? 'No details offered.'}</AppText>
          </View>
          <AppText
            variant="mono"
            color={isDone ? colors.tombGrey : colors.voidPurple}
          >
            +{q.xp_reward}
          </AppText>
        </View>

        <View style={styles.contractFoot}>
          <Chip
            label={q.quest_type === 'weekly' ? 'weekly' : 'daily'}
            color={colors.voidPurple}
          />
          {isDone ? (
            <Chip label="paid" color={colors.toxicGreen} filled />
          ) : (
            <PixelButton
              label={busyId === q.id ? 'Sealing…' : 'Claim'}
              size="sm"
              onPress={() => claim(q.id)}
              disabled={busyId !== null}
              accessibilityHint="Record this contract as completed and award its XP"
            />
          )}
        </View>
      </Panel>
    );
  };

  if (loading) {
    return (
      <Screen title="Blood Contracts" subtitle="Reading the writ…">
        <View style={styles.loadingRow}>
          <ActivityIndicator color={colors.ashGrey} />
          <AppText variant="caption">Loading…</AppText>
        </View>
      </Screen>
    );
  }

  return (
    <Screen title="Blood Contracts" subtitle={`Writs of ${date}`}>
      <View style={styles.statRow}>
        <StatCard
          label="Paid Today"
          value={`${stats.done}/${stats.total}`}
          accent={colors.toxicGreen}
          hint="Contracts completed"
        />
        <StatCard
          label="XP on Offer"
          value={stats.xpAvailable}
          accent={colors.voidPurple}
          hint="Still unclaimed"
        />
      </View>

      {error ? (
        <Panel accent={colors.bloodRed} style={styles.banner}>
          <AppText variant="body" color={colors.bloodRed}>
            {error}
          </AppText>
        </Panel>
      ) : flash ? (
        <Panel accent={colors.toxicGreen} style={styles.banner}>
          <AppText variant="body" color={colors.toxicGreen}>
            {flash}
          </AppText>
        </Panel>
      ) : null}

      {data.length === 0 ? (
        <EmptyState
          title="No contracts"
          message="The pit has nothing for you today. Rest, or suffer."
          action={<PixelButton label="Back" variant="ghost" onPress={() => router.back()} />}
        />
      ) : (
        <>
          <SectionHeader title="Daily" />
          <View style={styles.list}>
            {daily.length === 0 ? (
              <Panel accent={colors.tombGrey}>
                <AppText variant="caption">No daily contracts.</AppText>
              </Panel>
            ) : (
              daily.map(renderContract)
            )}
          </View>

          {weekly.length > 0 ? (
            <>
              <SectionHeader title="Weekly" />
              <View style={styles.list}>{weekly.map(renderContract)}</View>
            </>
          ) : null}

          <Divider />
          <AppText variant="caption" style={styles.note}>
            Claiming asserts the deed is done. The ledger does not audit your honour.
          </AppText>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  banner: { marginTop: spacing.md },
  list: { gap: spacing.sm },
  contractHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingTop: spacing.sm,
  },
  contractText: { flex: 1, gap: 2 },
  struck: { textDecorationLine: 'line-through' },
  contractFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  note: { marginTop: spacing.md },
});
