import { useColorScheme } from 'react-native';

import type { CategoryGroup } from '@/domain/types';
import { useStore } from '@/store/useStore';

export interface Palette {
  bg: string;
  /** Card and input fill. */
  surface: string;
  /** Slightly stronger fill for pressed states and tracks. */
  track: string;
  text: string;
  muted: string;
  faint: string;
  border: string;
  /** Teal for text, buttons and active states. Passes contrast on its own background in both modes. */
  primary: string;
  onPrimary: string;
  primarySoft: string;
  /** Brighter teal for chart strokes, fills and glows (not for small text). */
  accent: string;
  /** Secondary accent. */
  indigo: string;
  indigoText: string;
  /** Frosted card fill and its border (dark mode glass). */
  glass: string;
  glassBorder: string;
  /** Card elevation: a soft shadow in light mode, a hairline in dark. */
  cardShadow: string;
  /** Teal glow behind the hero and on the FAB. */
  glow: string;
  income: string;
  expense: string;
  warn: string;
  need: string;
  want: string;
  saved: string;
  overlay: string;
}

// Colours mirror the website (website/style.css) so the app and the site look like one product.
const light: Palette = {
  bg: '#FAFBFA',
  surface: '#FFFFFF',
  track: '#F0F4F2',
  text: '#0E1A14',
  muted: '#56695E',
  faint: '#7F9187',
  border: '#E1E8E4',
  primary: '#168A4A',
  onPrimary: '#FFFFFF',
  primarySoft: '#DDF1E5',
  accent: '#168A4A',
  indigo: '#6366F1',
  indigoText: '#4F46E5',
  glass: 'rgba(255,255,255,0.86)',
  glassBorder: 'rgba(14,26,20,0.08)',
  cardShadow: '0 8px 24px rgba(14,26,20,0.05)',
  glow: 'rgba(22,138,74,0.10)',
  income: '#168A4A',
  expense: '#DC2626',
  warn: '#C98A00',
  need: '#168A4A',
  want: '#C98A00',
  saved: '#4F46E5',
  overlay: 'rgba(14,26,20,0.45)',
};

const dark: Palette = {
  bg: '#0B100E',
  surface: '#111815',
  track: '#18221D',
  text: '#EAF2EE',
  muted: '#8FA398',
  faint: '#67796F',
  border: '#24322B',
  primary: '#34C77B',
  onPrimary: '#052012',
  primarySoft: 'rgba(52,199,123,0.14)',
  accent: '#34C77B',
  indigo: '#818CF8',
  indigoText: '#818CF8',
  glass: 'rgba(255,255,255,0.04)',
  glassBorder: 'rgba(255,255,255,0.08)',
  cardShadow: 'none',
  glow: 'rgba(52,199,123,0.45)',
  income: '#34C77B',
  expense: '#F87171',
  warn: '#F2B63D',
  need: '#34C77B',
  want: '#F2B63D',
  saved: '#818CF8',
  overlay: 'rgba(0,0,0,0.6)',
};

export interface Theme extends Palette {
  isDark: boolean;
}

export function useTheme(): Theme {
  const mode = useStore((s) => s.settings.theme);
  const system = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  return { ...(isDark ? dark : light), isDark };
}

export const groupColor = (t: Palette, g: CategoryGroup) => (g === 'need' ? t.need : g === 'want' ? t.want : t.saved);

/** Distinct slice colours for the donut, assigned by rank. */
export const SLICE_COLORS = ['#34C77B', '#6366F1', '#F59E0B', '#EC4899', '#0EA5E9', '#84CC16', '#F97316', '#8B5CF6', '#64748B'];

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 14, lg: 24, chip: 18, pill: 999 };
