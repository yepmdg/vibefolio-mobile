/**
 * Vibefolio design tokens — matches the desktop redesign exactly.
 * Light, clean, white with near-black ink. Print-ledger tones, not neon.
 * The one dark element: ink-black "terminal" cards for AI output.
 */

export const colors = {
  // Surfaces
  bg: '#F7F8FA',
  card: '#FFFFFF',
  border: '#E5E8EE',

  // Ink
  ink: '#14171C',
  secondary: '#444B59',
  tertiary: '#7A8194',

  // Accents (print-ledger tones)
  accent: '#0A4DBF',
  positive: '#0E7B46',
  negative: '#C0392B',

  // Terminal (AI output) — the one dark element
  terminalBg: '#0F1115',
  terminalText: '#E7EAF2',
  terminalDim: '#8B93A7',
  terminalBorder: '#262B36',
  terminalAccent: '#6FA8FF',
} as const;

/**
 * Font families — loaded in app/_layout.tsx via @expo-google-fonts.
 * ALL numbers use mono (IBM Plex Mono). Body: IBM Plex Sans. Headings: Space Grotesk.
 */
export const fonts = {
  mono: 'IBMPlexMono_400Regular',
  monoMedium: 'IBMPlexMono_500Medium',
  monoSemi: 'IBMPlexMono_600SemiBold',
  sans: 'IBMPlexSans_400Regular',
  sansMedium: 'IBMPlexSans_500Medium',
  sansSemi: 'IBMPlexSans_600SemiBold',
  heading: 'SpaceGrotesk_500Medium',
  headingBold: 'SpaceGrotesk_700Bold',
} as const;

export const radius = {
  card: 10,
  pill: 999,
  small: 6,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Hairline borders + a tiny shadow — no heavy shadows anywhere. */
export const cardShadow = {
  shadowColor: '#14171C',
  shadowOpacity: 0.04,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
  elevation: 1,
} as const;

/** The recurring compliance line — shown on first launch, in the Advisor tab, and under every AI output. */
export const DISCLAIMER = 'Educational tool. Not financial advice.';
