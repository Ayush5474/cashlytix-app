import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import {
  accountMonth,
  buildInsights,
  forAccount,
  lowBalanceThreshold,
  monthTitle,
  monthlySpending,
  shiftYearMonth,
  topUpStats,
} from '@/domain/accountInsights';
import { todayISO } from '@/domain/dates';
import { ACCOUNT_TYPE_LABEL } from '@/domain/defaults';
import { isOverdrawn } from '@/domain/groups';
import { accountBalance, isLiability } from '@/domain/ledger';
import { formatINR } from '@/domain/money';
import { effectiveExpense } from '@/domain/split';
import { useStore } from '@/store/useStore';
import { AccountIcon, InsightCards, MonthlyChart } from '@/ui/AccountUi';
import { Button, Card, Header, Reveal, Row, Screen, SectionTitle, T } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { TransactionRow } from '@/ui/TransactionRow';
import { radius, useTheme } from '@/ui/theme';

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, gap: 2 }}>
      <T size={12} color={t.muted}>
        {label}
      </T>
      <T weight="800" size={17} color={color} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

export default function AccountInsights() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const accounts = useStore((s) => s.accounts);
  const categories = useStore((s) => s.categories);
  const transactions = useStore((s) => s.transactions);

  const today = todayISO();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [months, setMonths] = useState<6 | 12>(6);
  const [query, setQuery] = useState('');

  const account = accounts.find((a) => a.id === id);
  const own = useMemo(() => forAccount(transactions, id), [transactions, id]);

  const flow = useMemo(() => accountMonth(transactions, id, month), [transactions, id, month]);
  const series = useMemo(() => monthlySpending(own.filter((x) => x.accountId === id), thisMonth, 12), [own, id, thisMonth]);
  const topUps = useMemo(() => topUpStats(transactions, id, month), [transactions, id, month]);
  const insights = useMemo(
    () => buildInsights(accounts, categories, transactions, id, today, formatINR),
    [accounts, categories, transactions, id, today],
  );

  const byCategory = useMemo(() => {
    const totals = new Map<string, number>();
    for (const x of own) {
      if (x.type !== 'expense' || x.accountId !== id || x.date.slice(0, 7) !== month) continue;
      totals.set(x.categoryId ?? '', (totals.get(x.categoryId ?? '') ?? 0) + effectiveExpense(x));
    }
    const sum = [...totals.values()].reduce((a, b) => a + b, 0);
    return {
      sum,
      rows: [...totals.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([cid, amount]) => ({ id: cid, name: categories.find((c) => c.id === cid)?.name ?? 'Other', amount })),
    };
  }, [own, id, month, categories]);

  const nws = useMemo(() => {
    const r = { need: 0, want: 0, saved: 0 };
    for (const x of own) {
      if (x.type !== 'expense' || x.accountId !== id || x.date.slice(0, 7) !== month) continue;
      const g = categories.find((c) => c.id === x.categoryId)?.group;
      const key = x.needWant ?? (g === 'need' || g === 'want' || g === 'saved' ? g : undefined);
      if (key) r[key] += effectiveExpense(x);
    }
    return r;
  }, [own, id, month, categories]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return own
      .filter((x) => x.date.slice(0, 7) === month)
      .filter((x) => {
        if (!q) return true;
        const cat = categories.find((c) => c.id === x.categoryId)?.name ?? '';
        return `${x.description ?? ''} ${cat} ${x.amount / 100}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [own, month, query, categories]);

  if (!account) {
    return (
      <Screen header={<Header title="Account" back />}>
        <T>This account no longer exists.</T>
      </Screen>
    );
  }

  const balance = accountBalance(account, transactions);
  const isWallet = account.type === 'wallet';
  const over = isOverdrawn(account, transactions);
  const liability = isLiability(account.type);
  const nwsTotal = nws.need + nws.want + nws.saved;
  const canNext = month < thisMonth;
  const topUp = () => router.push({ pathname: '/topup', params: { walletId: account.id } });

  return (
    <Screen header={<Header
          title={account.name}
          subtitle={ACCOUNT_TYPE_LABEL[account.type]}
          back
          right={
            <Pressable testID="edit-account" onPress={() => router.push({ pathname: '/account-form', params: { id: account.id } })} hitSlop={8}>
              <T weight="700" color={t.primary}>
                Edit
              </T>
            </Pressable>
          }
        />} bottomPad={24}>
      <Reveal>
        <Card>
          <Row>
            <AccountIcon type={account.type} size={48} />
            <View style={{ flex: 1 }}>
              <T size={13} color={t.muted}>
                {liability ? 'Amount owed' : 'Balance'}
              </T>
              <T size={28} weight="800" style={{ letterSpacing: -0.5 }} testID="insight-balance" color={(liability && balance > 0) || over ? t.expense : t.text}>
                {formatINR(balance)}
              </T>
            </View>
            {over && (
              <View style={{ backgroundColor: t.expense, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                <T size={11} weight="800" color={t.onPrimary}>
                  Overdrawn
                </T>
              </View>
            )}
            {isWallet && (
              <Pressable
                testID="insight-topup"
                onPress={topUp}
                style={{ backgroundColor: t.primary, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 10 }}>
                <T weight="800" color={t.onPrimary}>
                  Top up
                </T>
              </Pressable>
            )}
          </Row>
          {isWallet && account.lowBalanceAlert && (
            <T size={12} color={t.muted}>
              Low balance alert below {formatINR(lowBalanceThreshold(account))}
            </T>
          )}
        </Card>
      </Reveal>

      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable testID="month-prev" onPress={() => setMonth(shiftYearMonth(month, -1))} hitSlop={10} style={{ padding: 8 }}>
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <Icon name="chevron" color={t.text} />
          </View>
        </Pressable>
        <T weight="800" size={17} testID="insight-month">
          {monthTitle(month)}
        </T>
        <Pressable testID="month-next" onPress={() => canNext && setMonth(shiftYearMonth(month, 1))} hitSlop={10} style={{ padding: 8, opacity: canNext ? 1 : 0.3 }}>
          <Icon name="chevron" color={t.text} />
        </Pressable>
      </Row>

      <Reveal index={1}>
        <Card>
          <SectionTitle>Money flow</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            <Stat label="Money in" value={formatINR(flow.moneyIn)} color={t.income} />
            <Stat label="Money out" value={formatINR(flow.moneyOut)} />
            <Stat label="Transfers in" value={formatINR(flow.transfersIn)} />
            <Stat label="Transfers out" value={formatINR(flow.transfersOut)} />
          </View>
          <View style={{ height: 1, backgroundColor: t.border }} />
          <Row style={{ justifyContent: 'space-between' }}>
            <T weight="700">Net</T>
            <T weight="800" size={18} color={flow.net >= 0 ? t.income : t.expense} testID="insight-net">
              {formatINR(flow.net, { sign: true })}
            </T>
          </Row>
          <T size={12} color={t.muted}>
            Money out is spending only. Transfers are shown separately and never count as spending.
          </T>
        </Card>
      </Reveal>

      <MonthlyChart endMonth={thisMonth} series={series} months={months} onMonths={setMonths} />

      <Card>
        <SectionTitle>Where it went</SectionTitle>
        {byCategory.rows.length === 0 ? (
          <T color={t.muted}>No spending from this account in {monthTitle(month)}.</T>
        ) : (
          byCategory.rows.map((r) => (
            <Row key={r.id} style={{ justifyContent: 'space-between' }}>
              <T weight="600" style={{ flex: 1 }}>
                {r.name}
              </T>
              <T color={t.muted}>{Math.round((r.amount / byCategory.sum) * 100)}%</T>
              <T weight="700" style={{ minWidth: 84, textAlign: 'right' }}>
                {formatINR(r.amount)}
              </T>
            </Row>
          ))
        )}
      </Card>

      {nwsTotal > 0 && (
        <Card>
          <SectionTitle>Need · Want · Saved</SectionTitle>
          {(['need', 'want', 'saved'] as const).map((k) => (
            <Row key={k} style={{ justifyContent: 'space-between' }}>
              <T weight="600">{k[0].toUpperCase() + k.slice(1)}</T>
              <T color={t.muted}>
                {formatINR(nws[k])} · {Math.round((nws[k] / nwsTotal) * 100)}%
              </T>
            </Row>
          ))}
        </Card>
      )}

      <Card>
        <SectionTitle>This month</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          <Stat label="Transactions" value={String(flow.count)} />
          <Stat label="Average expense" value={formatINR(flow.averageExpense)} />
          <Stat label="Largest expense" value={formatINR(flow.largestExpense)} />
        </View>
      </Card>

      {isWallet && (
        <Card>
          <SectionTitle>Top ups</SectionTitle>
          {topUps.items.length === 0 ? (
            <T color={t.muted}>No top ups yet. Tap Top up to add money from another account.</T>
          ) : (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
                <Stat label="Top ups this month" value={String(topUps.thisMonth)} />
                <Stat label="Average top up" value={formatINR(topUps.averageAmount)} />
                <Stat
                  label="Average gap"
                  value={topUps.averageGapDays === null ? 'Not enough data' : `${topUps.averageGapDays} ${topUps.averageGapDays === 1 ? 'day' : 'days'}`}
                />
              </View>
              {topUps.items.slice(0, 5).map((x) => (
                <TransactionRow key={x.id} txn={x} swipe={false} />
              ))}
            </>
          )}
        </Card>
      )}

      <InsightCards lines={insights} />

      <SectionTitle>Transactions</SectionTitle>
      <TextInput
        testID="insight-search"
        value={query}
        onChangeText={setQuery}
        placeholder="Search this account"
        placeholderTextColor={t.faint}
        style={{ backgroundColor: t.surface, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, color: t.text, fontSize: 15 }}
      />
      {list.length === 0 ? (
        <T color={t.muted}>Nothing here for {monthTitle(month)}.</T>
      ) : (
        list.map((x) => <TransactionRow key={x.id} txn={x} />)
      )}

      {isWallet && <Button label="Top up" onPress={topUp} testID="insight-topup-bottom" />}
    </Screen>
  );
}
