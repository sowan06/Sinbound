/**
 * CRT scanline overlay — spec §3 Effects.
 *
 * Implemented as a single tiled SVG pattern rather than hundreds of Views, so
 * the cost stays constant regardless of screen height. Non-interactive and
 * deliberately faint so text contrast is unaffected.
 */

import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

export function Scanlines({ opacity = 0.06 }: { opacity?: number }) {
  const { width, height } = useWindowDimensions();
  return (
    <Svg
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      width={width}
      height={height}
    >
      <Defs>
        <Pattern
          id="scan"
          x="0"
          y="0"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
        >
          <Rect x="0" y="0" width="4" height="1" fill="#000000" opacity={opacity} />
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#scan)" />
    </Svg>
  );
}
