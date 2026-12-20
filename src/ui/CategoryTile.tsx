import {
  Bus, ClapperboardIcon, Coffee, Dumbbell, EllipsisIcon, Fuel, GraduationCap, Gift, HeartPulse, House, Plane, Receipt,
  ShoppingBag, ShoppingBasket, Smartphone, Target, TrendingUp, Utensils,
} from 'lucide-react-native';
import type { ComponentType } from 'react';
import { View } from 'react-native';

import { categoryStyle } from '@/domain/categoryStyle';
import type { Category, CategoryColorKey, CategoryIconKey } from '@/domain/types';
import { useTheme } from '@/ui/theme';

type IconComp = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export const ICONS: Record<CategoryIconKey, IconComp> = {
  food: Utensils,
  transport: Bus,
  shopping: ShoppingBag,
  bills: Receipt,
  entertainment: ClapperboardIcon,
  investment: TrendingUp,
  rent: House,
  health: HeartPulse,
  education: GraduationCap,
  gifts: Gift,
  travel: Plane,
  mobile: Smartphone,
  fuel: Fuel,
  cafe: Coffee,
  fitness: Dumbbell,
  goal: Target,
  groceries: ShoppingBasket,
  other: EllipsisIcon,
};

/** Soft tint behind the icon and the strong colour of the icon itself, for light and dark. */
export const SWATCH: Record<CategoryColorKey, { light: { bg: string; fg: string }; dark: { bg: string; fg: string } }> = {
  orange: { light: { bg: '#FFEDD5', fg: '#C2410C' }, dark: { bg: 'rgba(251,146,60,0.16)', fg: '#FB923C' } },
  blue: { light: { bg: '#DBEAFE', fg: '#1D4ED8' }, dark: { bg: 'rgba(96,165,250,0.16)', fg: '#60A5FA' } },
  pink: { light: { bg: '#FCE7F3', fg: '#BE185D' }, dark: { bg: 'rgba(244,114,182,0.16)', fg: '#F472B6' } },
  yellow: { light: { bg: '#FEF3C7', fg: '#B45309' }, dark: { bg: 'rgba(250,204,21,0.16)', fg: '#FACC15' } },
  purple: { light: { bg: '#EDE9FE', fg: '#6D28D9' }, dark: { bg: 'rgba(167,139,250,0.16)', fg: '#A78BFA' } },
  green: { light: { bg: '#DCFCE7', fg: '#15803D' }, dark: { bg: 'rgba(74,222,128,0.16)', fg: '#4ADE80' } },
  teal: { light: { bg: '#CCFBF1', fg: '#0F766E' }, dark: { bg: 'rgba(45,212,191,0.16)', fg: '#2DD4BF' } },
  red: { light: { bg: '#FEE2E2', fg: '#B91C1C' }, dark: { bg: 'rgba(248,113,113,0.16)', fg: '#F87171' } },
};

export function useSwatch(color: CategoryColorKey) {
  const t = useTheme();
  return SWATCH[color][t.isDark ? 'dark' : 'light'];
}

/** A category's symbol in its own colour: a rounded square, or a circle in lists. */
export function CategoryTile({
  category,
  icon,
  color,
  size = 44,
  circle = false,
}: {
  category?: Pick<Category, 'id' | 'icon' | 'color'>;
  icon?: CategoryIconKey;
  color?: CategoryColorKey;
  size?: number;
  circle?: boolean;
}) {
  const style = categoryStyle(category ?? { id: '', icon, color });
  const k = icon ?? style.icon;
  const sw = useSwatch(color ?? style.color);
  const Glyph = ICONS[k];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: circle ? size / 2 : size * 0.34,
        backgroundColor: sw.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Glyph size={size * 0.5} color={sw.fg} strokeWidth={2} />
    </View>
  );
}
