import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { todayISO } from '@/domain/dates';
import { crossedMilestone, goalPercent, goalSaved } from '@/domain/goals';
import { overdrawCheck } from '@/domain/groups';
import { formatINR, parseAmountToPaise } from '@/domain/money';
import { useStore } from '@/store/useStore';
import { Button, Chip, Field, Label, Segmented, Sheet, T, Wrap, closeSheet } from '@/ui/components';
import { celebrate } from '@/ui/celebrate';
import { haptic } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

type Mode = 'add' | 'withdraw';

/** Put money into a jar or take it out. Optionally moves it in or out of an account. */
export default function GoalMoney() {
  const { goalId, mode: modeParam } = useLocalSearchParams<{ goalId: string; mode?: string }>();
  const t = useTheme();
  const goal = useStore((s) => s.goals.find((g) => g.id === goalId));
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const addTransaction = useStore((s) => s.addTransaction);
  const addGoalEntry = useStore((s) => s.addGoalEntry);
  const updateGoal = useStore((s) => s.updateGoal);

  const [mode, setMode] = useState<Mode>(modeParam === 'withdraw' ? 'withdraw' : 'add');
  const [amountText, setAmountText] = useState('');
  const [accountId, setAccountId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  if (!goal) {
    return (
      <Sheet title="Savings jar" onClose={closeSheet}>
        <T>This jar no longer exists.</T>
      </Sheet>
    );
  }

  const amount = parseAmountToPaise(amountText);
  const saved = goalSaved(goal);
  const source = accounts.find((a) => a.id === accountId);
  const over = mode === 'add' ? overdrawCheck(source, transactions, amount) : null;

  const save = () => {
    if (amount <= 0) return setError('Enter an amount.');
    if (mode === 'withdraw' && amount > saved) return setError(`There is only ${formatINR(saved)} in this jar.`);
    const date = todayISO();
    let txnId: string | undefined;
    if (accountId) {
      const linked = goal.linkedAccountId;
      let err: string | null;
      if (mode === 'add') {
        err =
          linked && linked !== accountId
            ? addTransaction({ type: 'transfer', amount, accountId, toAccountId: linked, date, description: `Saved to ${goal.name}` })
            : linked === accountId
              ? null
              : addTransaction({ type: 'expense', amount, accountId, categoryId: 'saving', date, description: `Saved to ${goal.name}` });
      } else {
        err =
          linked && linked !== accountId
            ? addTransaction({ type: 'transfer', amount, accountId: linked, toAccountId: accountId, date, description: `From ${goal.name}` })
            : linked === accountId
              ? null
              : addTransaction({ type: 'income', amount, accountId, date, description: `From ${goal.name}` });
      }
      if (err) return setError(err);
      if (!(linked === accountId)) txnId = useStore.getState().transactions.at(-1)?.id;
    }
    const before = goalPercent(goal);
    addGoalEntry(goal.id, { date, amount: mode === 'add' ? amount : -amount, txnId });
    const after = goalPercent({ ...goal, entries: [...goal.entries, { id: 'x', date, amount: mode === 'add' ? amount : -amount }] });
    const hit = mode === 'add' ? crossedMilestone(before, after, goal.celebrated) : null;
    haptic('success');
    closeSheet();
    if (hit) {
      updateGoal(goal.id, { celebrated: hit });
      celebrate(hit === 100 ? `${goal.name} is full. Goal reached!` : `${hit}% of ${goal.name} saved`);
    }
  };

  return (
    <Sheet
      title={goal.name}
      onClose={closeSheet}
      footer={<Button testID="save-goal-money" label={mode === 'add' ? 'Add money' : 'Withdraw'} onPress={save} />}>
      <Segmented<Mode>
        options={[
          { id: 'add', label: 'Add money' },
          { id: 'withdraw', label: 'Withdraw' },
        ]}
        value={mode}
        onChange={setMode}
      />
      <T color={t.muted}>
        {formatINR(saved)} of {formatINR(goal.target)} saved
      </T>
      <Field testID="goal-amount" label="Amount (₹)" value={amountText} onChangeText={setAmountText} keyboardType="decimal-pad" placeholder="0" autoFocus />
      <View style={{ gap: 8 }}>
        <Label>{mode === 'add' ? 'Take it from' : 'Send it to'}</Label>
        <Wrap>
          <Chip testID="goal-acct-none" label="Just mark as saved" selected={!accountId} onPress={() => setAccountId('')} />
          {accounts.map((a) => (
            <Chip key={a.id} testID={`goal-acct-${a.name}`} label={a.name} selected={accountId === a.id} onPress={() => setAccountId(a.id)} />
          ))}
        </Wrap>
        {over && (
          <T size={13} weight="600" color={t.warn} testID="goal-warning">
            {over.name} has only {formatINR(Math.max(over.balance, 0))}. You can still save this.
          </T>
        )}
      </View>
      {error && (
        <T color={t.expense} weight="600">
          {error}
        </T>
      )}
    </Sheet>
  );
}
