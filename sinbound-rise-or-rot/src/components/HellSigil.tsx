/**
 * HellSigil — the SINBOUND brand mark: an inverted pentagram bound in a plush
 * iron ring, with a small horned imp grinning from its centre.
 *
 * "Soft satanic, cute games" — the occult geometry stays (that is the brand's
 * spine) but the treatment is toy-like: rounded joins, rose-red rather than
 * arterial blood, a candy-plum glow, and a chibi face with glossy eyes and
 * blush. It reads as a cozy-horror mascot, not a heavy metal album cover.
 *
 * Drawn as vector paths (react-native-svg) rather than a raster, so it stays
 * crisp at any size and can be driven by animation (the splash pulses its
 * glow). Same geometry as the raster launcher icon / native splash assets.
 */

import React from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';

/** The mark's own viewBox (square). */
const VB = 512;

export interface HellSigilProps {
  /** Rendered size in px (square). */
  size: number;
  /** Force a single colour silhouette (for stamps). Overrides palette. */
  mono?: string;
  /** Extra transparency for the whole mark. */
  opacity?: number;
}

export function HellSigil({ size, mono, opacity = 1 }: HellSigilProps) {
  const uid = mono ? 'm' : 'c';
  const ring = mono ?? `url(#ring-${uid})`;
  const star = mono ?? `url(#cute-${uid})`;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${VB} ${VB}`} opacity={opacity}>
      <Defs>
        <LinearGradient id={`ring-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#D8C6D2" />
          <Stop offset="0.5" stopColor="#8A7A86" />
          <Stop offset="1" stopColor="#3A3038" />
        </LinearGradient>
        <LinearGradient id={`cute-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FF7A8A" />
          <Stop offset="0.55" stopColor="#E8175D" />
          <Stop offset="1" stopColor="#A81048" />
        </LinearGradient>
        <RadialGradient id={`glow-${uid}`} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#E8175D" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#E8175D" stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Plush ring. */}
      {mono ? null : <Circle cx={256} cy={250} r={196} fill="#120A10" opacity={0.7} />}
      <Circle cx={256} cy={250} r={196} fill="none" stroke="#120A10" strokeWidth={40} />
      <Circle cx={256} cy={250} r={196} fill="none" stroke={ring} strokeWidth={30} strokeLinecap="round" />
      {mono ? null : (
        <Circle cx={256} cy={250} r={196} fill="none" stroke="#E8B8D0" strokeWidth={4} opacity={0.35} />
      )}

      {/* Soft candy glow behind the star. */}
      {mono ? null : <Circle cx={256} cy={250} r={140} fill={`url(#glow-${uid})`} />}

      {/* Round-joined pentagram, rose red. */}
      <Polygon
        points="256,400 155,110 402,295 110,295 357,110"
        fill="none"
        stroke={star}
        strokeWidth={34}
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* ── The imp ──────────────────────────────────────────────── */}
      <G>
        {/* Horns (outer shell + inner ear). */}
        <Path
          d="M222 208 C 212 186, 214 168, 226 156 C 230 172, 236 184, 244 194 Z"
          fill={mono ?? '#FFB8C6'}
        />
        <Path
          d="M290 208 C 300 186, 298 168, 286 156 C 282 172, 276 184, 268 194 Z"
          fill={mono ?? '#FFB8C6'}
        />
        {mono ? null : (
          <>
            <Path d="M222 208 C 214 190, 216 176, 226 166 C 229 178, 234 188, 241 196 Z" fill="#F04A70" />
            <Path d="M290 208 C 298 190, 296 176, 286 166 C 283 178, 278 188, 271 196 Z" fill="#F04A70" />
          </>
        )}

        {/* Face. */}
        <Ellipse cx={256} cy={232} rx={54} ry={48} fill={mono ?? '#FFD9E2'} />
        {mono ? null : <Ellipse cx={256} cy={234} rx={50} ry={44} fill="#FFE8EE" />}

        {/* Glossy eyes. */}
        <Ellipse cx={238} cy={228} rx={10} ry={13} fill={mono ?? '#1A0A12'} />
        <Ellipse cx={274} cy={228} rx={10} ry={13} fill={mono ?? '#1A0A12'} />
        {mono ? null : (
          <>
            <Circle cx={235} cy={223} r={4} fill="#FFFFFF" />
            <Circle cx={271} cy={223} r={4} fill="#FFFFFF" />
            <Circle cx={241} cy={233} r={2} fill="#FFFFFF" opacity={0.8} />
            <Circle cx={277} cy={233} r={2} fill="#FFFFFF" opacity={0.8} />
            {/* Blush. */}
            <Ellipse cx={218} cy={246} rx={11} ry={7} fill="#FF9AB2" opacity={0.7} />
            <Ellipse cx={294} cy={246} rx={11} ry={7} fill="#FF9AB2" opacity={0.7} />
          </>
        )}

        {/* Smile + one little fang. */}
        <Path
          d="M242 254 C 250 264, 262 264, 270 254"
          fill="none"
          stroke={mono ?? '#8A1030'}
          strokeWidth={4}
          strokeLinecap="round"
        />
        {mono ? null : <Path d="M250 258 L 254 266 L 258 258 Z" fill="#FFFFFF" />}
      </G>
    </Svg>
  );
}
