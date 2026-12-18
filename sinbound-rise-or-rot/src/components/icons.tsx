/**
 * Icon set — inline SVG glyphs drawn to match the app's hard-edged, pixel-adjacent
 * language (square caps, chunky strokes, no rounded corners where avoidable).
 *
 * Why inline SVG and not a font or emoji:
 *   - The display face (Press Start 2P) does not include arrow/chevron glyphs, so
 *     text fallbacks render as invisible tofu — which is exactly the bug this
 *     module fixes (the old date stepper used "‹"/"›" as labels).
 *   - Emoji are forbidden as structural icons: they vary per platform and cannot
 *     be themed with our palette tokens.
 *
 * Every icon takes `color` and `size` so callers can theme with design tokens.
 * Icons that carry meaning must be given an accessible name by the *control*
 * that wraps them (see `IconButton`); the SVGs themselves are decorative.
 */

import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export interface IconProps {
  /** Accepts a React Native colour value — React Navigation passes its own. */
  color: string | import('react-native').ColorValue;
  size?: number;
  /** Decorative by default — pass a label at the control level instead. */
  strokeWidth?: number;
}

const DEFAULT_SIZE = 20;
const DEFAULT_STROKE = 2;

/** Chevron pointing left — previous / back. */
export function IconChevronLeft({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 4L7 12l8 8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </Svg>
  );
}

/** Chevron pointing right — next / forward. */
export function IconChevronRight({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 4l8 8-8 8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </Svg>
  );
}

/** Plus sign — add / create. */
export function IconPlus({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 5v14M5 12h14"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
      />
    </Svg>
  );
}

/** Cross — close / delete. */
export function IconClose({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M6 6l12 12M18 6L6 18"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
      />
    </Svg>
  );
}

/** Tick — confirm / complete. */
export function IconCheck({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 13l5 5L20 6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </Svg>
  );
}

/** Trash can — destructive removal. */
export function IconTrash({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6h16" stroke={color} strokeWidth={strokeWidth} strokeLinecap="square" />
      <Path
        d="M9 6V4h6v2M6 6l1 14h10l1-14"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="miter"
      />
    </Svg>
  );
}

/** Pencil — edit. */
export function IconEdit({
  color,
  size = DEFAULT_SIZE,
  strokeWidth = DEFAULT_STROKE,
}: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 20h4L20 8l-4-4L4 16v4z" stroke={color} strokeWidth={strokeWidth} strokeLinejoin="miter" />
      <Path d="M14 6l4 4" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/** Small filled square — a list bullet / register mark. */
export function IconBlock({ color, size = DEFAULT_SIZE }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="5" y="5" width="14" height="14" fill={color} />
    </Svg>
  );
}

/**
 * ── Bottom-navigation glyphs ────────────────────────────────────────────
 *
 * These live here (rather than inline in the tab layout) so every icon in the
 * app is drawn with the same stroke language: square caps, mitre joins, and a
 * chunky weight that survives downscaling to a 22px tab. Mixing round-capped
 * glyphs from one file with square-capped glyphs from another is exactly the
 * inconsistency the design checklist warns about.
 */

/** Lair — a battlement / keep. */
export function IconLair({ color, size = 22, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 21V9l3-2v3h3V7l3-2 3 2v3h3V7l3 2v12z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="miter"
      />
      <Rect x="10" y="14" width="4" height="7" stroke={color} strokeWidth={strokeWidth - 0.4} />
    </Svg>
  );
}

/** Raid — crossed axes. */
export function IconRaid({ color, size = 22, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 4l6 6M19 4l-6 6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
      />
      <Path
        d="M5 4h4v4M19 4h-4v4"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="miter"
      />
      <Path
        d="M9 11l-4 9M15 11l4 9"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
      />
    </Svg>
  );
}

/** Feast — a haunch on a bone. */
export function IconFeast({ color, size = 22, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14 4a4 4 0 00-4 4c0 1.5-1 2-2 3s-2 2-2 4a5 5 0 005 5c2 0 3-1 4-2s1.5-2 3-2a4 4 0 004-4"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="square"
      />
      <Circle cx="17" cy="7" r="3" stroke={color} strokeWidth={strokeWidth} />
    </Svg>
  );
}

/** Grimoire — an open tome. */
export function IconGrimoire({ color, size = 22, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 6C10 4.5 7 4 4 4.5v13C7 17 10 17.5 12 19c2-1.5 5-2 8-2.5v-13C17 3.5 14 4 12 6z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="miter"
      />
      <Path d="M12 6v13" stroke={color} strokeWidth={strokeWidth - 0.4} />
    </Svg>
  );
}

/** Avatar — a skull. */
export function IconAvatar({ color, size = 22, strokeWidth = 2 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3a7 7 0 00-7 7c0 2 .8 3.3 1.8 4.3V19h10.4v-4.7c1-1 1.8-2.3 1.8-4.3a7 7 0 00-7-7z"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="miter"
      />
      <Circle cx="9.5" cy="10.5" r="1.6" fill={color} />
      <Circle cx="14.5" cy="10.5" r="1.6" fill={color} />
      <Path d="M11 15.5h2" stroke={color} strokeWidth={strokeWidth - 0.4} strokeLinecap="square" />
    </Svg>
  );
}
