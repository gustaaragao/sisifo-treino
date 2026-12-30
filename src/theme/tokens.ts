export const colors = {
  bg: '#0a0a0b',
  bgElevated: '#141416',
  bgSurface: '#1d1d21',
  bgSurfaceHover: '#27272c',
  bgInput: '#101012',
  border: '#2c2c31',
  borderStrong: '#42424a',

  text: '#f4f4f5',
  textMuted: '#a1a1aa',
  textSubtle: '#71717a',

  primary: '#d4d4d8',
  primaryHover: '#e4e4e7',
  primarySoft: 'rgba(212, 212, 216, 0.14)',
  primaryBorder: 'rgba(212, 212, 216, 0.42)',
  onPrimary: '#09090b',

  success: '#a1a1aa',
  successSoft: 'rgba(161, 161, 170, 0.16)',
  successBorder: 'rgba(212, 212, 216, 0.45)',

  accent: '#a1a1aa',
  accentSoft: 'rgba(161, 161, 170, 0.14)',
  accentBorder: 'rgba(161, 161, 170, 0.4)',

  gold: '#e4e4e7',
  goldSoft: 'rgba(228, 228, 231, 0.16)',
  goldBorder: 'rgba(228, 228, 231, 0.48)',

  warmup: '#fde68a',
  warmupSoft: 'rgba(250, 204, 21, 0.1)',
  warmupBorder: 'rgba(250, 204, 21, 0.45)',

  dropset: '#bfdbfe',
  dropsetSoft: 'rgba(96, 165, 250, 0.12)',
  dropsetBorder: 'rgba(96, 165, 250, 0.45)',

  danger: '#ef4444',
  dangerText: '#fca5a5',
  dangerSoft: 'rgba(239, 68, 68, 0.14)',
  dangerBorder: 'rgba(239, 68, 68, 0.40)',

  backdrop: 'rgba(4, 7, 12, 0.78)'
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  full: 999
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 24
} as const;

export const TOUCH_TARGET = 44;
export const NAV_HEIGHT = 64;

export const HEAT_COLORS = {
  0: { fill: '#202026', stroke: '#33333c' },
  1: { fill: '#45454e', stroke: '#60606b' },
  2: { fill: '#767682', stroke: '#9898a6' },
  3: { fill: '#b4b4be', stroke: '#d4d4dc' },
  4: { fill: '#f4f4f5', stroke: '#ffffff' }
} as const;
