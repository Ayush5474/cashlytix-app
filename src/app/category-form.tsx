import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { CATEGORY_COLOR_KEYS, CATEGORY_ICON_KEYS, CATEGORY_ICON_LABEL, categoryStyle } from '@/domain/categoryStyle';
import { parseAmountToPaise } from '@/domain/money';
import type { CategoryColorKey, CategoryGroup, CategoryIconKey } from '@/domain/types';
import { useStore } from '@/store/useStore';
import { Button, Chip, Field, Label, Row, Sheet, T, Wrap, closeSheet } from '@/ui/components';
import { CategoryTile, ICONS, SWATCH } from '@/ui/CategoryTile';
import { groupColor, useTheme } from '@/ui/theme';

const GROUPS: { id: CategoryGroup; label: string }[] = [
  { id: 'need', label: 'Need' },
  { id: 'want', label: 'Want' },
  { id: 'saved', label: 'Saving' },
];

export default function CategoryForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = useTheme();
  const categories = useStore((s) => s.categories);
  const addCategory = useStore((s) => s.addCategory);
  const updateCategory = useStore((s) => s.updateCategory);
  const deleteCategory = useStore((s) => s.deleteCategory);

  const editing = categories.find((c) => c.id === id);
  const initial = categoryStyle(editing ?? { id: 'new' });
  const [name, setName] = useState(editing?.name ?? '');
  const [group, setGroup] = useState<CategoryGroup>(editing?.group ?? 'want');
  const [icon, setIcon] = useState<CategoryIconKey>(editing?.icon ?? initial.icon);
  const [color, setColor] = useState<CategoryColorKey>(editing?.color ?? (editing ? initial.color : 'teal'));
  const [budget, setBudget] = useState(editing?.budget ? String(editing.budget / 100) : '');
  const [alert80, setAlert80] = useState(editing?.alertAt80 ?? false);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Give the category a name.');
    if (categories.some((c) => c.id !== editing?.id && c.name.toLowerCase() === trimmed.toLowerCase())) {
      return setError('You already have a category with this name.');
    }
    const b = parseAmountToPaise(budget);
    const patch = { name: trimmed, group, icon, color, budget: b > 0 ? b : undefined, alertAt80: b > 0 ? alert80 : undefined };
    if (editing) updateCategory(editing.id, patch);
    else updateCategory(addCategory(trimmed, group), patch);
    closeSheet();
  };

  return (
    <Sheet
      title={editing ? 'Edit category' : 'New category'}
      onClose={closeSheet}
      footer={<Button testID="save-category" label={editing ? 'Save changes' : 'Add category'} onPress={save} />}>
      <Row>
        <CategoryTile icon={icon} color={color} size={56} />
        <View style={{ flex: 1 }}>
          <Field testID="category-name" label="Name" value={name} onChangeText={setName} placeholder="e.g. Pets" />
        </View>
      </Row>

      <View style={{ gap: 8 }}>
        <Label>Symbol</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {CATEGORY_ICON_KEYS.map((k) => {
            const Glyph = ICONS[k];
            const on = k === icon;
            return (
              <Pressable
                key={k}
                testID={`icon-${k}`}
                accessibilityLabel={CATEGORY_ICON_LABEL[k]}
                onPress={() => setIcon(k)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: on ? t.primarySoft : t.track,
                  borderWidth: 2,
                  borderColor: on ? t.primary : 'transparent',
                }}>
                <Glyph size={22} color={on ? t.primary : t.muted} strokeWidth={2} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Label>Colour</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {CATEGORY_COLOR_KEYS.map((k) => {
            const sw = SWATCH[k][t.isDark ? 'dark' : 'light'];
            const on = k === color;
            return (
              <Pressable
                key={k}
                testID={`color-${k}`}
                accessibilityLabel={k}
                onPress={() => setColor(k)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: sw.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: on ? sw.fg : 'transparent',
                }}>
                <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: sw.fg }} />
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Label>Counts as</Label>
        <Wrap>
          {GROUPS.map((g) => (
            <Chip key={g.id} label={g.label} selected={group === g.id} color={groupColor(t, g.id)} onPress={() => setGroup(g.id)} />
          ))}
        </Wrap>
        <T size={13} color={t.muted}>
          This decides which Need · Want · Saved bar the spending goes into.
        </T>
      </View>

      <Field testID="category-budget" label="Monthly budget (optional, ₹)" value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="e.g. 5000" />
      {parseAmountToPaise(budget) > 0 && (
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T weight="700">Alert at 80%</T>
            <T size={13} color={t.muted}>
              Warn me when this month's spending reaches 80% of the budget.
            </T>
          </View>
          <Switch testID="alert-80" value={alert80} onValueChange={setAlert80} trackColor={{ true: t.primary }} />
        </Row>
      )}

      {error && (
        <T color={t.expense} weight="600">
          {error}
        </T>
      )}
      {editing && !editing.isDefault && (
        <Button
          label="Delete category"
          variant="danger"
          onPress={() => {
            deleteCategory(editing.id);
            closeSheet();
          }}
        />
      )}
      {editing?.isDefault && (
        <T size={13} color={t.muted}>
          Built-in categories can be renamed but not deleted.
        </T>
      )}
    </Sheet>
  );
}
