import { accountBalance } from './ledger';
import { ME, effectiveExpense, friendBalances } from './split';
import type { Account, Category, Group, Transaction } from './types';

/**
 * Everything that belongs to a split group, worked out from the plain transaction list:
 * - bills: split expenses tagged with the group
 * - personal: expenses with no split, paid from the group's linked account
 * - settlements: money exchanged with a member of the group
 */

const dateOf = (iso: string) => iso.slice(0, 10);

/** Personal spends only count from the day the group started: its creation or its first bill, whichever is earlier. */
export function groupStartDate(group: Group, transactions: Transaction[]): string {
  let start = dateOf(group.createdAt);
  for (const t of transactions) if (t.split?.groupId === group.id && t.date < start) start = t.date;
  return start;
}

export function personalSpends(transactions: Transaction[], group: Group): Transaction[] {
  if (!group.linkedAccountId) return [];
  const start = groupStartDate(group, transactions);
  return transactions.filter(
    (t) => t.type === 'expense' && !t.split && t.accountId === group.linkedAccountId && t.date >= start,
  );
}

/**
 * The group a settle up belongs to. New ones carry a groupId. Older ones are matched by member:
 * the only group the friend is in, or else the first group where they still owe (or are owed).
 */
export function settlementGroupId(t: Transaction, groups: Group[], transactions: Transaction[]): string | undefined {
  if (t.groupId && groups.some((g) => g.id === t.groupId)) return t.groupId;
  if (!t.friendId) return undefined;
  const candidates = groups.filter((g) => g.memberIds.includes(t.friendId as string));
  if (candidates.length <= 1) return candidates[0]?.id;
  const wanted = t.settleDirection === 'received' ? 1 : -1;
  const open = candidates.find((g) => {
    const bills = transactions.filter((x) => x.type === 'expense' && x.split?.groupId === g.id);
    return Math.sign(friendBalances(bills)[t.friendId as string] ?? 0) === wanted;
  });
  return (open ?? candidates[0]).id;
}

export type GroupItemKind = 'bill' | 'personal' | 'settlement';
export interface GroupItem {
  kind: GroupItemKind;
  txn: Transaction;
}

const newestFirst = (a: Transaction, b: Transaction) =>
  b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

export function groupOverview(transactions: Transaction[], group: Group, groups: Group[]) {
  const bills = transactions.filter((t) => t.type === 'expense' && t.split?.groupId === group.id);
  const personal = personalSpends(transactions, group);
  const settlements = transactions.filter(
    (t) => t.type === 'settlement' && settlementGroupId(t, groups, transactions) === group.id,
  );
  const balances = friendBalances([...bills, ...settlements]);
  const total = bills.reduce((s, t) => s + t.amount, 0);
  const myShare = bills.reduce((s, t) => s + (t.split?.shares[ME] ?? 0), 0);
  const personalTotal = personal.reduce((s, t) => s + t.amount, 0);
  const items: GroupItem[] = [
    ...bills.map((txn) => ({ kind: 'bill' as const, txn })),
    ...personal.map((txn) => ({ kind: 'personal' as const, txn })),
    ...settlements.map((txn) => ({ kind: 'settlement' as const, txn })),
  ].sort((a, b) => newestFirst(a.txn, b.txn));
  return {
    bills,
    personal,
    settlements,
    balances,
    items,
    total,
    count: bills.length,
    myShare,
    personalTotal,
    myTripCost: myShare + personalTotal,
  };
}
export type GroupOverview = ReturnType<typeof groupOverview>;

export type GroupFilter = 'all' | 'bills' | 'settlements' | 'personal';

export function filterGroupItems(
  items: GroupItem[],
  filter: GroupFilter,
  query: string,
  nameOf: (personId: string) => string,
  categoryName: (id?: string) => string,
): GroupItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((it) => {
    if (filter === 'bills' && it.kind !== 'bill') return false;
    if (filter === 'settlements' && it.kind !== 'settlement') return false;
    if (filter === 'personal' && it.kind !== 'personal') return false;
    if (!q) return true;
    const t = it.txn;
    const people = [t.friendId, t.split?.payer, ...Object.keys(t.split?.shares ?? {})]
      .filter((x): x is string => !!x)
      .map(nameOf)
      .join(' ');
    return `${t.description ?? ''} ${categoryName(t.categoryId)} ${people} ${t.amount / 100}`.toLowerCase().includes(q);
  });
}

