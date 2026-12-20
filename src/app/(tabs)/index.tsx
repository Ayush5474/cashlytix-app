import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { monthBudgets } from "@/domain/budgets";
import { PERIOD_OPTIONS, periodFor, type PeriodId } from "@/domain/dates";
import { accountBalance, totalBalance } from "@/domain/ledger";
import { changeThisMonth, goalPercent, goalSaved, jarSavedInPeriod, netWorthSeries, type NetRange } from "@/domain/goals";
import {
  buildInsights,
  forAccount,
  lowBalanceAccounts,
  lowBalanceThreshold,
  monthlySpending,
} from "@/domain/accountInsights";
import { todayISO } from "@/domain/dates";
import { formatINR } from "@/domain/money";
import {
  needWantSaved,
  recentTransactions,
  spendByCategory,
  summarize,
} from "@/domain/selectors";
import { friendBalances, splitTotals } from "@/domain/split";
import { useStore } from "@/store/useStore";
import {
  Button,
  Card,
  Chip,
  Empty,
  Fab,
  Header,
  Reveal,
  Row,
  Screen,
  SectionTitle,
  T,
} from "@/ui/components";
import { Donut, sliceColor } from "@/ui/Donut";
import {
  AccountChips,
  InsightCards,
  MonthlyChart,
  useAccountFilter,
} from "@/ui/AccountUi";
import { Icon } from "@/ui/Icon";
import { CategoryTile } from "@/ui/CategoryTile";
import { SavingsJar } from "@/ui/Jar";
import { NetWorthCard } from "@/ui/NetWorth";
import { formatCompactINR } from "@/domain/money";
import { useCountUp, useProgress } from "@/ui/motion";
import { TransactionRow } from "@/ui/TransactionRow";
import { groupColor, radius, useTheme } from "@/ui/theme";

function Bar({
  ratio,
  color,
  height = 8,
}: {
  ratio: number;
  color: string;
  height?: number;
}) {
  const t = useTheme();
  const p = useProgress(ratio, 700);
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: t.track,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height,
          width: `${Math.min(ratio, 1) * p * 100}%`,
          backgroundColor: color,
          borderRadius: height / 2,
        }}
      />
    </View>
  );
}

function HomeHeader({ greeting, initials, alerts }: { greeting: string; initials: string; alerts: number }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const btn = {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
  };
  return (
    <View style={{ alignItems: "center", paddingTop: insets.top }}>
      <View
        style={{
          width: "100%",
          maxWidth: 720,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 4,
        }}
      >
        <Pressable
          testID="avatar"
          accessibilityLabel="Profile and settings"
          onPress={() => router.push("/profile")}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: t.primarySoft, alignItems: "center", justifyContent: "center" }}
        >
          <T weight="700" color={t.primary}>
            {initials}
          </T>
        </Pressable>
        <View style={{ flex: 1 }}>
          <T size={12} color={t.muted}>
            Welcome back
          </T>
          <T size={18} weight="700" numberOfLines={1} testID="greeting">
            {greeting}
          </T>
        </View>
        <Pressable testID="home-search" accessibilityLabel="Search" onPress={() => router.navigate({ pathname: "/transactions", params: { find: String(Date.now()) } })} style={btn}>
          <Icon name="search" size={20} color={t.text} />
        </Pressable>
        <Pressable testID="home-bell" accessibilityLabel="Notifications" onPress={() => router.push("/alerts")} style={btn}>
          <Icon name="bell" size={20} color={t.text} />
          {alerts > 0 && (
            <View style={{ position: "absolute", top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: t.expense }} />
          )}
        </Pressable>
        <Pressable testID="home-settings" accessibilityLabel="Settings" onPress={() => router.navigate("/more")} style={btn}>
          <Icon name="settings" size={20} color={t.text} />
        </Pressable>
      </View>
    </View>
  );
}

