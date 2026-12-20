/** All money is stored as integer paise (1 rupee = 100 paise) to avoid float errors. */

export type AccountType =
  | 'checking'
  | 'saving'
  | 'investment'
  | 'cash'
  | 'wallet'
  | 'credit_card';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** Balance when the account was added. For a credit card this is the amount already owed. */
  openingBalance: number;
  /** Whether this account counts toward the Dashboard "Total Balance". */
  includeInTotal: boolean;
  /** Wallets only: show a banner when the balance drops below the threshold. */
  lowBalanceAlert?: boolean;
  /** Paise. Defaults to ₹300 when the alert is on. */
  lowBalanceThreshold?: number;
  createdAt: string;
  /** Last change, ISO time. Used to merge edits made on different devices. */
  updatedAt?: string;
}

/** Saved = Saving and Investment categories. Custom categories are need or want only. */
export type CategoryGroup = 'need' | 'want' | 'saved';

export type CategoryIconKey =
  | 'food' | 'transport' | 'shopping' | 'bills' | 'entertainment' | 'investment' | 'rent' | 'health' | 'education'
  | 'gifts' | 'travel' | 'mobile' | 'fuel' | 'cafe' | 'fitness' | 'goal' | 'groceries' | 'other';
export type CategoryColorKey = 'orange' | 'blue' | 'pink' | 'yellow' | 'purple' | 'green' | 'teal' | 'red';

export interface Category {
  id: string;
  name: string;
  group: CategoryGroup;
  /** Symbol and colour shown everywhere. Older categories get defaults from `categoryStyle`. */
  icon?: CategoryIconKey;
  color?: CategoryColorKey;
  /** Warn when this month's spending passes 80% of the budget. */
  alertAt80?: boolean;
  /** Optional monthly budget in paise. */
  budget?: number;
  isDefault: boolean;
  updatedAt?: string;
}

export type TxnType = 'expense' | 'income' | 'transfer' | 'settlement';
export type PaymentMethod = 'online' | 'offline' | 'credit_card';
export type NeedWant = 'need' | 'want';
export type InvestmentKind = 'mutual_funds' | 'stocks' | 'gold' | 'fd' | 'rd' | 'other';

export interface Transaction {
  id: string;
  type: TxnType;
  /** Always positive, in paise. */
  amount: number;
  /** Pay-from account for expenses and transfers, receiving account for income. */
  accountId: string;
  /** Receiving account for transfers. */
  toAccountId?: string;
  categoryId?: string;
  description?: string;
  paymentMethod?: PaymentMethod;
  /** Overrides the category's group for the Need / Want split. */
  needWant?: NeedWant;
  investmentKind?: InvestmentKind;
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** Present when the bill was shared with friends. `amount` is then the full bill. */
  split?: SplitInfo;
  /** Settlements only: the friend money was received from or paid to. */
  friendId?: string;
  settleDirection?: 'received' | 'paid';
  /** Settlements only: the group this payment belongs to. Older settle ups without it are matched by member. */
  groupId?: string;
  createdAt: string;
  updatedAt?: string;
}

/** Who paid and how the bill is divided. Person ids are 'me' or a friend id. */
export interface SplitInfo {
  payer: string;
  /** Paise per person; always adds up to the transaction amount. */
  shares: Record<string, number>;
  groupId?: string;
}

export interface Friend {
  id: string;
  name: string;
  /** Optional contact details, kept so the friend can be linked to their own login later. */
  phone?: string;
  email?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Group {
  id: string;
  name: string;
  memberIds: string[];
  /** Expenses paid from this account are attached to the group automatically. */
  linkedAccountId?: string;
  createdAt: string;
  updatedAt?: string;
}

export type Frequency = 'weekly' | 'monthly' | 'yearly';

/** A repeating entry (rent, EMI, SIP, salary...). Creates real transactions as they fall due. */
export interface RecurringRule {
  id: string;
  template: Omit<NewTransaction, 'date' | 'split' | 'friendId' | 'settleDirection'>;
  frequency: Frequency;
  /** Day of month the rule was created on, so month-end dates do not drift. */
  anchorDay: number;
  nextDate: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type NewTransaction = Omit<Transaction, 'id' | 'createdAt'>;

/** Inclusive date range of YYYY-MM-DD strings. A missing bound means unbounded. */
export interface Period {
  from?: string;
  to?: string;
}

/** One deposit into (positive) or withdrawal from (negative) a savings jar. */
export interface GoalEntry {
  id: string;
  date: string;
  /** Paise. Negative for a withdrawal. */
  amount: number;
  /** The transaction created in an account for this entry, if money was moved. */
  txnId?: string;
}

/** A savings jar. */
export interface Goal {
  id: string;
  name: string;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  /** Paise. */
  target: number;
  targetDate?: string;
  linkedAccountId?: string;
  entries: GoalEntry[];
  /** Highest milestone already celebrated: 0, 25, 50, 75 or 100. */
  celebrated?: number;
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}
