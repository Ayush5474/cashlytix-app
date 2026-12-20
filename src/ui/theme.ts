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

const light: Palette = {
  bg: '#F5F7F8',
  surface: '#FFFFFF',
  track: '#E6EAEE',
  text: '#0F172A',
  muted: '#64748B',
  faint: '#94A3B8',
  border: '#E8ECEF',
  primary: '#0F766E',
  onPrimary: '#FFFFFF',
  primarySoft: '#D5F3EF',
  accent: '#14B8A6',
  indigo: '#6366F1',
  indigoText: '#4F46E5',
  glass: 'rgba(255,255,255,0.86)',
  glassBorder: 'rgba(15,23,42,0.08)',
  cardShadow: '0 8px 24px rgba(15,23,42,0.06)',
  glow: 'rgba(20,184,166,0.10)',
  income: '#047857',
  expense: '#DC2626',
  warn: '#B45309',
  need: '#0F766E',
  want: '#D97706',
  saved: '#4F46E5',
  overlay: 'rgba(15,23,42,0.45)',
};

const dark: Palette = {
  bg: '#0A0E13',
  surface: '#121821',
  track: '#1C2431',
  text: '#F1F5F9',
  muted: '#94A3B8',
  faint: '#64748B',
  border: 'rgba(255,255,255,0.06)',
  primary: '#2DD4BF',
  onPrimary: '#04201C',
  primarySoft: 'rgba(45,212,191,0.14)',
  accent: '#2DD4BF',
  indigo: '#818CF8',
  indigoText: '#818CF8',
  glass: 'rgba(255,255,255,0.04)',
  glassBorder: 'rgba(255,255,255,0.08)',
  cardShadow: 'none',
  glow: 'rgba(45,212,191,0.5)',
  income: '#34D399',
  expense: '#F87171',
  warn: '#FBBF24',
  need: '#2DD4BF',
  want: '#FBBF24',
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
export const SLICE_COLORS = ['#14B8A6', '#6366F1', '#F59E0B', '#EC4899', '#0EA5E9', '#84CC16', '#F97316', '#8B5CF6', '#64748B'];

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 10, md: 14, lg: 24, chip: 18, pill: 999 };
