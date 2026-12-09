import { accountBalance } from './ledger';
import { addDaysISO } from './dates';
import { DEFAULT_LOW_BALANCE } from './defaults';
import { effectiveExpense } from './split';
import type { Account, Category, Transaction } from './types';

/**
 * Per-account views. Spending always means "my share of expenses" and never includes transfers,
 * so topping up a wallet is never counted as money spent.
 */

/** Everything that touches the account: paid from it, received into it, or transferred to it. */
export const forAccount = (transactions: Transaction[], accountId: string | null): Transaction[] =>
  accountId === null ? transactions : transactions.filter((t) => t.accountId === accountId || t.toAccountId === accountId);

const monthOf = (iso: string) => iso.slice(0, 7);

export function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const shortMonthName = (ym: string) => SHORT_MONTHS[Number(ym.slice(5, 7)) - 1];
export const longMonthName = (ym: string) => LONG_MONTHS[Number(ym.slice(5, 7)) - 1];
export const monthTitle = (ym: string) => `${shortMonthName(ym)} ${ym.slice(0, 4)}`;

export interface MonthSpend {
  month: string; // YYYY-MM
  label: string; // "Dec"
  total: number; // paise
}

/** Expense totals for the `months` months ending at `endMonth`, oldest first. Zero months are kept. */
export function monthlySpending(transactions: Transaction[], endMonth: string, months: number): MonthSpend[] {
  const totals = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const m = monthOf(t.date);
    totals.set(m, (totals.get(m) ?? 0) + effectiveExpense(t));
  }
  const out: MonthSpend[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftYearMonth(endMonth, -i);
    out.push({ month, label: shortMonthName(month), total: totals.get(month) ?? 0 });
  }
  return out;
}

/** Percent change from `previous` to `current`, or null when there is nothing to compare with. */
export const percentChange = (current: number, previous: number): number | null =>
  previous <= 0 ? null : Math.round(((current - previous) / previous) * 100);

export function trendSummary(series: MonthSpend[]) {
  const current = series[series.length - 1];
  const previous = series.length > 1 ? series[series.length - 2] : undefined;
  const monthsWithData = series.filter((s) => s.total > 0);
  const average = monthsWithData.length === 0 ? 0 : Math.round(monthsWithData.reduce((s, m) => s + m.total, 0) / monthsWithData.length);
  return {
    current: current?.total ?? 0,
    previous: previous?.total ?? 0,
    change: previous ? percentChange(current.total, previous.total) : null,
    average,
    hasData: monthsWithData.length > 0,
  };
}

export interface AccountMonth {
  moneyIn: number;
  moneyOut: number;
  transfersIn: number;
  transfersOut: number;
  net: number;
  count: number;
  averageExpense: number;
  largestExpense: number;
}

/** Cash-flow view of one account for one month (YYYY-MM). Money out is what actually left the account. */
export function accountMonth(transactions: Transaction[], accountId: string, month: string): AccountMonth {
  const r: AccountMonth = { moneyIn: 0, moneyOut: 0, transfersIn: 0, transfersOut: 0, net: 0, count: 0, averageExpense: 0, largestExpense: 0 };
  let expenseCount = 0;
  for (const t of transactions) {
    if (monthOf(t.date) !== month) continue;
    if (t.type === 'transfer') {
      if (t.accountId === accountId) r.transfersOut += t.amount;
      if (t.toAccountId === accountId) r.transfersIn += t.amount;
      continue;
    }
    if (t.accountId !== accountId) continue;
    r.count += 1;
    if (t.type === 'income' || (t.type === 'settlement' && t.settleDirection === 'received')) r.moneyIn += t.amount;
    else {
      r.moneyOut += t.amount;
      if (t.type === 'expense') {
        expenseCount += 1;
        r.largestExpense = Math.max(r.largestExpense, t.amount);
      }
    }
  }
  const spentOnExpenses = transactions
    .filter((t) => t.type === 'expense' && t.accountId === accountId && monthOf(t.date) === month)
    .reduce((s, t) => s + t.amount, 0);
  r.averageExpense = expenseCount === 0 ? 0 : Math.round(spentOnExpenses / expenseCount);
  r.net = r.moneyIn - r.moneyOut + r.transfersIn - r.transfersOut;
  return r;
}

export interface TopUpStats {
  items: Transaction[]; // newest first
  thisMonth: number;
  averageAmount: number;
  /** Average days between top-ups, or null with fewer than two. */
  averageGapDays: number | null;
}

const daysBetween = (a: string, b: string) => {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
};

