import { describe, expect, it } from 'vitest';

import {
  analysisByCategory,
  analysisByDay,
  analysisByPerson,
  filterGroupItems,
  groupOverview,
  groupStats,
  isOverdrawn,
  overdrawCheck,
  settlementGroupId,
} from './groups';
import { accountBalance } from './ledger';
import type { Account, Category, Group, Transaction } from './types';

const trip: Account = { id: 'trip', name: 'Hyderabad Trip', type: 'wallet', openingBalance: 500000, includeInTotal: true, createdAt: '2026-12-01' };
const card: Account = { id: 'cc', name: 'Card', type: 'credit_card', openingBalance: 0, includeInTotal: true, createdAt: '2026-12-01' };
const group: Group = { id: 'g', name: 'Hyderabad', memberIds: ['a', 'b', 'c'], linkedAccountId: 'trip', createdAt: '2026-12-10T08:00:00.000Z' };
const cats: Category[] = [
  { id: 'food', name: 'Food', group: 'need', isDefault: true },
  { id: 'travel', name: 'Travel', group: 'want', isDefault: true },
];
let n = 0;
const tx = (o: Partial<Transaction>): Transaction => ({
  id: `x${++n}`, type: 'expense', amount: 0, accountId: 'trip', date: '2026-12-12', createdAt: `2026-12-12T0${n % 9}:00:00.000Z`, ...o,
});
// A ₹8,096 dinner split equally 4 ways (₹2,024 each), paid by you.
const dinner = tx({ amount: 809600, categoryId: 'food', split: { payer: 'me', groupId: 'g', shares: { me: 202400, a: 202400, b: 202400, c: 202400 } } });
const rickshaw = tx({ amount: 20000, categoryId: 'travel', description: 'Rickshaw', date: '2026-12-13' });
const settle = tx({ type: 'settlement', amount: 202400, friendId: 'a', settleDirection: 'received', date: '2026-12-14' });

describe('group overview (Hyderabad scenario)', () => {
  const all = [dinner, rickshaw, settle];
  const o = groupOverview(all, group, [group]);
  it('attaches the personal spend from the linked account without touching balances', () => {
    expect(o.personal.map((t) => t.description)).toEqual(['Rickshaw']);
    expect(o.total).toBe(809600);
    expect(o.myShare).toBe(202400);
    expect(o.myTripCost).toBe(222400);
    expect(o.balances.b).toBe(202400);
  });
  it('applies the settle up so the friend shows settled', () => {
    expect(o.settlements).toHaveLength(1);
    expect(o.balances.a).toBe(0);
  });
  it('lists newest first with every kind', () => {
    expect(o.items.map((i) => i.kind)).toEqual(['settlement', 'personal', 'bill']);
  });
  it('does nothing when no account is linked, or for spends before the group started', () => {
    expect(groupOverview(all, { ...group, linkedAccountId: undefined }, [group]).personal).toHaveLength(0);
    const early = tx({ amount: 100, date: '2026-11-01' });
    expect(groupOverview([early], group, [group]).personal).toHaveLength(0);
  });
  it("leaves the account's own balance alone", () => {
    expect(accountBalance(trip, [rickshaw])).toBe(480000);
  });
});

describe('settle up attribution', () => {
  const g2: Group = { id: 'g2', name: 'Flat', memberIds: ['a'], createdAt: '2026-11-01T00:00:00.000Z' };
  const bill2 = tx({ amount: 100000, split: { payer: 'me', groupId: 'g2', shares: { me: 50000, a: 50000 } } });
  it('prefers an explicit group', () => {
    expect(settlementGroupId({ ...settle, groupId: 'g2' }, [group, g2], [])).toBe('g2');
  });
  it('picks the group where the friend still owes you', () => {
    expect(settlementGroupId(settle, [group, g2], [bill2])).toBe('g2');
    expect(settlementGroupId(settle, [group, g2], [dinner])).toBe('g');
  });
  it('ignores people outside every group', () => {
    expect(settlementGroupId({ ...settle, friendId: 'zzz' }, [group], [])).toBeUndefined();
  });
});

