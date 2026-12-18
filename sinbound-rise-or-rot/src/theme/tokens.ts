/**
 * SINBOUND: Rise Or Rot — Design Tokens
 *
 * Dark fantasy / pixel-art / metal aesthetic.
 * Palette and spacing derived from the project spec (§3 Design System).
 */

export const colors = {
  // ── Base surfaces ──────────────────────────────────────────────
  voidBlack: '#080808', // primary background
  dungeonGrey: '#121212', // surface / cards
  stoneGrey: '#1E1E1E', // elevated cards, inputs
  tombGrey: '#4A4A4A', // borders, dividers

  // ── Text ───────────────────────────────────────────────────────
  boneWhite: '#E8E4D9', // primary text
  ashGrey: '#8A8A8A', // secondary text

  // ── Accents ────────────────────────────────────────────────────
  bloodRed: '#DC2626', // PRs, intensity, primary action
  toxicGreen: '#84CC16', // success, gains, XP, protein
  voidPurple: '#A855F7', // quests, fat macro
  cyanRune: '#06B6D4', // info, rest, carbs
  rustOrange: '#EA580C', // calories, streaks
  sulfurYellow: '#FACC15', // fats, highlights
  hotPink: '#EC4899', // rare rewards

  // ── Semantic aliases ───────────────────────────────────────────
  background: '#080808',
  surface: '#121212',
  surfaceElevated: '#1E1E1E',
  border: '#4A4A4A',
  text: '#E8E4D9',
  textMuted: '#8A8A8A',
  primary: '#DC2626',
  success: '#84CC16',
  info: '#06B6D4',
  warning: '#EA580C',
  purple: '#A855F7',
  gold: '#FACC15',
  pink: '#EC4899',

  // ── Macros (semantic mapping from spec) ────────────────────────
  calories: '#EA580C',
  protein: '#84CC16',
  carbs: '#06B6D4',
  fats: '#FACC15',
} as const;

/**
 * Muscle group colours (spec §5).
 * Keyed to the seeded `muscle_groups.key` values.
 */
export const muscleColors: Record<string, string> = {
  chest: colors.bloodRed,
  back: colors.voidPurple,
  legs: colors.rustOrange,
  shoulders: colors.cyanRune,
  arms: colors.toxicGreen,
  core: colors.sulfurYellow,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  none: 0,
  sm: 2,
  md: 4,
  lg: 8,
  pill: 999,
} as const;

/**
 * Font family keys as registered in `src/app/_layout.tsx` via `useFonts`.
 * `pixel` is the smallest — reserve it for labels, never body copy.
 */
export const fonts = {
  /** New Rocker — headers, titles, level names */
  display: 'NewRocker',
  /** Press Start 2P — pixel UI labels, stat values, captions */
  pixel: 'PressStart2P',
  /** Inter — body copy, numbers */
  body: 'Inter',
  system: undefined as string | undefined,
} as const;

export const fontSize = {
  micro: 8,
  tiny: 10,
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 22,
  xxl: 28,
  display: 36,
} as const;

/** Elevation tiers expressed as border colours (pixel aesthetic). */
export const elevation = {
  flat: colors.tombGrey,
  raised: '#5A5A5A',
  accent: colors.bloodRed,
} as const;

/**
 * ── Grunge depth system ─────────────────────────────────────────────
 *
 * The earlier build read as "minimalist dark" because every surface was a flat
 * fill with a single hairline border. Real grunge/print/CRT interfaces get
 * their weight from three things instead:
 *
 *   1. HARD OFFSET SHADOWS — a solid, non-blurred block offset from the shape,
 *      like ink stamped slightly off-register. Never a soft blur.
 *   2. DOUBLE-STROKE BORDERS — a bright inner edge inside a dark outer edge,
 *      which reads as a beveled/etched plate rather than a flat outline.
 *   3. SURFACE GRADIENTS — a subtle top-to-bottom ramp so plates catch light.
 */

/** Absolute black used for stamped shadows — pure ink, never grey. */
export const inkShadow = '#000000';
/**
 * Body of a raised plate. Must sit clearly *above* `voidBlack` (#080808) or the
 * panel dissolves into the background — which is precisely what made the first
 * pass read as flat/minimal. `#151515` is a full ~8% luminance step up.
 */
export const plateBase = '#151515';
/** Darker body for recessed wells (progress tracks, inset strips). */
export const plateSunken = '#0A0A0A';
/** Lighter lip at the top of a plate — fakes a light source from above. */
export const plateHighlight = '#3A3A3A';

/** Hard, unblurred drop shadow — the "stamped ink" look. */
export function hardShadow(
  offset = 3,
  color: string = inkShadow,
  direction: 'down' | 'up' = 'down'
) {
  const y = direction === 'down' ? offset : -offset;
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: y },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: offset,
  };
}

/**
 * Two-stop vertical ramp for plate surfaces. The top stop is noticeably
 * lighter than the bottom so the plate catches an implied overhead light —
 * this is what sells the "physical object" read over a flat filled rectangle.
 */
export const surfaceRamp = {
  raised: ['#242424', '#131313'] as const,
  sunken: [plateSunken, '#101010'] as const,
};

/** Border widths — thicker than a generic app so the edges carry weight. */
export const border = {
  hair: 1,
  thin: 2,
  thick: 3,
  brutal: 4,
} as const;

export type ColorKey = keyof typeof colors;
