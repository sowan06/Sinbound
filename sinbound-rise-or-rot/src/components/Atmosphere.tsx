/**
 * Atmosphere — the PS2-era / VHS / halftone layer that sits *above* the
 * background but *below* all content.
 *
 * Why it exists: the earlier build read as "minimalist dark" because surfaces
 * were flat fills with no material. The references (spec examples 1–3, and the
 * PS2-horror set 12–14) share a handful of properties this layer restores:
 *
 *   1. GRAIN        — analog film/VHS noise, so no surface reads as clean fill.
 *   2. SCANLINES    — horizontal CRT interlace, the signature of a dying screen.
 *   3. CHROMA SPLIT  — a faint lateral colour fringing (magenta hug on one side,
 *                      cyan on the other) like a composite cable gone bad; the
 *                      dominant look in ex.12/ex.14.
 *   4. TRACKING      — a couple of dark horizontal bands drifting down the tube,
 *                      as if the tape is losing alignment (ex.12).
 *   5. HALFTONE      — a sparse dot screen over the whole plate, the newsprint
 *                      ink of ex.13, which is what stops flat fills reading flat.
 *   6. VIGNETTE      — darkened corners, which focus the eye and imply a tube.
 *
 * Critical constraint (per the design research): texture must never sit on top
 * of text or reduce its contrast. This layer is therefore:
 *   - `pointerEvents="none"` so it can never intercept a tap,
 *   - rendered at very low opacity,
 *   - placed *under* the scroll content in `Screen`, not over it.
 *
 * Everything is a single tiled SVG pattern, so cost is constant regardless of
 * screen height (no per-row Views).
 */

