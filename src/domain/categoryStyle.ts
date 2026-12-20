import type { Category, CategoryColorKey, CategoryIconKey } from './types';

export const CATEGORY_ICON_KEYS: CategoryIconKey[] = [
  'food', 'transport', 'shopping', 'bills', 'entertainment', 'investment', 'rent', 'health', 'education',
  'gifts', 'travel', 'mobile', 'fuel', 'cafe', 'fitness', 'goal', 'groceries', 'other',
];
export const CATEGORY_ICON_LABEL: Record<CategoryIconKey, string> = {
  food: 'Food', transport: 'Transport', shopping: 'Shopping', bills: 'Bills', entertainment: 'Entertainment',
  investment: 'Investment', rent: 'Rent', health: 'Health', education: 'Education', gifts: 'Gifts', travel: 'Travel',
  mobile: 'Mobile', fuel: 'Fuel', cafe: 'Cafe', fitness: 'Fitness', goal: 'Goal', groceries: 'Groceries', other: 'Other',
};
export const CATEGORY_COLOR_KEYS: CategoryColorKey[] = ['orange', 'blue', 'pink', 'yellow', 'purple', 'green', 'teal', 'red'];

/** Symbol and colour for the built-in categories. */
const DEFAULT_STYLE: Record<string, { icon: CategoryIconKey; color: CategoryColorKey }> = {
  food: { icon: 'food', color: 'orange' },
  transport: { icon: 'transport', color: 'blue' },
  entertainment: { icon: 'entertainment', color: 'pink' },
  utilities: { icon: 'bills', color: 'yellow' },
  shopping: { icon: 'shopping', color: 'purple' },
  saving: { icon: 'goal', color: 'teal' },
  investment: { icon: 'investment', color: 'green' },
  other: { icon: 'other', color: 'blue' },
};

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The category's own icon and colour, or a sensible default so older categories still look right. */
export function categoryStyle(c: Pick<Category, 'id' | 'icon' | 'color'> | undefined): {
  icon: CategoryIconKey;
  color: CategoryColorKey;
} {
  if (!c) return { icon: 'other', color: 'blue' };
  const d = DEFAULT_STYLE[c.id];
  return {
    icon: c.icon ?? d?.icon ?? 'other',
    color: c.color ?? d?.color ?? CATEGORY_COLOR_KEYS[hash(c.id) % CATEGORY_COLOR_KEYS.length],
  };
}
