/**
 * PixelSigil — a deterministic pixel-art crest generated from a string.
 *
 * The Lair's character profile (refs example9–11) needs a framed portrait, but
 * SINBOUND ships no raster art and the profile has no avatar field. Rather than
 * a placeholder silhouette, we *generate* a unique crest from the character's
 * name: an identicon-style mirrored block sigil in the app's blood/iron palette.
 *
 * Properties that matter:
 *   - DETERMINISTIC — the same name always yields the same sigil, on every
 *     device and every launch. Seeded hashing, never Math.random().
 *   - MIRRORED — left half is reflected to the right, which is what makes a
 *     random block grid read as a deliberate heraldic sigil rather than noise.
 *   - VECTOR — drawn as one SVG path of unit squares, so it scales to any frame
 *     size with hard edges and costs nothing.
 *   - ACCESSIBLE — decorative; the frame's label carries the meaning, so the
 *     sigil itself is hidden from screen readers by its parent.
 */

import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '../theme/tokens';

interface PixelSigilProps {
  /** Seed string — the character name. */
  seed: string;
  /** Rendered size in px (square). */
  size?: number;
  /** Grid resolution per side. 7 keeps blocks chunky and legible when small. */
  grid?: number;
  color?: string;
  /** Optional secondary colour for a sparse accent layer. */
  accent?: string;
}

/** Deterministic 0..1 from a string, FNV-1a then a final avalanche mix. */
function hashUnit(key: string, salt: string): number {
  let h = 2166136261;
  const s = `${key}#${salt}`;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}

export function PixelSigil({
  seed,
  size = 96,
  grid = 7,
  color = colors.bloodRed,
  accent = colors.rustOrange,
}: PixelSigilProps) {
  const { path, accentPath } = useMemo(() => {
    const cell = 1; // work in grid units; the SVG viewBox scales it
    const half = Math.ceil(grid / 2);
    let d = '';
    let ad = '';
    for (let y = 0; y < grid; y += 1) {
      for (let x = 0; x < half; x += 1) {
        const v = hashUnit(seed, `${x},${y}`);
        // ~47% fill: dense enough to read as a crest, sparse enough to have
        // negative space. The vertical centre column is biased solid so the
        // sigil has a spine and never looks broken.
        const on = x === half - 1 ? v > 0.28 : v > 0.53;
        if (!on) continue;
        const squares = x === half - 1 ? [x] : [x, grid - 1 - x];
        for (const sx of squares) {
          const seg = `M${sx * cell} ${y * cell}h${cell}v${cell}h${-cell}z`;
          // A sparse accent layer on a separate hash gives two-tone depth.
          if (hashUnit(seed, `a${x},${y}`) > 0.82) ad += seg;
          else d += seg;
        }
      }
    }
    return { path: d, accentPath: ad };
  }, [seed, grid]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`}>
      <Rect x={0} y={0} width={grid} height={grid} fill={colors.voidBlack} />
      <Path d={path} fill={color} />
      {accentPath ? <Path d={accentPath} fill={accent} /> : null}
    </Svg>
  );
}
