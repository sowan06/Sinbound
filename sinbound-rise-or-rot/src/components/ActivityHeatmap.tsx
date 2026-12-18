/**
 * ActivityHeatmap — a contribution-style grid of day squares, tuned to read as
 * hand-stamped ink rather than a spreadsheet.
 *
 * Design intent (per the brief):
 *   - NO numbers, NO gridlines. Only marks.
 *   - TWO STATES, semantic rather than an intensity ramp:
 *       · rest / no session → a FAINT GREEN square (barely above the panel, so
 *         the month still reads as a filled grid without shouting)
 *       · trained day       → a BRIGHT RED square, stamped hard
 *   - The heat is deliberately "messy": every square is nudged by a large
 *     deterministic offset and overprinted with a second jittered block, so
 *     marks routinely collide with their neighbours — the way a rubber stamp
 *     rolls slightly off-register. Collisions are explicitly allowed here.
 *
 * Why the mess is still safe:
 *   - Randomness is seeded per-date, so it is stable across re-renders and
 *     reloads (no shimmer) and identical on every device.
 *   - Colour is never the only signal: the grid carries one summary label and
 *     the caption states the exact counts.
 *   - Because a trained day is the *bright* mark on a *faint* field, an
 *     overlapped neighbour can never be mistaken for a trained day.
 *
 * Rendered with plain Views (not SVG): the grid is a small fixed matrix
 * (≤ 26 columns × 7 rows), and Views avoid an SVG <Pattern> per cell.
 */

import React, { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AppText } from './AppText';
import { colors, spacing } from '../theme/tokens';

/** Cell pitch ceiling for weeks mode — small, so a long history fits. */
const MAX_CELL = 16;
/**
 * Cell ceiling for month mode. A calendar month is at most 6 columns, so cells
 * grow past the weeks-mode cap and the grid fills the panel — a month should
 * read as a calendar, not a cluster of stamps in a wide empty box. The ceiling
 * keeps a 5-column month's cells from becoming absurdly wide bars.
 */
const MAX_CELL_MONTH = 46;
const GAP = 4;

/** Rest-day green. Bright enough to read as a grid of squares on the plate,
 *  dim enough that a trained red mark always wins. */
const REST_GREEN = '#4A8F36';
/** Bright red for trained days — the mark that must jump out. */
const TRAINED_RED = colors.bloodRed;

export interface HeatmapDay {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  /** Completed sessions that day. 0 = a rest day (faint green). */
  sessions: number;
  /** Optional volume, kept for callers that weight intensity. */
  volume?: number;
}

/** Deterministic 0..1 hash from a string, so jitter is stable per date. */
function seededUnit(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // xorshift finalise, then normalise to [0,1).
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}

/** ISO date helper — local, so it matches how sessions are stamped. */
function isoDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Totals for the grid's own window — the only numbers that match the picture. */
export interface HeatmapSummary {
  /** First day drawn in the grid, ISO. */
  start: string;
  /** Last day drawn in the grid, ISO. */
  end: string;
  /** Days with at least one session. */
  activeDays: number;
  /** Total sessions across the window. */
  sessions: number;
  /** Columns actually drawn (already clamped to fit the screen). */
  columns: number;
  /** Human label for the window, e.g. "August" or "18 weeks". */
  label: string;
}

