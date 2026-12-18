/**
 * useHud — run stats for the device HUD strip.
 *
 * The chrome frame shows level / XP / streak on every tab, so the data has to
 * come from one place. Putting it behind a hook (rather than threading it down
 * from each screen) means:
 *   - every tab shows the *same* numbers, since they all read the same rows;
 *   - a tab that has no interest in progression still gets an accurate header
 *     without duplicating a `getProgress` fetch.
 *
 * The query is tiny (two single-row reads) and re-runs on focus, so logging a
 * workout updates the strip the moment you land back on a tab.
 */

import { useMemo } from 'react';

import { useQuery } from './useQuery';
import { getProgress } from '../db/queries';
import { xpProgress } from '../lib/gamification';
import type { HudStats } from '../components/ChromeShell';

export function useHud(tag?: string): HudStats {
  const { data } = useQuery(
    (db) => getProgress(db),
    null as Awaited<ReturnType<typeof getProgress>>,
    []
  );

  return useMemo(() => {
    const xp = xpProgress(data?.total_xp ?? 0);
    return {
      level: xp.level,
      xpInto: xp.intoLevel,
      xpSpan: xp.levelSpan,
      streak: data?.workout_streak ?? 0,
      tag,
    };
  }, [data?.total_xp, data?.workout_streak, tag]);
}