export default function Dashboard() {
  const t = useTheme();
  const accounts = useStore((s) => s.accounts);
  const categories = useStore((s) => s.categories);
  const transactions = useStore((s) => s.transactions);
  const friends = useStore((s) => s.friends);
  const monthlyBudget = useStore((s) => s.monthlyBudget);
  const addAccount = useStore((s) => s.addAccount);

  const [periodId, setPeriodId] = useState<PeriodId>("this_month");
  const [selected, setSelected] = useState<string | null>(null);
  const [chartMonths, setChartMonths] = useState<6 | 12>(6);
  const [range, setRange] = useState<NetRange>("1M");
  const [allCats, setAllCats] = useState(false);
  const goals = useStore((s) => s.goals);
  const userName = useStore((s) => s.settings.name);
  const filterAccount = useAccountFilter();
  const filterId = filterAccount?.id ?? null;
  const scoped = useMemo(
    () => forAccount(transactions, filterId),
    [transactions, filterId],
  );

  const period = useMemo(() => periodFor(periodId), [periodId]);
  const summary = useMemo(() => summarize(scoped, period), [scoped, period]);
  const byCategory = useMemo(
    () => spendByCategory(scoped, categories, period),
    [scoped, categories, period],
  );
  const nws = useMemo(
    () => needWantSaved(scoped, categories, period),
    [scoped, categories, period],
  );
  const recent = useMemo(() => recentTransactions(scoped, 5), [scoped]);
  const budgets = useMemo(
    () => monthBudgets(transactions, categories, monthlyBudget),
    [transactions, categories, monthlyBudget],
  );
  const split = useMemo(
    () => splitTotals(friendBalances(transactions)),
    [transactions],
  );
  const balance = useCountUp(
    filterAccount
      ? accountBalance(filterAccount, transactions)
      : totalBalance(accounts, transactions),
  );
  const today = todayISO();
  const trend = useMemo(
    () =>
      monthlySpending(
        scoped.filter((x) => !filterId || x.accountId === filterId),
        today.slice(0, 7),
        12,
      ),
    [scoped, filterId, today],
  );
  const insights = useMemo(
    () =>
      filterId
        ? []
        : buildInsights(
            accounts,
            categories,
            transactions,
            null,
            today,
            formatINR,
          ),
    [filterId, accounts, categories, transactions, today],
  );
  const low = useMemo(
    () => lowBalanceAccounts(accounts, transactions),
    [accounts, transactions],
  );

  const monthPeriod = useMemo(() => periodFor("this_month"), []);
  const monthSummary = useMemo(() => summarize(scoped, monthPeriod), [scoped, monthPeriod]);
  const monthNws = useMemo(() => needWantSaved(scoped, categories, monthPeriod), [scoped, categories, monthPeriod]);
  const monthSaved = monthNws.saved + (filterId ? 0 : jarSavedInPeriod(goals, transactions, monthPeriod));
  const monthCats = useMemo(() => spendByCategory(scoped, categories, monthPeriod), [scoped, categories, monthPeriod]);
  const series = useMemo(
    () => netWorthSeries(accounts, transactions, range, todayISO(), filterAccount),
    [accounts, transactions, range, filterAccount],
  );
  const netValue = filterAccount ? accountBalance(filterAccount, transactions) : totalBalance(accounts, transactions);
  const netChange = useMemo(
    () => changeThisMonth(accounts, transactions, todayISO(), filterAccount),
    [accounts, transactions, filterAccount],
  );
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const initials =
    (userName ?? "")
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "C";
  const monthName = new Date().toLocaleString("en-IN", { month: "short" });
  const activeJars = goals.filter((g) => !g.archived);

  const goAdd = () => router.push("/add");

  if (accounts.length === 0) {
    return (
      <Screen header={<Header title="Cashlytix" />}>
        <Empty
          title="Add where your money is"
          hint="e.g. Salary bank account, Amazon Pay, cash in hand"
          action={
            <View style={{ gap: 10, alignSelf: "stretch" }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
                {(
                  [
                    ["checking", "Bank"],
                    ["wallet", "Wallet"],
                    ["cash", "Cash"],
                    ["credit_card", "Card"],
                  ] as const
                ).map(([k, label]) => (
                  <Chip
                    key={k}
                    testID={`onboard-${label}`}
                    label={label}
                    onPress={() => router.push({ pathname: "/account-form", params: { type: k } })}
                  />
                ))}
              </View>
              <Button
                label="+ Add bank / wallet"
                onPress={() => router.push("/account-form")}
                testID="first-account"
              />
              <Button
                variant="soft"
                label="Just start with Cash"
                testID="start-cash"
                onPress={() =>
                  addAccount({
                    name: "Cash",
                    type: "cash",
                    openingBalance: 0,
                    includeInTotal: true,
                  })
                }
              />
            </View>
          }
        />
      </Screen>
    );
  }

  const nwsTotal = nws.need + nws.want + nws.saved;
  const nwsRows = [
    { key: "need" as const, label: "Need", value: nws.need },
    { key: "want" as const, label: "Want", value: nws.want },
    { key: "saved" as const, label: "Saved", value: nws.saved },
  ];
  const levelColor = (l: "ok" | "warn" | "over") =>
    l === "over" ? t.expense : l === "warn" ? t.warn : t.primary;
  const hasBudgets = !!budgets.overall || budgets.categories.length > 0;

  return (
    <View style={{ flex: 1 }}>
      <Screen
        header={
          <HomeHeader
            greeting={`${greeting}${userName ? `, ${userName.trim().split(" ")[0]}` : ""}`}
            initials={initials}
            alerts={low.length}
          />
        }
        bottomPad={90}
      >
        <AccountChips />

        <View>
          <NetWorthCard
            label={filterAccount ? filterAccount.name : "Net worth"}
            value={netValue}
            change={netChange}
            series={series}
            range={range}
            onRange={setRange}
            animKey={`${range}:${filterId}`}
          />
        </View>


        {low.map(({ account, balance: b }) => (
          <Reveal key={account.id}>
            <View
              testID={`low-${account.name}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                backgroundColor: t.surface,
                borderRadius: radius.lg,
                padding: 14,
                borderWidth: 1,
                borderColor: t.warn,
              }}
            >
              <Icon name="bell" size={20} color={t.warn} />
              <T style={{ flex: 1 }} weight="600">
                {account.name} balance is low – {formatINR(b)} left
              </T>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/topup",
                    params: { walletId: account.id },
                  })
                }
                hitSlop={8}
                testID={`low-topup-${account.name}`}
              >
                <T weight="800" color={t.primary}>
                  Top up
                </T>
              </Pressable>
            </View>
          </Reveal>
        ))}

        <Reveal index={1}>
          <Row style={{ alignItems: "stretch" }}>
            <Card style={{ flex: 1, gap: 6 }}>
              <T size={13} weight="600" color={t.muted}>
                Spent · {monthName}
              </T>
              <T size={22} weight="700" numberOfLines={1} testID="stat-spent">
                {formatINR(monthSummary.expenses)}
              </T>
              {!filterId && budgets.overall ? (
                <>
                  <Bar ratio={budgets.overall.ratio} color={levelColor(budgets.overall.level)} height={6} />
                  <T size={12} color={t.muted}>
                    {Math.round(budgets.overall.ratio * 100)}% of budget
                  </T>
                </>
              ) : (
                <Pressable onPress={() => router.push("/budgets")}>
                  <T size={12} weight="600" color={t.primary}>
                    {filterId ? "This account only" : "Set a budget"}
                  </T>
                </Pressable>
              )}
            </Card>
            <Card style={{ flex: 1, gap: 6 }}>
              <T size={13} weight="600" color={t.muted}>
                Saved · {monthName}
              </T>
              <T size={22} weight="700" color={t.saved} numberOfLines={1} testID="stat-saved">
                {formatINR(monthSaved)}
              </T>
              <T size={12} color={t.muted}>
                {monthSummary.income > 0
                  ? `${Math.max(0, Math.round((monthSaved / monthSummary.income) * 100))}% savings rate`
                  : "Add income to see your rate"}
              </T>
            </Card>
          </Row>
        </Reveal>

        {transactions.length === 0 ? (
          <Empty
            title="No transactions yet"
            hint="Tap the + button to log your first expense."
          />
        ) : (
          <>
            {!filterId && (
              <Reveal index={2}>
                <Card>
                  <SectionTitle
                    right={
                      <Pressable
                        onPress={() => router.push("/budgets")}
                        hitSlop={8}
                      >
                        <T size={13} weight="700" color={t.primary}>
                          {hasBudgets ? "Edit" : "Set up"}
                        </T>
                      </Pressable>
                    }
                  >
                    Budget this month
                  </SectionTitle>
                  {!hasBudgets ? (
                    <T color={t.muted}>
                      Set a monthly budget to see how much you have left to
                      spend.
                    </T>
                  ) : (
                    <>
                      {budgets.overall && (
                        <View style={{ gap: 8 }}>
                          <Row style={{ justifyContent: "space-between" }}>
                            <T weight="700">
                              {formatINR(
                                Math.max(
                                  budgets.overall.limit - budgets.overall.spent,
                                  0,
                                ),
                              )}{" "}
                              left
                            </T>
                            <T color={t.muted}>
                              {formatINR(budgets.overall.spent)} of{" "}
                              {formatINR(budgets.overall.limit)}
                            </T>
                          </Row>
                          <Bar
                            ratio={budgets.overall.ratio}
                            color={levelColor(budgets.overall.level)}
                            height={10}
                          />
                          {budgets.overall.level === "over" && (
                            <T size={13} weight="600" color={t.expense}>
                              Over budget by{" "}
                              {formatINR(
                                budgets.overall.spent - budgets.overall.limit,
                              )}
                            </T>
                          )}
                        </View>
                      )}
                      {budgets.categories.map((b) => (
                        <View key={b.id} style={{ gap: 6 }}>
                          <Row style={{ justifyContent: "space-between" }}>
                            <T weight="600">{b.name}</T>
                            <T
                              size={13}
                              color={
                                b.level === "ok" ? t.muted : levelColor(b.level)
                              }
                              weight={b.level === "ok" ? "400" : "700"}
                            >
                              {formatINR(b.spent)} / {formatINR(b.limit)}
                            </T>
                          </Row>
                          <Bar ratio={b.ratio} color={levelColor(b.level)} />
                        </View>
                      ))}
                    </>
                  )}
                </Card>
              </Reveal>
            )}

            <MonthlyChart
              endMonth={today.slice(0, 7)}
              series={trend}
              months={chartMonths}
              onMonths={setChartMonths}
              budgetLine={filterId ? undefined : monthlyBudget}
            />
            <InsightCards lines={insights} />

            <Reveal index={3}>
              <View style={{ gap: 12 }} testID="top-categories">
                <SectionTitle
                  right={
                    <Pressable onPress={() => setAllCats((v) => !v)} hitSlop={8} testID="see-all-cats">
                      <T size={13} weight="700" color={t.primary}>
                        {allCats ? "Show less" : "See all"}
                      </T>
                    </Pressable>
                  }
                >
                  Top categories
                </SectionTitle>
                {monthCats.length === 0 ? (
                  <T color={t.muted}>Your biggest categories will show up here.</T>
                ) : allCats ? (
                  monthCats.map((c) => (
                    <Row key={c.categoryId} style={{ justifyContent: "space-between" }}>
                      <CategoryTile category={categories.find((x) => x.id === c.categoryId) ?? { id: "other" }} size={40} />
                      <T style={{ flex: 1 }} weight="600">
                        {c.name}
                      </T>
                      <T weight="700">{formatINR(c.amount)}</T>
                    </Row>
                  ))
                ) : (
                  <Row style={{ alignItems: "flex-start" }}>
                    {monthCats.slice(0, 4).map((c) => (
                      <View key={c.categoryId} style={{ flex: 1, alignItems: "center", gap: 6 }} testID={`topcat-${c.name}`}>
                        <CategoryTile category={categories.find((x) => x.id === c.categoryId) ?? { id: "other" }} size={52} />
                        <T size={12} weight="600" numberOfLines={1}>
                          {c.name}
                        </T>
                        <T size={12} color={t.muted} numberOfLines={1}>
                          {formatCompactINR(c.amount)}
                        </T>
                      </View>
                    ))}
                  </Row>
                )}
              </View>
            </Reveal>

            <Reveal index={4}>
              <View style={{ gap: 12 }} testID="jars-section">
                <SectionTitle
                  right={
                    <Pressable onPress={() => router.push("/goals")} hitSlop={8} testID="see-all-jars">
                      <T size={13} weight="700" color={t.primary}>
                        {activeJars.length > 0 ? "See all" : "+ Add jar"}
                      </T>
                    </Pressable>
                  }
                >
                  Savings jars
                </SectionTitle>
                {activeJars.length === 0 ? (
                  <Pressable onPress={() => router.push("/goal-form")} testID="empty-jars">
                    <Card>
                      <T weight="700">Start your first savings jar</T>
                      <T size={13} color={t.muted}>
                        Save for a trip, a gadget or a rainy day and watch the jar fill up.
                      </T>
                    </Card>
                  </Pressable>
                ) : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
                    {activeJars.map((g) => (
                      <Pressable key={g.id} testID={`jar-${g.name}`} onPress={() => router.push("/goals")}>
                        <Card style={{ width: 150, alignItems: "center", gap: 6 }}>
                          <SavingsJar percent={goalPercent(g)} color={g.color} size={72} />
                          <T weight="700" numberOfLines={1}>
                            {g.name}
                          </T>
                          <T size={12} color={t.muted}>
                            {formatCompactINR(goalSaved(g))} / {formatCompactINR(g.target)}
                          </T>
                        </Card>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}
              </View>
            </Reveal>

            <Reveal index={3}>
              <Card>
                <SectionTitle>Where it went</SectionTitle>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {PERIOD_OPTIONS.map((p) => (
            <Chip
              key={p.id}
              label={p.label}
              selected={periodId === p.id}
              onPress={() => setPeriodId(p.id)}
            />
          ))}
        </ScrollView>

                {byCategory.length === 0 ? (
                  <T color={t.muted}>No spending in this period.</T>
                ) : (
                  <>
                    <Donut
                      data={byCategory}
                      selected={selected}
                      onSelect={setSelected}
                    />
                    <View style={{ gap: 2 }}>
                      {byCategory.map((c, i) => (
                        <Pressable
                          key={c.categoryId}
                          onPress={() =>
                            setSelected(
                              selected === c.categoryId ? null : c.categoryId,
                            )
                          }
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 10,
                            paddingVertical: 8,
                            paddingHorizontal: 8,
                            borderRadius: radius.sm,
                            backgroundColor:
                              selected === c.categoryId
                                ? t.track
                                : "transparent",
                          }}
                        >
                          <View
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: 5,
                              backgroundColor: sliceColor(i),
                            }}
                          />
                          <T style={{ flex: 1 }} weight="600">
                            {c.name}
                          </T>
                          <T color={t.muted}>{Math.round(c.share * 100)}%</T>
                          <T
                            weight="700"
                            style={{ minWidth: 84, textAlign: "right" }}
                          >
                            {formatINR(c.amount)}
                          </T>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}
              </Card>
            </Reveal>

            <Reveal index={4}>
              <Card>
                <SectionTitle>Need · Want · Saved</SectionTitle>
                {nwsTotal === 0 ? (
                  <T color={t.muted}>Nothing to compare yet.</T>
                ) : (
                  nwsRows.map((r) => (
                    <View key={r.key} style={{ gap: 6 }}>
                      <Row style={{ justifyContent: "space-between" }}>
                        <T weight="600">{r.label}</T>
                        <T color={t.muted}>
                          {formatINR(r.value)} ·{" "}
                          {Math.round((r.value / nwsTotal) * 100)}%
                        </T>
                      </Row>
                      <Bar
                        ratio={r.value / nwsTotal}
                        color={groupColor(t, r.key)}
                        height={10}
                      />
                    </View>
                  ))
                )}
              </Card>
            </Reveal>

            {!filterId && (
              <Reveal index={5}>
                <Pressable onPress={() => router.push("/split")}>
                  <Card>
                    <SectionTitle>Split</SectionTitle>
                    {friends.length === 0 ? (
                      <T color={t.muted}>
                        Share a bill with friends and keep track of who owes
                        what.
                      </T>
                    ) : (
                      <Row style={{ justifyContent: "space-between" }}>
                        <View>
                          <T size={12} color={t.muted}>
                            You are owed
                          </T>
                          <T size={18} weight="800" color={t.income}>
                            {formatINR(split.owedToMe)}
                          </T>
                        </View>
                        <View style={{ alignItems: "flex-end" }}>
                          <T size={12} color={t.muted}>
                            You owe
                          </T>
                          <T
                            size={18}
                            weight="800"
                            color={split.iOwe > 0 ? t.expense : t.text}
                          >
                            {formatINR(split.iOwe)}
                          </T>
                        </View>
                      </Row>
                    )}
                  </Card>
                </Pressable>
              </Reveal>
            )}

            <Reveal index={6}>
              <View>
                <SectionTitle
                  right={
                    <Pressable
                      onPress={() => router.push("/transactions")}
                      hitSlop={8}
                    >
                      <Row style={{ gap: 2 }}>
                        <T size={13} weight="700" color={t.primary}>
                          See all
                        </T>
                        <Icon name="chevron" size={14} color={t.primary} />
                      </Row>
                    </Pressable>
                  }
                >
                  Recent
                </SectionTitle>
                {recent.map((tx) => (
                  <TransactionRow key={tx.id} txn={tx} />
                ))}
              </View>
            </Reveal>
          </>
        )}
      </Screen>
      <Fab onPress={goAdd} />
    </View>
  );
}
