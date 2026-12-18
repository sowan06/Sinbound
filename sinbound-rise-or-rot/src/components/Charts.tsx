/**
 * Lightweight SVG charts.
 *
 * These are hand-rolled rather than pulled from a charting library: the app
 * needs three chart shapes, and a dependency would ship far more than that.
 * Doing it locally also keeps the pixel aesthetic exact.
 *
 * Accessibility: charts are decorative summaries. Every caller pairs a chart
 * with a textual summary (latest value, delta, range) so the information is
 * available without reading the graphic.
 */

import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  G,
  Line,
  Polyline,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { colors, fonts, spacing } from '../theme/tokens';
import { AppText } from './AppText';

export interface Series {
  color: string;
  points: { x: number; y: number }[];
  label?: string;
  dashed?: boolean;
}

const CHART_HEIGHT = 180;
const PAD_LEFT = 38;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 26;

/**
 * Multi-series line chart with axes. Series can be distinguished by dash
 * pattern as well as colour, so it does not rely on hue alone.
 */
export function LineChart({
  series,
  width,
  height = CHART_HEIGHT,
  yUnit = '',
  target,
  emptyMessage = 'Not enough data yet.',
  compact = false,
}: {
  series: Series[];
  width: number;
  height?: number;
  yUnit?: string;
  /** Optional horizontal reference line (e.g. a calorie target). */
  target?: number;
  emptyMessage?: string;
  /**
   * Compact mode for inline/chart-on-tab use: drops the y-axis number column
   * and thins the gridlines, reclaiming horizontal space for the plot. The
   * data is unchanged — only the chrome is reduced.
   */
  compact?: boolean;
}) {
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) {
    return (
      <View style={[styles.empty, { height: compact ? 44 : height }]}>
        <AppText variant="bodyMuted" center>
          {emptyMessage}
        </AppText>
      </View>
    );
  }

  const pad = compact
    ? { left: 6, right: 6, top: 6, bottom: 6 }
    : { left: PAD_LEFT, right: PAD_RIGHT, top: PAD_TOP, bottom: PAD_BOTTOM };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y).concat(target !== undefined ? [target] : []);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);

  // Pad the y domain so the line never touches the frame.
  const span = Math.max(1, rawMaxY - rawMinY);
  const minY = rawMinY - span * 0.1;
  const maxY = rawMaxY + span * 0.1;

  const sx = (x: number) =>
    pad.left + (maxX === minX ? innerW / 2 : ((x - minX) / (maxX - minX)) * innerW);
  const sy = (y: number) => pad.top + innerH - ((y - minY) / (maxY - minY)) * innerH;

  // Four horizontal gridlines with value labels — hidden entirely when compact,
  // where the axis column would crowd the plot.
  const ticks = 4;
  const tickValues = Array.from({ length: ticks + 1 }, (_, i) => minY + ((maxY - minY) * i) / ticks);

  return (
    <View>
      <Svg width={width} height={height}>
        {/* Grid + y-axis labels */}
        {!compact ? (
          <G>
            {tickValues.map((tv, i) => {
              const y = sy(tv);
              return (
                <G key={i}>
                  <Line
                    x1={pad.left}
                    y1={y}
                    x2={width - pad.right}
                    y2={y}
                    stroke={colors.stoneGrey}
                    strokeWidth={1}
                  />
                  <SvgText
                    x={pad.left - 6}
                    y={y + 3}
                    fill={colors.ashGrey}
                    fontSize={9}
                    fontFamily={fonts.body}
                    textAnchor="end"
                  >
                    {Math.round(tv)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ) : null}

        {/* Target reference line */}
        {target !== undefined ? (
          <Line
            x1={pad.left}
            y1={sy(target)}
            x2={width - pad.right}
            y2={sy(target)}
            stroke={colors.rustOrange}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        ) : null}

        {/* Series */}
        {series.map((s, idx) => {
          if (s.points.length === 0) return null;
          const pts = s.points.map((p) => `${sx(p.x)},${sy(p.y)}`).join(' ');
          return (
            <G key={idx}>
              <Polyline
                points={pts}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* Mark the final point so the latest value is obvious. */}
              {s.points.length > 0 ? (
                <Circle
                  cx={sx(s.points[s.points.length - 1].x)}
                  cy={sy(s.points[s.points.length - 1].y)}
                  r={3}
                  fill={s.color}
                />
              ) : null}
            </G>
          );
        })}

        {/* Baseline — kept in compact mode, it anchors the plot. */}
        <Line
          x1={pad.left}
          y1={height - pad.bottom}
          x2={width - pad.right}
          y2={height - pad.bottom}
          stroke={colors.tombGrey}
          strokeWidth={1}
        />
        {/* Axis captions are chrome — dropped when compact. */}
        {!compact ? (
          <>
            <SvgText
              x={pad.left}
              y={height - pad.bottom + 16}
              fill={colors.ashGrey}
              fontSize={9}
              fontFamily={fonts.body}
              textAnchor="start"
            >
              older
            </SvgText>
            <SvgText
              x={width - pad.right}
              y={height - pad.bottom + 16}
              fill={colors.ashGrey}
              fontSize={9}
              fontFamily={fonts.body}
              textAnchor="end"
            >
              {yUnit ? `latest (${yUnit})` : 'latest'}
            </SvgText>
          </>
        ) : null}
      </Svg>

      {/* Legend — text labels as well as colour. */}
      {series.filter((s) => s.label).length > 0 ? (
        <View style={styles.legend}>
          {series
            .filter((s) => s.label)
            .map((s) => (
              <View key={s.label} style={styles.legendItem}>
                <View
                  style={[
                    styles.legendSwatch,
                    { backgroundColor: s.color },
                    s.dashed ? styles.legendDashed : null,
                  ]}
                />
                <AppText variant="caption">{s.label}</AppText>
              </View>
            ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Vertical bar chart for daily values (calories, macros).
 * `highlight` marks the most recent bar.
 */
export function BarChart({
  data,
  width,
  height = 180,
  color = colors.rustOrange,
  target,
  emptyMessage = 'No entries yet.',
  compact = false,
}: {
  data: { label: string; value: number }[];
  width: number;
  height?: number;
  color?: string;
  target?: number;
  emptyMessage?: string;
  /** Compact mode for inline use: drops the y-axis column and gridlines. */
  compact?: boolean;
}) {
  if (data.length === 0) {
    return (
      <View style={[styles.empty, { height: compact ? 44 : height }]}>
        <AppText variant="bodyMuted" center>
          {emptyMessage}
        </AppText>
      </View>
    );
  }

  const pad = compact
    ? { left: 4, right: 4, top: 6, bottom: 6 }
    : { left: PAD_LEFT, right: PAD_RIGHT, top: PAD_TOP, bottom: PAD_BOTTOM };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(...data.map((d) => d.value), target ?? 0, 1);
  const barSlot = innerW / data.length;
  const barW = Math.max(3, Math.min(18, barSlot - 3));

  return (
    <Svg width={width} height={height}>
      {/* Gridlines + y-axis column — chrome, dropped when compact. */}
      {!compact
        ? [0, 0.25, 0.5, 0.75, 1].map((f, i) => {
            const y = pad.top + innerH * (1 - f);
            return (
              <G key={i}>
                <Line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke={colors.stoneGrey}
                  strokeWidth={1}
                />
                <SvgText
                  x={pad.left - 6}
                  y={y + 3}
                  fill={colors.ashGrey}
                  fontSize={9}
                  fontFamily={fonts.body}
                  textAnchor="end"
                >
                  {Math.round(max * f)}
                </SvgText>
              </G>
            );
          })
        : null}

      {target !== undefined ? (
        <Line
          x1={pad.left}
          y1={pad.top + innerH * (1 - target / max)}
          x2={width - pad.right}
          y2={pad.top + innerH * (1 - target / max)}
          stroke={colors.toxicGreen}
          strokeWidth={1}
          strokeDasharray="4 3"
        />
      ) : null}

      {data.map((d, i) => {
        const h = (d.value / max) * innerH;
        const x = pad.left + i * barSlot + (barSlot - barW) / 2;
        const y = pad.top + innerH - h;
        const isLast = i === data.length - 1;
        return (
          <Rect
            key={i}
            x={x}
            y={y}
            width={barW}
            height={Math.max(1, h)}
            fill={color}
            opacity={isLast ? 1 : 0.6}
          />
        );
      })}

      <Line
        x1={pad.left}
        y1={height - pad.bottom}
        x2={width - pad.right}
        y2={height - pad.bottom}
        stroke={colors.tombGrey}
        strokeWidth={1}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  legendSwatch: { width: 12, height: 3 },
  legendDashed: { opacity: 0.6 },
});