export type GroupScope = 'all' | 'shared' | 'mine';
export type GroupView = 'category' | 'person' | 'day';

/** What one entry counts for under a scope; 0 when it is left out. */
export function scopedAmount(it: GroupItem, scope: GroupScope): number {
  if (it.kind === 'settlement') return 0;
  if (it.kind === 'personal') return scope === 'shared' ? 0 : it.txn.amount;
  return scope === 'mine' ? effectiveExpense(it.txn) : it.txn.amount;
}

export function groupStats(o: GroupOverview, memberCount: number) {
  const dates = [...o.bills, ...o.personal].map((t) => t.date).sort();
  let days = 1;
  if (dates.length > 1) {
    const [a, b] = [dates[0], dates[dates.length - 1]].map((d) => {
      const [y, m, dd] = d.split('-').map(Number);
      return Date.UTC(y, m - 1, dd);
    });
    days = Math.round((b - a) / 86400000) + 1;
  }
  const together = o.total + o.personalTotal;
  return {
    total: o.total,
    myTripCost: o.myTripCost,
    avgPerPerson: Math.round(o.total / Math.max(1, memberCount)),
    avgPerDay: Math.round(together / days),
    biggest: o.bills.reduce((m, t) => Math.max(m, t.amount), 0),
    days,
  };
}

export interface Slice {
  id: string;
  label: string;
  value: number;
}

export function analysisByCategory(o: GroupOverview, scope: GroupScope, categories: Category[]): Slice[] {
  const map = new Map<string, number>();
  for (const it of o.items) {
    const v = scopedAmount(it, scope);
    if (v > 0) map.set(it.txn.categoryId ?? '', (map.get(it.txn.categoryId ?? '') ?? 0) + v);
  }
  return [...map.entries()]
    .map(([id, value]) => ({ id, value, label: categories.find((c) => c.id === id)?.name ?? 'Other' }))
    .sort((a, b) => b.value - a.value);
}

export interface PersonBar {
  id: string;
  label: string;
  paid: number;
  share: number;
}

/** Who actually paid versus what each person's share was. A big gap means they paid extra. */
export function analysisByPerson(o: GroupOverview, scope: GroupScope, memberIds: string[], nameOf: (id: string) => string): PersonBar[] {
  const ids = scope === 'mine' ? [ME] : [ME, ...memberIds];
  return ids.map((id) => {
    let paid = 0;
    let share = 0;
    for (const t of o.bills) {
      if (t.split?.payer === id) paid += t.amount;
      share += t.split?.shares[id] ?? 0;
    }
    if (id === ME && scope !== 'shared') {
      paid += o.personalTotal;
      share += o.personalTotal;
    }
    return { id, label: nameOf(id), paid, share };
  });
}

export function analysisByDay(o: GroupOverview, scope: GroupScope): Slice[] {
  const map = new Map<string, number>();
  for (const it of o.items) {
    const v = scopedAmount(it, scope);
    if (v > 0) map.set(it.txn.date, (map.get(it.txn.date) ?? 0) + v);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([id, value]) => ({ id, label: id.slice(8), value }));
}

/** Set when `amount` is more than the account holds. Credit cards are exempt: owing is normal there. */
export function overdrawCheck(
  account: Account | undefined,
  transactions: Transaction[],
  amount: number,
  excludeId?: string,
): { name: string; balance: number } | null {
  if (!account || account.type === 'credit_card' || amount <= 0) return null;
  const balance = accountBalance(
    account,
    excludeId ? transactions.filter((t) => t.id !== excludeId) : transactions,
  );
  return amount > balance ? { name: account.name, balance } : null;
}

export const isOverdrawn = (account: Account, transactions: Transaction[]) =>
  account.type !== 'credit_card' && accountBalance(account, transactions) < 0;
