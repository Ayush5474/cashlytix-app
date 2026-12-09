import { describe, expect, it } from 'vitest';

import {
  accountMonth,
  buildInsights,
  forAccount,
  hasEnoughData,
  lastTopUpSource,
  lowBalanceAccounts,
  monthlySpending,
  percentChange,
  shiftYearMonth,
  topUpStats,
  trendSummary,
} from './accountInsights';
import { accountBalance, totalBalance } from './ledger';
import { summarize } from './selectors';
import type { Account, Category, Transaction } from './types';

const acct = (id: string, name: string, type: Account['type'], open = 0, extra: Partial<Account> = {}): Account => ({
  id, name, type, openingBalance: open * 100, includeInTotal: true, createdAt: '2026-01-01', ...extra,
});
const tx = (id: string, o: Partial<Transaction>): Transaction => ({
  id, type: 'expense', amount: 0, accountId: 'bank', date: '2026-12-01', createdAt: `${o.date ?? '2026-12-01'}T0${id.length % 9}`, ...o,
});
const bank = acct('bank', 'Salary A/c', 'checking', 50000);
const wallet = acct('wal', 'Amazon Pay', 'wallet', 0, { lowBalanceAlert: true });
const cats: Category[] = [
  { id: 'food', name: 'Food', group: 'need', isDefault: true },
  { id: 'rent', name: 'Rent', group: 'need', isDefault: true },
];

describe('transfers and wallet scenario', () => {
  const t1 = tx('t1', { type: 'transfer', amount: 200000, accountId: 'bank', toAccountId: 'wal', date: '2026-12-02' });
  const spend = tx('s1', { amount: 20000, accountId: 'wal', categoryId: 'food', date: '2026-12-03' });
  it('top-up moves money and is not spending', () => {
    const all = [t1];
    expect(accountBalance(bank, all)).toBe(50000 * 100 - 200000);
    expect(accountBalance(wallet, all)).toBe(200000);
    expect(summarize(all, {}).expenses).toBe(0);
    expect(totalBalance([bank, wallet], all)).toBe(50000 * 100);
  });
  it('wallet spend counts once and lowers the wallet', () => {
    const all = [t1, spend];
    expect(accountBalance(wallet, all)).toBe(180000);
    expect(summarize(all, {}).expenses).toBe(20000);
  });
  it('removing the transfer restores both balances', () => {
    const all = [spend];
    expect(accountBalance(bank, all)).toBe(50000 * 100);
    expect(accountBalance(wallet, all)).toBe(-20000);
  });
});

describe('forAccount', () => {
  it('keeps what is paid from or sent to the account', () => {
    const list = [tx('a', { accountId: 'bank' }), tx('b', { accountId: 'wal' }), tx('c', { type: 'transfer', accountId: 'bank', toAccountId: 'wal' })];
    expect(forAccount(list, 'wal').map((t) => t.id)).toEqual(['b', 'c']);
    expect(forAccount(list, null)).toHaveLength(3);
  });
  it('spending for a filtered account ignores transfers', () => {
    const list = [
      tx('a', { amount: 10000, accountId: 'wal' }),
      tx('b', { amount: 99900, accountId: 'bank' }),
      tx('c', { type: 'transfer', amount: 500000, accountId: 'bank', toAccountId: 'wal' }),
    ];
    expect(summarize(forAccount(list, 'wal'), {}).expenses).toBe(10000);
  });
});

