import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CATEGORY_COLOR_KEYS, CATEGORY_ICON_KEYS, CATEGORY_ICON_LABEL } from '@/domain/categoryStyle';
import { isValidISO } from '@/domain/dates';
import { parseAmountToPaise } from '@/domain/money';
import type { CategoryColorKey, CategoryIconKey } from '@/domain/types';
import { useStore } from '@/store/useStore';
import { Button, Chip, Field, Label, Row, Sheet, T, Wrap, closeSheet } from '@/ui/components';
import { CategoryTile, ICONS, SWATCH } from '@/ui/CategoryTile';
import { useTheme } from '@/ui/theme';

export default function GoalForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const t = useTheme();
  const goals = useStore((s) => s.goals);
  const accounts = useStore((s) => s.accounts);
  const addGoal = useStore((s) => s.addGoal);
  const updateGoal = useStore((s) => s.updateGoal);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const editing = goals.find((g) => g.id === id);

  const [name, setName] = useState(editing?.name ?? '');
  const [icon, setIcon] = useState<CategoryIconKey>(editing?.icon ?? 'goal');
  const [color, setColor] = useState<CategoryColorKey>(editing?.color ?? 'teal');
  const [target, setTarget] = useState(editing ? String(editing.target / 100) : '');
  const [date, setDate] = useState(editing?.targetDate ?? '');
  const [linked, setLinked] = useState<string | undefined>(editing?.linkedAccountId);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amount = parseAmountToPaise(target);
    if (!name.trim()) return setError('Give the jar a name.');
    if (amount <= 0) return setError('Enter a target amount.');
    if (date.trim() && !isValidISO(date.trim())) return setError('Enter the date as YYYY-MM-DD, or leave it empty.');
    const data = { name: name.trim(), icon, color, target: amount, targetDate: date.trim() || undefined, linkedAccountId: linked };
    if (editing) updateGoal(editing.id, data);
    else addGoal(data);
    closeSheet();
  };

  return (
    <Sheet
      title={editing ? 'Edit jar' : 'New savings jar'}
      onClose={closeSheet}
      footer={<Button testID="save-goal" label={editing ? 'Save changes' : 'Add jar'} onPress={save} />}>
      <Row>
        <CategoryTile icon={icon} color={color} size={56} />
        <View style={{ flex: 1 }}>
          <Field testID="goal-name" label="Name" value={name} onChangeText={setName} placeholder="e.g. Goa trip" />
        </View>
      </Row>
      <Field testID="goal-target" label="Target (₹)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="100000" />
      <Field testID="goal-date" label="Target date (optional)" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" autoCapitalize="none" />

      <View style={{ gap: 8 }}>
        <Label>Symbol</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {CATEGORY_ICON_KEYS.map((k) => {
            const Glyph = ICONS[k];
            const on = k === icon;
            return (
              <Pressable
                key={k}
                accessibilityLabel={CATEGORY_ICON_LABEL[k]}
                onPress={() => setIcon(k)}
                style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.primarySoft : t.track, borderWidth: 2, borderColor: on ? t.primary : 'transparent' }}>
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
            return (
              <Pressable
                key={k}
                accessibilityLabel={k}
                onPress={() => setColor(k)}
                style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: sw.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: k === color ? sw.fg : 'transparent' }}>
                <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: sw.fg }} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {accounts.length > 0 && (
        <View style={{ gap: 8 }}>
          <Label>Linked account (optional)</Label>
          <Wrap>
            <Chip label="None" selected={!linked} onPress={() => setLinked(undefined)} />
            {accounts.map((a) => (
              <Chip key={a.id} label={a.name} selected={linked === a.id} onPress={() => setLinked(a.id)} />
            ))}
          </Wrap>
          <T size={13} color={t.muted}>
            With a linked account, adding money moves it there as a transfer. Without one, it is saved as a Saving expense.
          </T>
        </View>
      )}

      {error && (
        <T color={t.expense} weight="600">
          {error}
        </T>
      )}
      {editing && (
        <View style={{ gap: 8 }}>
          <Button
            variant="soft"
            label={editing.archived ? 'Restore jar' : 'Archive jar'}
            onPress={() => {
              updateGoal(editing.id, { archived: !editing.archived });
              closeSheet();
            }}
          />
          <Button
            variant="danger"
            label="Delete jar"
            onPress={() => {
              deleteGoal(editing.id);
              closeSheet();
            }}
          />
        </View>
      )}
    </Sheet>
  );
}
