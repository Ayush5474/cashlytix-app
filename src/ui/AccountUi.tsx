import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { percentChange, trendSummary, type MonthSpend } from '@/domain/accountInsights';
import { longMonthName } from '@/domain/accountInsights';
import { formatCompactINR, formatINR } from '@/domain/money';
import type { Account, AccountType } from '@/domain/types';
import { useStore } from '@/store/useStore';
import { Card, Chip, Row, SectionTitle, T } from '@/ui/components';
import { Icon, type IconName } from '@/ui/Icon';
import { haptic, useProgress } from '@/ui/motion';
import { radius, useTheme } from '@/ui/theme';

const TYPE_ICON: Record<AccountType, IconName> = {
  checking: 'bank',
  saving: 'bank',
  investment: 'trendUp',
  cash: 'cash',
  wallet: 'wallet',
  credit_card: 'card',
};

export function AccountIcon({ type, size = 40 }: { type: AccountType; size?: number }) {
  const t = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 3, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={TYPE_ICON[type]} size={size * 0.5} color={t.primary} />
    </View>
  );
}

/** Scrollable "All accounts" + one chip per account. The choice is remembered until the app restarts. */
export function AccountChips() {
  const accounts = useStore((s) => s.accounts);
  const filter = useStore((s) => s.accountFilter);
  const setFilter = useStore((s) => s.setAccountFilter);
  if (accounts.length < 2) return null;
  const pick = (id: string | null) => {
    haptic('select');
    setFilter(id);
  };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} testID="account-chips">
      <Chip testID="acct-filter-all" label="All accounts" selected={filter === null} onPress={() => pick(null)} />
      {accounts.map((a) => (
        <Chip key={a.id} testID={`acct-filter-${a.name}`} label={a.name} selected={filter === a.id} onPress={() => pick(a.id)} />
      ))}
    </ScrollView>
  );
}

/** The active filter, or null if the chosen account no longer exists. */
export function useAccountFilter(): Account | null {
  const accounts = useStore((s) => s.accounts);
  const filter = useStore((s) => s.accountFilter);
  return accounts.find((a) => a.id === filter) ?? null;
}

const CHART_H = 132;

/** Bars for the last 6 or 12 months of spending. Tap a bar for the month total and change. */
export function MonthlyChart({
  endMonth,
  series: all,
  budgetLine,
  months,
  onMonths,
}: {
  endMonth: string;
  series: MonthSpend[];
  budgetLine?: number;
  months: 6 | 12;
  onMonths: (m: 6 | 12) => void;
}) {
  const t = useTheme();
  const series = all.slice(-months);
  const [picked, setPicked] = useState<string | null>(null);
  const prog = useProgress(`${months}-${series.map((s) => s.total).join(',')}`, 600);
  const width = useRef(0);
  const sum = trendSummary(series);
  useEffect(() => setPicked(null), [months]);

  const max = Math.max(...series.map((s) => s.total), budgetLine ?? 0, 1);
  const idx = picked ? series.findIndex((s) => s.month === picked) : -1;
  const sel = idx >= 0 ? series[idx] : null;
  const selPrev = idx > 0 ? series[idx - 1] : null;
  const selChange = sel && selPrev ? percentChange(sel.total, selPrev.total) : null;
  const prevName = sum.previous > 0 && series.length > 1 ? longMonthName(series[series.length - 2].month) : null;

  return (
    <Card>
      <SectionTitle
        right={
          <Row style={{ gap: 6 }}>
            {([6, 12] as const).map((m) => (
              <Pressable key={m} onPress={() => onMonths(m)} hitSlop={6} testID={`chart-${m}m`}>
                <T size={13} weight="700" color={months === m ? t.primary : t.muted}>
                  {m}M
                </T>
              </Pressable>
            ))}
          </Row>
        }>
        Monthly spending
      </SectionTitle>

      {!sum.hasData ? (
        <T color={t.muted}>Add expenses to see your monthly trend</T>
      ) : (
        <>
          <View style={{ gap: 2 }}>
            <T weight="700">
              This month: {formatINR(sum.current)}
              {sum.change !== null && prevName ? (
                <T weight="600" color={sum.change > 0 ? t.expense : t.income}>
                  {' · '}
                  {Math.abs(sum.change)}% {sum.change > 0 ? 'more' : 'less'} than {prevName}
                </T>
              ) : null}
            </T>
            <T size={13} color={t.muted}>
              {series.length}-month average: {formatINR(sum.average)}
            </T>
          </View>

          <View style={{ height: 22, justifyContent: 'center' }}>
            {sel && (
              <Animated.View entering={FadeIn.duration(150)}>
                <T size={13} weight="700">
                  {longMonthName(sel.month)}: {formatINR(sel.total)}
                  {selChange !== null ? (
                    <T size={13} weight="700" color={selChange > 0 ? t.expense : t.income}>
                      {'  '}
                      {selChange > 0 ? '↑' : '↓'} {Math.abs(selChange)}%
                    </T>
                  ) : null}
                </T>
              </Animated.View>
            )}
          </View>

          <View style={{ height: CHART_H }} onLayout={(e) => (width.current = e.nativeEvent.layout.width)}>
            {budgetLine ? (
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: (budgetLine / max) * CHART_H, height: 1 }} pointerEvents="none">
                <Svg width="100%" height={2}>
                  <Line x1="0" y1="1" x2="100%" y2="1" stroke={t.warn} strokeWidth={1.5} strokeDasharray="5 4" />
                </Svg>
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: CHART_H, gap: months === 12 ? 4 : 10 }}>
              {series.map((m, i) => {
                const current = i === series.length - 1;
                const h = Math.max(m.total > 0 ? 4 : 2, (m.total / max) * CHART_H * prog);
                const active = picked === m.month;
                return (
                  <Pressable
                    key={m.month}
                    testID={`bar-${m.month}`}
                    accessibilityLabel={`${longMonthName(m.month)} ${formatINR(m.total)}`}
                    onPress={() => setPicked(active ? null : m.month)}
                    style={{ flex: 1, height: CHART_H, justifyContent: 'flex-end' }}>
                    <Animated.View
                      layout={LinearTransition}
                      style={{
                        height: h,
                        borderTopLeftRadius: 6,
                        borderTopRightRadius: 6,
                        backgroundColor: current || active ? t.primary : t.primarySoft,
                        borderWidth: active && !current ? 1.5 : 0,
                        borderColor: t.primary,
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: months === 12 ? 4 : 10 }}>
            {series.map((m, i) => (
              <T key={m.month} size={months === 12 ? 10 : 12} color={i === series.length - 1 ? t.text : t.muted} weight={i === series.length - 1 ? '700' : '400'} style={{ flex: 1, textAlign: 'center' }}>
                {m.label}
              </T>
            ))}
          </View>
          {budgetLine ? (
            <T size={12} color={t.muted}>
              Dashed line: monthly budget {formatCompactINR(budgetLine)}
            </T>
          ) : null}
        </>
      )}
    </Card>
  );
}

/** Up to three plain-language observations. Renders nothing when there is nothing true to say. */
export function InsightCards({ lines }: { lines: string[] }) {
  const t = useTheme();
  if (lines.length === 0) return null;
  return (
    <View style={{ gap: 8 }} testID="insights">
      {lines.map((l) => (
        <Animated.View
          key={l}
          entering={FadeIn.duration(300)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.primarySoft, borderRadius: radius.lg, padding: 14 }}>
          <Icon name="trendUp" size={20} color={t.primary} />
          <T style={{ flex: 1 }} weight="600">
            {l}
          </T>
        </Animated.View>
      ))}
    </View>
  );
}