describe('monthlySpending', () => {
  it('returns months oldest first, keeps empty months, uses my share', () => {
    const list = [
      tx('a', { amount: 100000, date: '2026-12-05' }),
      tx('b', { amount: 40000, date: '2026-10-20' }),
      tx('c', { amount: 300000, date: '2026-12-06', split: { payer: 'me', shares: { me: 100000, f1: 200000 } } }),
      tx('d', { type: 'transfer', amount: 999999, toAccountId: 'wal', date: '2026-11-01' }),
      tx('e', { type: 'income', amount: 888888, date: '2026-11-02' }),
    ];
    const s = monthlySpending(list, '2026-12', 4);
    expect(s.map((m) => m.month)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
    expect(s.map((m) => m.total)).toEqual([0, 40000, 0, 200000]);
    expect(s[3].label).toBe('Dec');
  });
  it('crosses a year boundary', () => {
    expect(shiftYearMonth('2026-01', -2)).toBe('2025-11');
    expect(monthlySpending([], '2026-02', 12)[0].month).toBe('2025-03');
  });
});

describe('trendSummary and percentChange', () => {
  it('compares with last month and averages months with data', () => {
    const series = [
      { month: '2026-10', label: 'Oct', total: 10000 },
      { month: '2026-11', label: 'Nov', total: 0 },
      { month: '2026-12', label: 'Dec', total: 5000 },
    ];
    const s = trendSummary(series);
    expect(s.average).toBe(7500);
    expect(s.change).toBeNull();
    expect(percentChange(8000, 10000)).toBe(-20);
    expect(percentChange(12000, 10000)).toBe(20);
    expect(percentChange(5, 0)).toBeNull();
    expect(trendSummary(monthlySpending([], '2026-12', 6)).hasData).toBe(false);
  });
});

describe('accountMonth', () => {
  it('splits cash flow into in, out and transfers', () => {
    const list = [
      tx('a', { type: 'income', amount: 6000000, accountId: 'bank', date: '2026-12-01' }),
      tx('b', { amount: 1500000, accountId: 'bank', categoryId: 'rent', date: '2026-12-02' }),
      tx('c', { amount: 50000, accountId: 'bank', categoryId: 'food', date: '2026-12-03' }),
      tx('d', { type: 'transfer', amount: 200000, accountId: 'bank', toAccountId: 'wal', date: '2026-12-04' }),
      tx('e', { amount: 99999, accountId: 'bank', date: '2026-11-04' }),
    ];
    const m = accountMonth(list, 'bank', '2026-12');
    expect(m.moneyIn).toBe(6000000);
    expect(m.moneyOut).toBe(1550000);
    expect(m.transfersOut).toBe(200000);
    expect(m.transfersIn).toBe(0);
    expect(m.net).toBe(6000000 - 1550000 - 200000);
    expect(m.count).toBe(3);
    expect(m.largestExpense).toBe(1500000);
    expect(m.averageExpense).toBe(775000);
    const w = accountMonth(list, 'wal', '2026-12');
    expect(w.transfersIn).toBe(200000);
    expect(w.net).toBe(200000);
  });
});

describe('top-ups', () => {
  const list = [
    tx('1', { type: 'transfer', amount: 100000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-01' }),
    tx('2', { type: 'transfer', amount: 200000, accountId: 'other', toAccountId: 'wal', date: '2026-11-10' }),
    tx('3', { type: 'transfer', amount: 300000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-19' }),
    tx('4', { type: 'transfer', amount: 999, accountId: 'wal', toAccountId: 'bank', date: '2026-11-20' }),
  ];
  it('computes count, average and gap', () => {
    const s = topUpStats(list, 'wal', '2026-11');
    expect(s.items.map((t) => t.id)).toEqual(['3', '2', '1']);
    expect(s.thisMonth).toBe(3);
    expect(s.averageAmount).toBe(200000);
    expect(s.averageGapDays).toBe(9);
  });
  it('needs two top-ups for a gap', () => {
    expect(topUpStats(list.slice(0, 1), 'wal', '2026-11').averageGapDays).toBeNull();
  });
  it('remembers the last source account', () => {
    expect(lastTopUpSource(list, 'wal')).toBe('bank');
    expect(lastTopUpSource([], 'wal')).toBeUndefined();
  });
});

describe('low balance', () => {
  it('flags wallets below the threshold only when the alert is on', () => {
    const t = [tx('t', { type: 'transfer', amount: 20000, accountId: 'bank', toAccountId: 'wal' })];
    expect(lowBalanceAccounts([bank, wallet], t).map((x) => x.account.id)).toEqual(['wal']);
    expect(lowBalanceAccounts([bank, { ...wallet, lowBalanceAlert: false }], t)).toHaveLength(0);
    const rich = [tx('t', { type: 'transfer', amount: 100000, accountId: 'bank', toAccountId: 'wal' })];
    expect(lowBalanceAccounts([bank, wallet], rich)).toHaveLength(0);
    const custom = { ...wallet, lowBalanceThreshold: 150000 };
    expect(lowBalanceAccounts([bank, custom], rich)).toHaveLength(1);
  });
});

describe('insights', () => {
  const fmt = (p: number) => `₹${p / 100}`;
  const many: Transaction[] = [
    tx('t1', { type: 'transfer', amount: 180000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-02' }),
    tx('t2', { type: 'transfer', amount: 180000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-11' }),
    tx('t3', { type: 'transfer', amount: 180000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-20' }),
    tx('t4', { type: 'transfer', amount: 180000, accountId: 'bank', toAccountId: 'wal', date: '2026-11-29' }),
    ...['2026-11-03', '2026-11-05', '2026-11-12', '2026-11-18', '2026-12-01', '2026-12-02', '2026-12-03'].map((d, i) =>
      tx(`w${i}`, { amount: 10000, accountId: 'wal', categoryId: 'food', date: d }),
    ),
    tx('r1', { amount: 1500000, accountId: 'bank', categoryId: 'rent', date: '2026-12-01' }),
  ];
  it('stays quiet without enough data', () => {
    expect(hasEnoughData(many.slice(0, 3))).toBe(false);
    expect(buildInsights([bank, wallet], cats, many.slice(0, 4), null, '2026-12-05', fmt)).toEqual([]);
    const short = many.filter((t) => t.date >= '2026-12-01');
    expect(hasEnoughData(short)).toBe(false);
  });
  it('writes at most three plain sentences from real data', () => {
    const out = buildInsights([bank, wallet], cats, many, null, '2026-12-05', fmt);
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThanOrEqual(3);
    expect(out[0]).toBe('88% of your daily spends go through Amazon Pay');
    expect(out.some((s) => s.includes('top up Amazon Pay about every 9 days, ₹1800 on average'))).toBe(true);
  });
  it('is scoped to one account', () => {
    const out = buildInsights([bank, wallet], cats, many, 'bank', '2026-12-05', fmt);
    expect(out.every((s) => !s.includes('daily spends'))).toBe(true);
    expect(out.some((s) => s.startsWith('Salary A/c: 1 transaction this month, mostly Rent'))).toBe(true);
  });
});

describe('CSV export', () => {
  it('includes transfer rows with from/to account and account types', async () => {
    const { toCSV } = await import('./exporting');
    const t1 = tx('t1', { type: 'transfer', amount: 200000, accountId: 'bank', toAccountId: 'wal', date: '2026-12-02' });
    const csv = toCSV([t1], [bank, wallet], cats, []);
    const [head, row] = csv.split('\n');
    expect(head).toContain('From account');
    expect(head).toContain('To account');
    expect(head).toContain('From account type');
    expect(row).toContain('transfer');
    expect(row).toContain('Salary A/c');
    expect(row).toContain('Amazon Pay');
    expect(row).toContain('Bank');
    expect(row).toContain('Wallet');
  });
});