describe('filters and search', () => {
  const o = groupOverview([dinner, rickshaw, settle], group, [group]);
  const nameOf = (id: string) => ({ me: 'You', a: 'Aditya', b: 'Bala', c: 'Chet' })[id] ?? id;
  const cat = (id?: string) => cats.find((c) => c.id === id)?.name ?? 'Other';
  it('filters by kind', () => {
    expect(filterGroupItems(o.items, 'bills', '', nameOf, cat)).toHaveLength(1);
    expect(filterGroupItems(o.items, 'settlements', '', nameOf, cat)).toHaveLength(1);
    expect(filterGroupItems(o.items, 'personal', '', nameOf, cat)).toHaveLength(1);
  });
  it('searches note, category, person and amount', () => {
    expect(filterGroupItems(o.items, 'all', 'rick', nameOf, cat)).toHaveLength(1);
    expect(filterGroupItems(o.items, 'all', 'food', nameOf, cat)).toHaveLength(1);
    expect(filterGroupItems(o.items, 'all', 'aditya', nameOf, cat)).toHaveLength(2);
    expect(filterGroupItems(o.items, 'all', '200', nameOf, cat)).toHaveLength(1);
  });
});

describe('analysis', () => {
  const o = groupOverview([dinner, rickshaw, settle], group, [group]);
  const nameOf = (id: string) => (id === 'me' ? 'You' : id);
  it('stats', () => {
    const s = groupStats(o, 4);
    expect(s.total).toBe(809600);
    expect(s.avgPerPerson).toBe(202400);
    expect(s.biggest).toBe(809600);
    expect(s.days).toBe(2);
    expect(s.avgPerDay).toBe(414800);
  });
  it('by category respects scope', () => {
    expect(analysisByCategory(o, 'all', cats).map((s) => [s.label, s.value])).toEqual([['Food', 809600], ['Travel', 20000]]);
    expect(analysisByCategory(o, 'shared', cats).map((s) => s.label)).toEqual(['Food']);
    expect(analysisByCategory(o, 'mine', cats).map((s) => [s.label, s.value])).toEqual([['Food', 202400], ['Travel', 20000]]);
  });
  it('by person shows paid versus share', () => {
    const rows = analysisByPerson(o, 'shared', ['a', 'b', 'c'], nameOf);
    expect(rows[0]).toMatchObject({ label: 'You', paid: 809600, share: 202400 });
    expect(rows[1]).toMatchObject({ label: 'a', paid: 0, share: 202400 });
    expect(analysisByPerson(o, 'mine', ['a'], nameOf)).toHaveLength(1);
    expect(analysisByPerson(o, 'all', ['a'], nameOf)[0]).toMatchObject({ paid: 829600, share: 222400 });
  });
  it('by day', () => {
    expect(analysisByDay(o, 'all')).toEqual([{ id: '2026-12-12', label: '12', value: 809600 }, { id: '2026-12-13', label: '13', value: 20000 }]);
    expect(analysisByDay(o, 'shared')).toHaveLength(1);
  });
});

describe('overdraw warning', () => {
  it('warns when the amount is more than the balance', () => {
    const spent = [tx({ amount: 485000 })]; // leaves ₹150
    expect(overdrawCheck(trip, spent, 20000)).toEqual({ name: 'Hyderabad Trip', balance: 15000 });
    expect(overdrawCheck(trip, spent, 15000)).toBeNull();
  });
  it('ignores the transaction being edited', () => {
    const spent = tx({ amount: 485000 });
    expect(overdrawCheck(trip, [spent], 485000, spent.id)).toBeNull();
  });
  it('exempts credit cards and flags overdrawn accounts', () => {
    expect(overdrawCheck(card, [], 999999)).toBeNull();
    expect(isOverdrawn(trip, [tx({ amount: 600000 })])).toBe(true);
    expect(isOverdrawn(card, [tx({ accountId: 'cc', amount: 600000 })])).toBe(false);
  });
});