export function topUpStats(transactions: Transaction[], walletId: string, month: string): TopUpStats {
  const items = transactions
    .filter((t) => t.type === 'transfer' && t.toAccountId === walletId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const thisMonth = items.filter((t) => monthOf(t.date) === month).length;
  const averageAmount = items.length === 0 ? 0 : Math.round(items.reduce((s, t) => s + t.amount, 0) / items.length);
  let averageGapDays: number | null = null;
  if (items.length >= 2) {
    averageGapDays = Math.max(1, Math.round(daysBetween(items[items.length - 1].date, items[0].date) / (items.length - 1)));
  }
  return { items, thisMonth, averageAmount, averageGapDays };
}

/** The account that funded the most recent top-up of this wallet, if any. */
export function lastTopUpSource(transactions: Transaction[], walletId: string): string | undefined {
  return topUpStats(transactions, walletId, '').items[0]?.accountId;
}

export const lowBalanceThreshold = (a: Account) => a.lowBalanceThreshold ?? DEFAULT_LOW_BALANCE;

/** Wallets whose alert is on and whose balance is below the threshold. */
export function lowBalanceAccounts(accounts: Account[], transactions: Transaction[]) {
  return accounts
    .filter((a) => a.type === 'wallet' && a.lowBalanceAlert)
    .map((a) => ({ account: a, balance: accountBalance(a, transactions) }))
    .filter((x) => x.balance < lowBalanceThreshold(x.account));
}

/** True when the entry is dated within the last `days` days of `today`. */
export const isRecent = (iso: string, today: string, days: number) => iso >= addDaysISO(today, -days) && iso <= today;

/** Enough history for insights: at least 5 entries spread over at least a month. */
export function hasEnoughData(transactions: Transaction[]): boolean {
  const real = transactions.filter((t) => t.type !== 'transfer');
  if (real.length < 5) return false;
  const dates = real.map((t) => t.date).sort();
  return daysBetween(dates[0], dates[dates.length - 1]) >= 28;
}

const joinNames = (names: string[]) => (names.length <= 1 ? (names[0] ?? '') : `${names[0]} & ${names[1]}`);

/**
 * Short, plain insight sentences worked out from real data only (never more than three).
 * `accountId` is null for "All accounts".
 */
export function buildInsights(
  accounts: Account[],
  categories: Category[],
  transactions: Transaction[],
  accountId: string | null,
  today: string,
  fmt: (paise: number) => string,
): string[] {
  // Enough history overall (5+ entries over a month); each card still needs its own data.
  if (!hasEnoughData(transactions)) return [];
  const out: string[] = [];
  const thisMonth = today.slice(0, 7);
  const lastMonth = shiftYearMonth(thisMonth, -1);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const wallets = accounts.filter((a) => a.type === 'wallet');

  // 1. How much daily spending runs through a wallet (All accounts only)
  if (accountId === null && wallets.length > 0) {
    const expenses = transactions.filter((t) => t.type === 'expense' && t.accountId);
    if (expenses.length >= 5) {
      const best = wallets
        .map((w) => ({ w, n: expenses.filter((t) => t.accountId === w.id).length }))
        .sort((a, b) => b.n - a.n)[0];
      const pct = Math.round((best.n / expenses.length) * 100);
      if (pct >= 40) out.push(`${pct}% of your daily spends go through ${best.w.name}`);
    }
  }

  // 2. Top-up rhythm
  const topUpWallets = accountId === null ? wallets : wallets.filter((w) => w.id === accountId);
  for (const w of topUpWallets) {
    const s = topUpStats(transactions, w.id, thisMonth);
    if (s.items.length >= 3 && s.averageGapDays !== null) {
      out.push(`You top up ${w.name} about every ${s.averageGapDays} ${s.averageGapDays === 1 ? 'day' : 'days'}, ${fmt(s.averageAmount)} on average`);
      break;
    }
  }

  // 3. Spending this month versus last month, per account
  const targets = accountId === null ? accounts : accounts.filter((a) => a.id === accountId);
  for (const a of targets) {
    const own = transactions.filter((t) => t.accountId === a.id);
    const cur = monthlySpending(own, thisMonth, 1)[0].total;
    const prev = monthlySpending(own, lastMonth, 1)[0].total;
    const change = percentChange(cur, prev);
    if (change !== null && Math.abs(change) >= 5) {
      out.push(`${a.name} spending is ${Math.abs(change)}% ${change > 0 ? 'higher' : 'lower'} than last month`);
    }
  }

  // 4. What an account is mostly used for this month
  for (const a of targets) {
    const mine = transactions.filter((t) => t.accountId === a.id && t.type !== 'transfer' && monthOf(t.date) === thisMonth);
    if (mine.length === 0) continue;
    const totals = new Map<string, number>();
    for (const t of mine) {
      if (t.type === 'expense' && t.categoryId) totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount);
    }
    const top = [...totals.entries()].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([id]) => catName.get(id) ?? 'Other');
    out.push(`${a.name}: ${mine.length} ${mine.length === 1 ? 'transaction' : 'transactions'} this month${top.length ? `, mostly ${joinNames(top)}` : ''}`);
  }

  return out.slice(0, 3);
}
