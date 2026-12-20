import { accountBalance, totalBalance } from './ledger';
import { monthLabel } from './dates';
import type { Account, Goal, Period, Transaction } from './types';

export const MILESTONES = [25, 50, 75, 100] as const;

export const goalSaved = (g: Goal): number => Math.max(0, g.entries.reduce((s, e) => s + e.amount, 0));

export const goalPercent = (g: Goal): number => (g.target <= 0 ? 0 : Math.min(100, Math.floor((goalSaved(g) / g.target) * 100)));

/** The highest milestone (25/50/75/100) reached at this percentage, or 0. */
export const milestoneFor = (pct: number): number => [...MILESTONES].reverse().find((m) => pct >= m) ?? 0;

/** A new milestone crossed when going from `before` to `after` percent, or null. */
export function crossedMilestone(before: number, after: number, celebrated = 0): number | null {
  const m = milestoneFor(after);
  return m > milestoneFor(before) && m > celebrated ? m : null;
}

const monthsBetween = (fromISO: string, toISO: string) => {
  const [fy, fm] = fromISO.split('-').map(Number);
  const [ty, tm] = toISO.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

/** "Save ₹5,000/month to reach this by Aug 2027", or null when there is no date or the jar is full. */
export function smartLine(g: Goal, today: string, fmt: (paise: number) => string): string | null {
  const left = g.target - goalSaved(g);
  if (!g.targetDate || left <= 0) return null;
  const months = Math.max(1, monthsBetween(today, g.targetDate));
  const [y, m] = g.targetDate.split('-').map(Number);
  const per = Math.ceil(left / months / 100) * 100;
  return `Save ${fmt(per)}/month to reach this by ${monthLabel(y, m - 1).replace(/^(\w{3})\w*/, '$1')}`;
}

/** Jar deposits in the period that did not already show up as a "Saving" expense: plain markers and transfers. */
export function jarSavedInPeriod(goals: Goal[], transactions: Transaction[], period: Period): number {
  const byId = new Map(transactions.map((t) => [t.id, t]));
  let sum = 0;
  for (const g of goals) {
    for (const e of g.entries) {
      if (period.from && e.date < period.from) continue;
      if (period.to && e.date > period.to) continue;
      const t = e.txnId ? byId.get(e.txnId) : undefined;
      if (e.txnId && t && t.type !== 'transfer') continue; // a Saving expense: already counted as Saved
      sum += e.amount;
    }
  }
  return sum;
}

export type NetRange = '1W' | '1M' | '6M' | '1Y';
export const NET_RANGES: NetRange[] = ['1W', '1M', '6M', '1Y'];
const RANGE_DAYS: Record<NetRange, number> = { '1W': 7, '1M': 30, '6M': 182, '1Y': 365 };
const RANGE_POINTS: Record<NetRange, number> = { '1W': 7, '1M': 16, '6M': 26, '1Y': 26 };

const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface NetPoint {
  date: string;
  value: number;
}

/**
 * Net worth (accounts included in the total, cards subtracted) over time. With `account`, that account's balance.
 * Each point is the balance at the end of that day.
 */
export function netWorthSeries(
  accounts: Account[],
  transactions: Transaction[],
  range: NetRange,
  today: string,
  account?: Account | null,
): NetPoint[] {
  const end = toDate(today);
  const start = new Date(end);
  start.setDate(start.getDate() - RANGE_DAYS[range]);
  const n = RANGE_POINTS[range];
  const out: NetPoint[] = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(start.getTime() + ((end.getTime() - start.getTime()) * i) / (n - 1));
    const date = i === n - 1 ? today : iso(d);
    const upTo = transactions.filter((t) => t.date <= date);
    out.push({ date, value: account ? accountBalance(account, upTo) : totalBalance(accounts, upTo) });
  }
  return out;
}

/** Change in the balance since the last day of last month. */
export function changeThisMonth(accounts: Account[], transactions: Transaction[], today: string, account?: Account | null): number {
  const first = today.slice(0, 7) + '-01';
  const lastMonthEnd = iso(new Date(toDate(first).getTime() - 86400000));
  const at = (list: Transaction[]) => (account ? accountBalance(account, list) : totalBalance(accounts, list));
  return at(transactions) - at(transactions.filter((t) => t.date <= lastMonthEnd));
}
