// D-Metro design tokens. The palette borrows the MRT-6 green and the red of the train livery,
// set against calm neutrals. Dark mode is designed separately, not inverted.

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, xxxl: 40 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  elevated: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  primary: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  line6: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  shadow: string;
  cardGradient: [string, string];
  mapStyle: 'light' | 'dark';
}

export const light: Palette = {
  bg: '#F4F6F5',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF2F0',
  elevated: '#FFFFFF',
  border: '#E2E8E5',
  text: '#0E1A16',
  textMuted: '#55635E',
  textFaint: '#8A9692',
  primary: '#00704A',
  primaryPressed: '#005A3B',
  primarySoft: '#E3F3EC',
  onPrimary: '#FFFFFF',
  accent: '#D7263D',
  accentSoft: '#FCE8EB',
  line6: '#006747',
  success: '#1E8E5A',
  successSoft: '#E3F5EC',
  warning: '#B26B00',
  warningSoft: '#FFF3DC',
  danger: '#C62828',
  dangerSoft: '#FDE7E7',
  info: '#2B5FD9',
  infoSoft: '#E6EDFC',
  shadow: 'rgba(14, 26, 22, 0.08)',
  cardGradient: ['#00704A', '#0B3D2E'],
  mapStyle: 'light',
};

export const dark: Palette = {
  bg: '#0B1311',
  surface: '#121C19',
  surfaceAlt: '#18241F',
  elevated: '#1C2925',
  border: '#24332E',
  text: '#EAF1EE',
  textMuted: '#A3B2AC',
  textFaint: '#6E7D77',
  primary: '#2FBF85',
  primaryPressed: '#26A673',
  primarySoft: '#123327',
  onPrimary: '#04140D',
  accent: '#FF5A6E',
  accentSoft: '#3A1A20',
  line6: '#2FBF85',
  success: '#43C987',
  successSoft: '#123327',
  warning: '#F0B450',
  warningSoft: '#3A2C12',
  danger: '#FF6B6B',
  dangerSoft: '#3D1818',
  info: '#7EA2FF',
  infoSoft: '#18233F',
  shadow: 'rgba(0, 0, 0, 0.4)',
  cardGradient: ['#0F5A3E', '#08241B'],
  mapStyle: 'dark',
};

/** Font family names registered in app/_layout.tsx. Bangla text always uses Noto Sans Bengali. */
export const fonts = {
  en: { regular: 'Inter_400Regular', medium: 'Inter_500Medium', semibold: 'Inter_600SemiBold', bold: 'Inter_700Bold' },
  bn: {
    regular: 'NotoSansBengali_400Regular',
    medium: 'NotoSansBengali_500Medium',
    semibold: 'NotoSansBengali_600SemiBold',
    bold: 'NotoSansBengali_700Bold',
  },
} as const;

export const typeScale = {
  display: { size: 30, line: 36, weight: 'bold' as const },
  title: { size: 22, line: 28, weight: 'bold' as const },
  headline: { size: 18, line: 24, weight: 'semibold' as const },
  body: { size: 15, line: 22, weight: 'regular' as const },
  bodyStrong: { size: 15, line: 22, weight: 'semibold' as const },
  callout: { size: 14, line: 20, weight: 'medium' as const },
  caption: { size: 12, line: 16, weight: 'medium' as const },
  micro: { size: 11, line: 14, weight: 'semibold' as const },
};
export type TypeVariant = keyof typeof typeScale;
