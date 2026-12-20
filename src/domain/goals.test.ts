import { describe, expect, it } from 'vitest';

import { categoryStyle } from './categoryStyle';
import { changeThisMonth, crossedMilestone, goalPercent, goalSaved, jarSavedInPeriod, netWorthSeries, smartLine } from './goals';
import type { Account, Goal, Transaction } from './types';

const jar = (entries: number[], target = 100000): Goal => ({
  id: 'j', name: 'Trip', icon: 'travel', color: 'teal', target, entries: entries.map((amount, i) => ({ id: `e${i}`, date: '2026-12-01', amount })), createdAt: '2026-12-01',
});

describe('jar progress', () => {
  it('sums deposits and withdrawals', () => {
    expect(goalSaved(jar([6000000, -1000000]))).toBe(5000000);
    expect(goalSaved(jar([-500]))).toBe(0);
    expect(goalPercent(jar([60000]))).toBe(60);
    expect(goalPercent(jar([300000]))).toBe(100);
  });
  it('detects milestones once', () => {
    expect(crossedMilestone(10, 30)).toBe(25);
    expect(crossedMilestone(30, 40)).toBeNull();
    expect(crossedMilestone(40, 100)).toBe(100);
    expect(crossedMilestone(10, 60, 50)).toBeNull();
  });
  it('writes the monthly line', () => {
    const g = { ...jar([100000], 4000000), targetDate: '2027-08-15' };
    expect(smartLine(g, '2026-12-20', (p) => `₹${p / 100}`)).toBe('Save ₹4875/month to reach this by Aug 2027');
    expect(smartLine({ ...g, targetDate: undefined }, '2026-12-20', String)).toBeNull();
    expect(smartLine(jar([200000], 100000), '2026-12-20', String)).toBeNull();
  });
});

describe('jars and the Saved stat', () => {
  const ts: Transaction[] = [
    { id: 'x', type: 'expense', amount: 1000, accountId: 'a', date: '2026-12-02', createdAt: '' },
    { id: 'y', type: 'transfer', amount: 2000, accountId: 'a', toAccountId: 'b', date: '2026-12-03', createdAt: '' },
  ];
  it('counts markers and transfers but not Saving expenses', () => {
    const g: Goal = {
      ...jar([]),
      entries: [
        { id: '1', date: '2026-12-01', amount: 500 },
        { id: '2', date: '2026-12-02', amount: 1000, txnId: 'x' },
        { id: '3', date: '2026-12-03', amount: 2000, txnId: 'y' },
        { id: '4', date: '2026-11-03', amount: 9999 },
      ],
    };
    expect(jarSavedInPeriod([g], ts, { from: '2026-12-01', to: '2026-12-31' })).toBe(2500);
  });
});

describe('net worth chart data', () => {
  const accounts: Account[] = [
    { id: 'a', name: 'Bank', type: 'checking', openingBalance: 100000, includeInTotal: true, createdAt: '' },
    { id: 'cc', name: 'Card', type: 'credit_card', openingBalance: 0, includeInTotal: true, createdAt: '' },
  ];
  const ts: Transaction[] = [
    { id: '1', type: 'income', amount: 50000, accountId: 'a', date: '2026-12-05', createdAt: '' },
    { id: '2', type: 'expense', amount: 20000, accountId: 'cc', date: '2026-12-10', createdAt: '' },
  ];
  it('ends at the current net worth and starts earlier', () => {
    const s = netWorthSeries(accounts, ts, '1M', '2026-12-20');
    expect(s).toHaveLength(16);
    expect(s[s.length - 1]).toEqual({ date: '2026-12-20', value: 130000 });
    expect(s[0].value).toBe(100000);
  });
  it('can show one account', () => {
    expect(netWorthSeries(accounts, ts, '1W', '2026-12-20', accounts[1]).at(-1)?.value).toBe(20000);
  });
  it('reports the month change', () => {
    expect(changeThisMonth(accounts, ts, '2026-12-20')).toBe(30000);
    expect(changeThisMonth(accounts, ts, '2026-12-20', accounts[0])).toBe(50000);
  });
});

describe('category style', () => {
  it('gives built-in and custom categories an icon and colour', () => {
    expect(categoryStyle({ id: 'food' })).toEqual({ icon: 'food', color: 'orange' });
    expect(categoryStyle({ id: 'c_abc' }).icon).toBe('other');
    expect(categoryStyle({ id: 'c_abc', icon: 'gifts', color: 'red' })).toEqual({ icon: 'gifts', color: 'red' });
    expect(categoryStyle({ id: 'c_abc' })).toEqual(categoryStyle({ id: 'c_abc' }));
  });
});
