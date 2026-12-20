import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { ACCOUNT_TYPE_CHOICES, ACCOUNT_TYPE_LABEL, DEFAULT_LOW_BALANCE } from '@/domain/defaults';
import { parseAmountToPaise } from '@/domain/money';
import type { AccountType } from '@/domain/types';
import { useStore } from '@/store/useStore';
import { Button, Chip, Field, Label, Row, Sheet, T, Wrap, closeSheet } from '@/ui/components';
import { AccountIcon } from '@/ui/AccountUi';
import { useTheme } from '@/ui/theme';

export default function AccountForm() {
  const { id, type: typeParam } = useLocalSearchParams<{ id?: string; type?: string }>();
  const t = useTheme();
  const accounts = useStore((s) => s.accounts);
  const addAccount = useStore((s) => s.addAccount);
  const updateAccount = useStore((s) => s.updateAccount);
  const deleteAccount = useStore((s) => s.deleteAccount);

  const editing = accounts.find((a) => a.id === id);
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<AccountType>(editing?.type ?? (ACCOUNT_TYPE_CHOICES.includes(typeParam as AccountType) ? (typeParam as AccountType) : 'checking'));
  const [opening, setOpening] = useState(editing ? String(editing.openingBalance / 100) : '');
  const [include, setInclude] = useState(editing?.includeInTotal ?? true);
  const [alertOn, setAlertOn] = useState(editing?.lowBalanceAlert ?? false);
  const [threshold, setThreshold] = useState(String((editing?.lowBalanceThreshold ?? DEFAULT_LOW_BALANCE) / 100));
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Give the account a name.');
    if (accounts.some((a) => a.id !== editing?.id && a.name.toLowerCase() === trimmed.toLowerCase())) {
      return setError('You already have an account with this name.');
    }
    const data = {
      name: trimmed,
      type,
      openingBalance: parseAmountToPaise(opening),
      includeInTotal: include,
      lowBalanceAlert: type === 'wallet' ? alertOn : undefined,
      lowBalanceThreshold: type === 'wallet' && alertOn ? parseAmountToPaise(threshold) || DEFAULT_LOW_BALANCE : undefined,
    };
    if (editing) updateAccount(editing.id, data);
    else addAccount(data);
    closeSheet();
  };

  const remove = () => {
    if (!editing) return;
    if (!deleteAccount(editing.id)) return setError('This account has transactions or recurring entries. Remove those first.');
    closeSheet();
  };

  return (
    <Sheet title={editing ? 'Edit bank / wallet' : 'Add bank / wallet'} onClose={closeSheet} footer={<Button label={editing ? 'Save changes' : 'Add'} onPress={save} testID="save-account" />}>
      <Field testID="account-name" label="Name" value={name} onChangeText={setName} placeholder="e.g. Salary account" />
      <View style={{ gap: 8 }}>
        <Row>
          <AccountIcon type={type} size={32} />
          <Label>Type</Label>
        </Row>
        <Wrap>
          {(editing && !ACCOUNT_TYPE_CHOICES.includes(editing.type) ? [editing.type, ...ACCOUNT_TYPE_CHOICES] : ACCOUNT_TYPE_CHOICES).map((x) => (
            <Chip key={x} testID={`type-${x}`} label={ACCOUNT_TYPE_LABEL[x]} selected={type === x} onPress={() => setType(x)} />
          ))}
        </Wrap>
      </View>
      <Field
        testID="account-opening"
        label={type === 'credit_card' ? 'Amount you owe today' : 'Current balance'}
        value={opening}
        onChangeText={setOpening}
        placeholder="0"
        keyboardType="decimal-pad"
      />
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T weight="700">Include in total balance</T>
          <T size={13} color={t.muted}>
            Turn off for accounts you want to track separately.
          </T>
        </View>
        <Switch value={include} onValueChange={setInclude} trackColor={{ true: t.primary }} />
      </Row>
      {type === 'wallet' && (
        <View style={{ gap: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T weight="700">Low balance alert</T>
              <T size={13} color={t.muted}>
                Show a reminder on Home when this wallet runs low.
              </T>
            </View>
            <Switch testID="low-alert" value={alertOn} onValueChange={setAlertOn} trackColor={{ true: t.primary }} />
          </Row>
          {alertOn && (
            <Field testID="low-threshold" label="Alert below (₹)" value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad" placeholder="300" />
          )}
        </View>
      )}
      {error && <T color={t.expense} weight="600">{error}</T>}
      {editing && <Button label="Delete account" variant="danger" onPress={remove} />}
    </Sheet>
  );
}