export interface ActivityHeatmapProps {
  /** Keyed by ISO date. Missing dates are treated as rest days. */
  days: HeatmapDay[];
  /**
   * Window mode:
   *   - `weeks` (default) shows the last N weeks ending with the current one.
   *   - `month` shows the calendar month containing `monthAnchor` (default today),
   *     from the 1st to the last day — the inline Lair view.
   */
  mode?: 'weeks' | 'month';
  /** How many weeks of history to show in `weeks` mode. Clamped to fit. */
  weeks?: number;
  /** Which month to draw in `month` mode. Any date inside it. */
  monthAnchor?: Date;
  /** Show the caption + rest/trained legend under the grid. */
  showFooter?: boolean;
  /**
   * Draw a faint anchored tile behind every day. When ON, each mark has its own
   * visible ground, so an off-register stamp still reads as *that* day — the
   * clean, unambiguous look used inline on the Lair. When OFF the marks float
   * directly on the plate (the original Chronicle look), which is looser and
   * more collage-like and is what the full Chronicle page keeps.
   */
  anchored?: boolean;
  /**
   * Draw a VISIBLE cell frame for every day — an empty recessed box you can see
   * even on a day with nothing in it — and lock the mark inside it (no jitter
   * escape). Use for the inline Lair calendar, where the question is "which day
   * is this mark on?" and the answer has to be the box, not a guess.
   */
  dayCells?: boolean;
  /**
   * Called with the grid's own window totals. Lets the host screen keep every
   * figure on the page describing the same range as the picture.
   */
  onSummary?: (summary: HeatmapSummary) => void;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function ActivityHeatmap({
  days,
  mode = 'weeks',
  weeks = 18,
  monthAnchor,
  showFooter = true,
  anchored = false,
  dayCells = false,
  onSummary,
}: ActivityHeatmapProps) {
  const { width } = useWindowDimensions();
  // Fit the grid to the viewport rather than overflowing on small phones.
  // Screen gutter (spacing.md ×2) + the panel's inner padding (spacing.md ×2).
  const usable = width - spacing.md * 4;
  // In weeks mode cells stay small so a long history fits; in month mode the
  // (few) columns stretch to fill the panel, so a month reads as a calendar
  // rather than a cluster stranded in the corner of a wide box.
  const maxCols = Math.max(6, Math.floor((usable + GAP) / (MAX_CELL + GAP)));

  const {
    columns,
    trainedCount,
    totalSessions,
    rangeStart,
    rangeEnd,
    label,
    cellW,
    cellH,
  } =
    useMemo(() => {
      const byDate = new Map(days.map((d) => [d.date, d]));

      // Resolve the grid window: a start date and a number of columns.
      let gridStart: Date;
      let colCount: number;
      let windowLabel: string;

      if (mode === 'month') {
        const anchor = monthAnchor ?? new Date();
        const first = new Date(
          anchor.getFullYear(),
          anchor.getMonth(),
          1,
          0, 0, 0, 0
        );
        const last = new Date(
          anchor.getFullYear(),
          anchor.getMonth() + 1,
          0,
          0, 0, 0, 0
        );
        // Back up to the week's Sunday so weekdays line up under the header.
        gridStart = new Date(first);
        gridStart.setDate(gridStart.getDate() - first.getDay());
        // Forward to the week's Saturday so the final row is complete.
        const end = new Date(last);
        end.setDate(end.getDate() + (6 - last.getDay()));
        colCount = Math.round(
          (end.getTime() - gridStart.getTime()) / 86400000 / 7
        );
        windowLabel = MONTHS[first.getMonth()];
      } else {
        const end = new Date();
        end.setHours(0, 0, 0, 0);
        const gridEnd = new Date(end);
        gridEnd.setDate(gridEnd.getDate() + (6 - end.getDay()));
        gridStart = new Date(gridEnd);
        gridStart.setDate(gridStart.getDate() - (weeks * 7 - 1));
        colCount = weeks;
        windowLabel = `${weeks} weeks`;
      }

      const shownCols = Math.min(colCount, maxCols);
      // Month mode fills the panel width; weeks mode keeps a fixed small pitch.
      // Month cells are WIDER than tall (a calendar isn't square) so the grid
      // can fill the width without seven rows becoming a tower.
      const widthCap = Math.floor((usable - (shownCols - 1) * GAP) / shownCols);
      const cellW =
        mode === 'month'
          ? Math.max(10, Math.min(MAX_CELL_MONTH, widthCap))
          : MAX_CELL;
      const cellH =
        mode === 'month' ? Math.min(34, Math.round(cellW * 0.9)) : MAX_CELL;
      const cols: { date: string; sessions: number }[][] = [];
      let trained = 0;
      let sessions = 0;

      const todayKey = isoDay(new Date());
      for (let w = 0; w < shownCols; w += 1) {
        const col: { date: string; sessions: number }[] = [];
        for (let d = 0; d < 7; d += 1) {
          const cursor = new Date(gridStart);
          cursor.setDate(cursor.getDate() + w * 7 + d);
          const key = isoDay(cursor);
          // Future days inside the window carry no mark at all.
          const isFuture = key > todayKey;
          const hit = byDate.get(key);
          const s = isFuture ? -1 : hit?.sessions ?? 0;
          if (s > 0) {
            trained += 1;
            sessions += s;
          }
          col.push({ date: key, sessions: s });
        }
        cols.push(col);
      }

      const lastCol = new Date(gridStart);
      lastCol.setDate(lastCol.getDate() + (shownCols * 7 - 1));

      return {
        columns: cols,
        trainedCount: trained,
        totalSessions: sessions,
        rangeStart: isoDay(gridStart),
        rangeEnd: isoDay(lastCol),
        label: windowLabel,
        cellW,
        cellH,
      };
    }, [days, mode, weeks, monthAnchor, maxCols, usable]);

  // Report the grid's window totals upward, so the host screen can describe the
  // same range the picture shows instead of disagreeing with its own caption.
  useEffect(() => {
    onSummary?.({
      start: rangeStart,
      end: rangeEnd,
      activeDays: trainedCount,
      sessions: totalSessions,
      columns: columns.length,
      label,
    });
  }, [onSummary, rangeStart, rangeEnd, trainedCount, totalSessions, columns.length, label]);

  return (
    <View style={styles.root}>
      {/* Weekday header only makes sense on a calendar-like month grid. */}
      {mode === 'month' ? (
        <View style={[styles.grid, { gap: GAP }]}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
            <View key={i} style={{ width: cellW, alignItems: 'center' }}>
              <AppText variant="caption" color={colors.tombGrey}>
                {d}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      <View
        style={[styles.grid, mode === 'month' && styles.gridCentered]}
        accessibilityRole="image"
        accessibilityLabel={`Training activity for ${label}, ${rangeStart} to ${rangeEnd}. ${trainedCount} active days, ${totalSessions} sessions total.`}
      >
        {columns.map((col, ci) => (
          <View key={ci} style={[styles.col, { gap: GAP }]}>
            {col.map((cell, ri) => (
              <Cell
                key={`${ci}-${ri}`}
                cell={cell}
                w={cellW}
                h={cellH}
                anchored={anchored}
                dayCells={dayCells}
              />
            ))}
          </View>
        ))}
      </View>

      {/* Colour is never the only signal — the summary states the numbers. */}
      {showFooter ? (
        <View style={styles.footer}>
          <AppText variant="caption">
            {trainedCount === 0
              ? `No raids in ${label}.`
              : `${trainedCount} active day${trainedCount === 1 ? '' : 's'} · ${totalSessions} session${totalSessions === 1 ? '' : 's'} in ${label}`}
          </AppText>
          <View style={styles.legend}>
            {/* Legend swatches mirror the marks themselves: hollow = rest,
                solid = trained. The form carries meaning, not just the hue. */}
            <View
              style={[
                styles.legendSwatch,
                { borderColor: REST_GREEN, borderWidth: 2 },
              ]}
            />
            <AppText variant="caption">rest</AppText>
            <View
              style={[
                styles.legendSwatch,
                { backgroundColor: TRAINED_RED, marginLeft: spacing.xs },
              ]}
            />
            <AppText variant="caption">trained</AppText>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/**
 * One day, drawn as an ANCHORED TILE.
 *
 * The tile is a faint recessed backing plate the size of the cell. The ink mark
 * sits on top of it and is nudged off-register, which is what gives the grid its
 * hand-stamped, collided feel — but the nudge is capped so the ink's *anchor*
 * always stays within the tile. So:
 *
 *   - a mark may overhang its tile edge (ink rolls — the grunge survives), yet
 *   - the tile underneath still says unambiguously which day it belongs to.
 *
 * That is the fix for "red and green colliding in the gap between days": before,
 * a mark could travel into the gutter with nothing behind it, so two neighbours
 * blurred into one another. Now every mark has its own ground.
 *
 * Rest and trained are distinguished by BOTH colour and form, so the chart
 * survives greyscale and colourblindness:
 *   - a future day   → nothing at all (no tile, no mark)
 *   - a rest day     → a HOLLOW green frame
 *   - a trained day  → a SOLID red block
 *
 * Relying on hue alone would be unsafe: `#DC2626` and the rest green sit at
 * almost identical luminance (~1.1:1 against each other), so under deuteranopia
 * or a greyscale filter they would be indistinguishable. The solid-vs-hollow
 * difference is the channel that survives.
 *
 * `w`/`h` are the cell edges in px, decided by the grid. In weeks mode they are
 * equal (a square pitch); in month mode `w` > `h`, so a calendar can fill the
 * full width without seven rows turning into a tower.
 */
function Cell({
  cell,
  w,
  h,
  anchored,
  dayCells,
}: {
  cell: { date: string; sessions: number };
  w: number;
  h: number;
  anchored: boolean;
  dayCells: boolean;
}) {
  const cellStyle = { width: w, height: h };

  // ── Visible calendar cell (Lair inline) ────────────────────────────────
  // Every day is a box you can SEE — an empty recessed frame with a faint top
  // lip, so the grid reads as a calendar even before any mark lands. The mark
  // is then locked inside that box (no jitter), so the box *is* the answer to
  // "which day is this?" — which was the whole complaint.
  if (dayCells) {
    // Future days: a dim empty slot so the month still reads as a calendar
    // grid with a shape, but clearly "not yet". Still a visible box — the whole
    // point is that you can see where every day lives.
    if (cell.sessions < 0) {
      return (
        <View style={[styles.cell, cellStyle]}>
          <View pointerEvents="none" style={styles.dayCellEmpty} />
        </View>
      );
    }

    const trained = cell.sessions > 0;
    return (
      <View style={[styles.cell, cellStyle]}>
        {/* The day box itself: a hairline recessed frame with a faint sunken
            fill, always drawn. This is the "box showing where the day is". */}
        <View pointerEvents="none" style={styles.dayCellBox} />
        {/* Faint top lip inside the box — sells it as a recessed well. */}
        <View pointerEvents="none" style={styles.dayCellLip} />

        {trained ? (
          // Trained: a solid red block filling the box, with a hair of inset so
          // the box frame stays visible around it and the day reads as *filled*.
          <View
            pointerEvents="none"
            style={[
              styles.dayCellFill,
              {
                backgroundColor: TRAINED_RED,
                opacity: 0.82 + Math.min(0.18, (cell.sessions - 1) * 0.09),
              },
            ]}
          />
        ) : (
          // Rest: a hollow green frame inset inside the box — form, not just hue.
          <View
            pointerEvents="none"
            style={[styles.dayCellRest, { borderColor: REST_GREEN }]}
          />
        )}
      </View>
    );
  }

  if (cell.sessions < 0) {
    return <View style={[styles.cell, cellStyle]} />;
  }

  const trained = cell.sessions > 0;
  const color = trained ? TRAINED_RED : REST_GREEN;

  // Ink footprint: trained fills the tile, rest is a hollow frame inset from it.
  const frameInsetX = Math.max(2, Math.round(w * 0.2));
  const frameInsetY = Math.max(2, Math.round(h * 0.2));
  const inkW = trained ? w : Math.max(4, w - frameInsetX);
  const inkH = trained ? h : Math.max(4, h - frameInsetY);

  // ── Travel (how far the ink rolls off-register) ───────────────────────
  // ANCHORED (Lair): travel is capped at the slack between ink and tile edge,
  // so a mark may kiss its tile boundary but never wander into the gutter where
  // it would read as belonging to the neighbouring day.
  // FLOATING (full Chronicle): the original behaviour — travel is a fraction of
  // the full cell pitch, so marks visibly collide across the gaps. Looser, but
  // it is the look the Chronicle page has always had.
  const overshoot = 1.5;
  const maxTravelX = anchored
    ? Math.max(1, (w - inkW) / 2 + overshoot)
    : w * 0.45;
  const maxTravelY = anchored
    ? Math.max(1, (h - inkH) / 2 + overshoot)
    : h * 0.45;
  const rollScale = trained ? 1 : 0.6;

  const jx = (seededUnit(`${cell.date}:x`) - 0.5) * 2 * maxTravelX * rollScale;
  const jy = (seededUnit(`${cell.date}:y`) - 0.5) * 2 * maxTravelY * rollScale;

  // Overprint bleed — a smaller ghost offset further, for the "rolled stamp"
  // look. It is faint, so it reads as a smear rather than a second mark.
  const ox = (seededUnit(`${cell.date}:ox`) - 0.5) * 2 * (maxTravelX + 2.5);
  const oy = (seededUnit(`${cell.date}:oy`) - 0.5) * 2 * (maxTravelY + 2.5);
  const overOpacity = trained
    ? 0.22 + seededUnit(`${cell.date}:o`) * 0.24
    : 0.08 + seededUnit(`${cell.date}:o`) * 0.08;
  const overScale = trained
    ? 0.6 + seededUnit(`${cell.date}:s`) * 0.5
    : 0.85 + seededUnit(`${cell.date}:s`) * 0.2;

  const baseOpacity = trained
    ? // Heavier days are a touch more saturated, still clearly "red".
      0.82 + Math.min(0.18, (cell.sessions - 1) * 0.09)
    : 1;

  return (
    <View style={[styles.cell, cellStyle]}>
      {/* Anchored tile — a faint ground the size of the day, so a mark that
          rolls off-centre still reads as *this* day. Only drawn when the caller
          asks for the anchored look (the inline Lair chart); the full Chronicle
          keeps the original floating marks. */}
      {anchored ? (
        <View
          pointerEvents="none"
          style={[
            styles.tile,
            { width: w, height: h, opacity: trained ? 0.55 : 0.32 },
          ]}
        />
      ) : null}

      {trained ? (
        <>
          {/* Overprint: a smaller, offset ghost — the "bleed" into a neighbour. */}
          <View
            pointerEvents="none"
            style={[
              styles.mark,
              {
                backgroundColor: color,
                opacity: overOpacity,
                width: w * overScale,
                height: h * overScale,
                transform: [{ translateX: ox }, { translateY: oy }],
              },
            ]}
          />
          {/* Main solid stamp. */}
          <View
            pointerEvents="none"
            style={[
              styles.mark,
              {
                backgroundColor: color,
                opacity: baseOpacity,
                width: inkW,
                height: inkH,
                transform: [{ translateX: jx }, { translateY: jy }],
              },
            ]}
          />
        </>
      ) : (
        // Rest: a hollow outline, nudged a little so the field stays calm.
        <View
          pointerEvents="none"
          style={[
            styles.mark,
            {
              borderColor: color,
              borderWidth: 2,
              width: inkW,
              height: inkH,
              opacity: 0.8,
              transform: [{ translateX: jx }, { translateY: jy }],
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  // `flex-start` keeps weeks mode tight to the left; month mode is centred.
  grid: {
    flexDirection: 'row',
    gap: GAP,
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  gridCentered: { alignSelf: 'center' },
  col: { gap: GAP },
  cell: {
    // Size comes from the grid (inline), so it can differ by mode.
    // No border: the cell is an anchor box, the ink carries the mark.
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** Faint recessed ground the size of the day — anchors each stamp. */
  tile: {
    position: 'absolute',
    backgroundColor: colors.dungeonGrey,
    borderWidth: 1,
    borderColor: colors.voidBlack,
  },
  /**
   * Visible calendar cell (Lair inline). `dayCellBox` is the recessed day
   * outline; `dayCellLip` is the light catching the top inner edge; the fill /
   * rest frame sit inside.
   */
  dayCellBox: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(232,228,217,0.30)',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dayCellLip: {
    position: 'absolute',
    top: 1,
    left: 1,
    right: 1,
    height: 1,
    backgroundColor: 'rgba(232,228,217,0.14)',
  },
  dayCellEmpty: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(232,228,217,0.14)',
    backgroundColor: 'rgba(0,0,0,0.30)',
  },
  dayCellFill: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    bottom: 2,
  },
  dayCellRest: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 3,
    borderWidth: 2,
    opacity: 0.55,
  },
  mark: {
    position: 'absolute',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendSwatch: { width: 9, height: 9 },
});
