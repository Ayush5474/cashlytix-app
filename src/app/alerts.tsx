import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { lowBalanceAccounts } from '@/domain/accountInsights';
import { monthBudgets } from '@/domain/budgets';
import { isOverdrawn } from '@/domain/groups';
import { formatINR } from '@/domain/money';
import { useStore } from '@/store/useStore';
import { Card, Sheet, T, closeSheet } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';

type Alert = { id: string; tone: 'warn' | 'bad'; text: string; action?: { label: string; run: () => void } };

/** Everything that needs attention right now: low or negative balances and budgets near the limit. */
export default function Alerts() {
  const t = useTheme();
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const categories = useStore((s) => s.categories);
  const monthlyBudget = useStore((s) => s.monthlyBudget);

  const alerts = useMemo(() => {
    const out: Alert[] = [];
    for (const a of accounts) {
      if (isOverdrawn(a, transactions)) {
        out.push({
          id: `over-${a.id}`,
          tone: 'bad',
          text: `${a.name} is overdrawn`,
          action: { label: 'Top up', run: () => router.replace({ pathname: '/topup', params: { walletId: a.id } }) },
        });
      }
    }
    for (const { account, balance } of lowBalanceAccounts(accounts, transactions)) {
      if (isOverdrawn(account, transactions)) continue;
      out.push({
        id: `low-${account.id}`,
        tone: 'warn',
        text: `${account.name} balance is low: ${formatINR(balance)} left`,
        action: { label: 'Top up', run: () => router.replace({ pathname: '/topup', params: { walletId: account.id } }) },
      });
    }
    const b = monthBudgets(transactions, categories, monthlyBudget);
    if (b.overall && b.overall.level !== 'ok') {
      out.push({
        id: 'budget',
        tone: b.overall.level === 'over' ? 'bad' : 'warn',
        text:
          b.overall.level === 'over'
            ? 'You are over your monthly budget'
            : `You have used ${Math.round(b.overall.ratio * 100)}% of your monthly budget`,
        action: { label: 'Budgets', run: () => router.replace('/budgets') },
      });
    }
    return out;
  }, [accounts, transactions, categories, monthlyBudget]);

  return (
    <Sheet title="Notifications" onClose={closeSheet}>
      {alerts.length === 0 ? (
        <Card>
          <T weight="700">You're all caught up</T>
          <T size={13} color={t.muted}>
            Low balances and budget warnings will show up here.
          </T>
        </Card>
      ) : (
        alerts.map((a) => (
          <View
            key={a.id}
            testID={`alert-${a.id}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              backgroundColor: t.surface,
              borderRadius: 18,
              padding: 14,
              borderWidth: 1,
              borderColor: a.tone === 'bad' ? t.expense : t.warn,
            }}>
            <Icon name="bell" size={20} color={a.tone === 'bad' ? t.expense : t.warn} />
            <T style={{ flex: 1 }} weight="600">
              {a.text}
            </T>
            {a.action && (
              <Pressable onPress={a.action.run} hitSlop={8}>
                <T weight="800" color={t.primary}>
                  {a.action.label}
                </T>
              </Pressable>
            )}
          </View>
        ))
      )}
    </Sheet>
  );
}