import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, {
  Defs,
  G,
  LinearGradient,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

/** Deterministic pseudo-random so the grain doesn't shimmer between renders. */
function mulberry32(seed: number) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A single tile of static noise. 128×128 is large enough that the repeat is not
 * obvious at phone scale, and small enough to stay cheap.
 *
 * A small fraction of the specks are tinted — a sickly yellow-green, the way
 * VHS luma noise skews — rather than all being neutral grey. That tint is what
 * gives the grain its "dying tape" character instead of looking like clean film.
 */
function useGrainTile(size = 128, density = 0.16) {
  return useMemo(() => {
    // Fixed seed keeps the grain pattern stable across re-renders and reloads.
    const rand = mulberry32(0x51b00d);
    const dots: { x: number; y: number; o: number; tone: 'dark' | 'light' | 'sick' }[] = [];
    const count = Math.floor(size * size * density);
    for (let i = 0; i < count; i += 1) {
      const r = rand();
      dots.push({
        x: Math.round(rand() * size),
        y: Math.round(rand() * size),
        o: 0.25 + rand() * 0.75,
        // ~1 in 6 specks is the yellow-green VHS skew; the rest alternate
        // dark/light so the noise has contrast in both directions.
        tone: r > 0.83 ? 'sick' : r > 0.42 ? 'light' : 'dark',
      });
    }
    return dots;
  }, [size, density]);
}

export interface AtmosphereProps {
  /** Overall strength of the effect. 0 disables. */
  intensity?: number;
  grain?: boolean;
  scanlines?: boolean;
  vignette?: boolean;
  /** Faint lateral colour fringing — the composite-video look. */
  chroma?: boolean;
  /** Horizontal tape-tracking bands. */
  tracking?: boolean;
  /** Newsprint dot screen over the whole plate. */
  halftone?: boolean;
}

export function Atmosphere({
  intensity = 1,
  grain = true,
  scanlines = true,
  vignette = true,
  chroma = true,
  tracking = true,
  halftone = true,
}: AtmosphereProps) {
  const { width, height } = useWindowDimensions();
  const dots = useGrainTile();

  if (intensity <= 0) return null;

  return (
    <>
      {/* ── Halftone: a sparse dot screen over everything, the newsprint ink ──
          Drawn first so the grain/scanlines sit over it. Two dot sizes at a
          6px pitch read as a printed screen rather than a grid. */}
      {halftone ? (
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height}>
          <Defs>
            <Pattern id="sb-halftone" x="0" y="0" width="6" height="6" patternUnits="userSpaceOnUse">
              <Rect x="1" y="1" width="1" height="1" fill="#000000" opacity={0.3 * intensity} />
              <Rect x="4" y="4" width="1" height="1" fill="#000000" opacity={0.18 * intensity} />
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sb-halftone)" />
        </Svg>
      ) : null}

      {/* ── Grain: tiled static noise, the "film" of the analog look ──
          Density is deliberately low and the tint is mid-grey rather than
          bone-white: bright grain was visibly reducing text contrast. */}
      {grain ? (
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={height}
        >
          <Defs>
            <Pattern
              id="sb-grain"
              x="0"
              y="0"
              width="128"
              height="128"
              patternUnits="userSpaceOnUse"
            >
              {dots.map((d, i) => (
                <Rect
                  key={i}
                  x={d.x}
                  y={d.y}
                  width="1"
                  height="1"
                  fill={d.tone === 'sick' ? '#8A9A3C' : d.tone === 'light' ? '#9A968C' : '#000000'}
                  opacity={(d.tone === 'sick' ? 0.2 : 0.16) * intensity}
                />
              ))}
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sb-grain)" />
        </Svg>
      ) : null}

      {/* ── Scanlines: 3px CRT interlace, deliberately faint ── */}
      {scanlines ? (
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={height}
        >
          <Defs>
            <Pattern
              id="sb-scan"
              x="0"
              y="0"
              width="4"
              height="4"
              patternUnits="userSpaceOnUse"
            >
              {/* Darken one row in four — the phosphor gap. */}
              <Rect
                x="0"
                y="0"
                width="4"
                height="1"
                fill="#000000"
                opacity={0.22 * intensity}
              />
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sb-scan)" />
        </Svg>
      ) : null}

      {/* ── Chroma split: a magenta/cyan fringing down the sides ──
          Two 1px vertical gradients hugging the left and right edges, at very
          low alpha. It reads as a composite-video chroma offset without
          tinting the middle of the screen where the text lives. */}
      {chroma ? (
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height}>
          <Defs>
            <LinearGradient id="sb-chroma-l" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#E838B0" stopOpacity={0.14 * intensity} />
              <Stop offset="1" stopColor="#E838B0" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="sb-chroma-r" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#22D3EE" stopOpacity="0" />
              <Stop offset="1" stopColor="#22D3EE" stopOpacity={0.14 * intensity} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width={Math.max(18, width * 0.06)} height="100%" fill="url(#sb-chroma-l)" />
          <Rect
            x={width - Math.max(18, width * 0.06)}
            y="0"
            width={Math.max(18, width * 0.06)}
            height="100%"
            fill="url(#sb-chroma-r)"
          />
        </Svg>
      ) : null}

      {/* ── Tracking: a couple of dark bands, as if the tape is losing lock ──
          Very low alpha and large, so they read as a drifting shadow over the
          tube rather than a UI element. */}
      {tracking ? (
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width={width} height={height}>
          <G opacity={0.5 * intensity}>
            <Rect x="0" y={height * 0.28} width={width} height={10} fill="#000000" opacity={0.12} />
            <Rect x="0" y={height * 0.62} width={width} height={22} fill="#000000" opacity={0.08} />
          </G>
        </Svg>
      ) : null}

      {/* ── Vignette: darkens corners, implies a curved tube ── */}
      {vignette ? (
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={width}
          height={height}
        >
          <Defs>
            <RadialGradient id="sb-vig" cx="50%" cy="46%" rx="80%" ry="74%">
              <Stop offset="60%" stopColor="#000000" stopOpacity="0" />
              <Stop
                offset="100%"
                stopColor="#000000"
                stopOpacity={0.45 * intensity}
              />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#sb-vig)" />
        </Svg>
      ) : null}
    </>
  );
}
