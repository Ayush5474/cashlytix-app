import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { addDaysISO, formatDateShort, todayISO } from '@/domain/dates';
import {
  analysisByCategory,
  analysisByDay,
  analysisByPerson,
  filterGroupItems,
  groupOverview,
  groupStats,
  type GroupFilter,
  type GroupItem,
  type GroupScope,
  type GroupView,
} from '@/domain/groups';
import { formatINR } from '@/domain/money';
import { ME } from '@/domain/split';
import { useStore } from '@/store/useStore';
import { Button, Card, Chip, Header, Row, Screen, SectionTitle, Segmented, T, Wrap } from '@/ui/components';
import { CategoryChart, DayChart, PersonChart } from '@/ui/GroupParts';
import { inviteMessage, openWhatsApp } from '@/ui/invite';
import { radius, useTheme } from '@/ui/theme';

type Tab = 'transactions' | 'analysis';

const FILTERS: { id: GroupFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'bills', label: 'Bills' },
  { id: 'settlements', label: 'Settlements' },
  { id: 'personal', label: 'Personal' },
];

const dayHeader = (iso: string) => {
  const today = todayISO();
  if (iso === today) return 'Today';
  if (iso === addDaysISO(today, -1)) return 'Yesterday';
  return formatDateShort(iso);
};

function Tag({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: t.primarySoft,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <T size={11} weight="700" color={t.primary}>
        {label}
      </T>
    </View>
  );
}

export default function GroupDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const groups = useStore((s) => s.groups);
  const friends = useStore((s) => s.friends);
  const categories = useStore((s) => s.categories);
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);

  const [tab, setTab] = useState<Tab>('transactions');
  const [filter, setFilter] = useState<GroupFilter>('all');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<GroupView>('category');
  const [scope, setScope] = useState<GroupScope>('all');
  const [picked, setPicked] = useState<string | null>(null);

  const group = groups.find((g) => g.id === id);
  const overview = useMemo(
    () => (group ? groupOverview(transactions, group, groups) : null),
    [transactions, group, groups],
  );

  if (!group || !overview) {
    return (
      <Screen header={<Header title="Group" back />}>
        <T>This group no longer exists.</T>
      </Screen>
    );
  }

  const nameOf = (pid: string) => (pid === ME ? 'You' : (friends.find((f) => f.id === pid)?.name ?? 'Friend'));
  const catName = (cid?: string) => categories.find((c) => c.id === cid)?.name ?? 'Other';
  const people = group.memberIds.length + 1;
  const linked = accounts.find((a) => a.id === group.linkedAccountId);
  const stats = groupStats(overview, people);

  const visible = filterGroupItems(overview.items, filter, query, nameOf, catName);
  const sections: { date: string; items: GroupItem[] }[] = [];
  for (const it of visible) {
    const last = sections[sections.length - 1];
    if (last && last.date === it.txn.date) last.items.push(it);
    else sections.push({ date: it.txn.date, items: [it] });
  }

  const describe = (
    it: GroupItem,
  ): {
    title: string;
    sub: string;
    amount: string;
    tag?: string;
    color: string;
  } => {
    const x = it.txn;
    if (it.kind === 'settlement') {
      const who = nameOf(x.friendId ?? '');
      return {
        title: x.settleDirection === 'received' ? `${who} paid you` : `You paid ${who}`,
        sub: `${x.settleDirection === 'received' ? 'Into' : 'From'} ${accounts.find((a) => a.id === x.accountId)?.name ?? 'account'}`,
        amount: formatINR(x.amount),
        tag: 'Settlement',
        color: x.settleDirection === 'received' ? t.income : t.expense,
      };
    }
    if (it.kind === 'personal') {
      return {
        title: x.description || catName(x.categoryId),
        sub: `Personal · You paid ${formatINR(x.amount)}`,
        amount: formatINR(x.amount),
        tag: 'Personal',
        color: t.text,
      };
    }
    const payer = x.split?.payer ?? ME;
    return {
      title: x.description || catName(x.categoryId),
      sub: `${nameOf(payer)} paid · your share ${formatINR(x.split?.shares[ME] ?? 0)}`,
      amount: formatINR(x.amount),
      color: t.text,
    };
  };

  const open = (it: GroupItem) =>
    router.push(
      it.kind === 'settlement'
        ? { pathname: '/settle', params: { id: it.txn.id } }
        : { pathname: '/add', params: { id: it.txn.id } },
    );

  const slices = analysisByCategory(overview, scope, categories);
  const personRows = analysisByPerson(overview, scope, group.memberIds, nameOf);
  const dayRows = analysisByDay(overview, scope);
  const empty = slices.length === 0;

  return (
    <Screen header={<Header title={group.name} subtitle={`${people} people`} back />}>
      <View style={{ gap: 4 }}>
        <T size={14} weight="600" color={t.muted}>
          Total spent together
        </T>
        <T size={38} weight="800" style={{ letterSpacing: -1 }} testID="group-total">
          {formatINR(overview.total)}
        </T>
        <T size={14} weight="600" color={t.muted}>
          My trip cost
        </T>
        <T size={22} weight="800" color={t.primary} testID="group-my-cost">
          {formatINR(overview.myTripCost)}
        </T>
        {overview.personalTotal > 0 && (
          <T size={12} color={t.muted}>
            Your share {formatINR(overview.myShare)} + personal {formatINR(overview.personalTotal)}
          </T>
        )}
        {linked && (
          <T size={12} color={t.muted}>
            Linked account: {linked.name}
          </T>
        )}
      </View>

      <Card>
        <SectionTitle>Balances</SectionTitle>
        {group.memberIds.map((mid) => {
          const b = overview.balances[mid] ?? 0;
          return (
            <Pressable
              key={mid}
              testID={`settle-${nameOf(mid)}`}
              onPress={() =>
                router.push({
                  pathname: '/settle',
                  params: { friendId: mid, groupId: group.id },
                })
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                minHeight: 32,
              }}
            >
              <T weight="600">{nameOf(mid)}</T>
              <T weight="700" color={b > 0 ? t.income : b < 0 ? t.expense : t.muted} testID={`bal-${nameOf(mid)}`}>
                {b > 0 ? `owes you ${formatINR(b)}` : b < 0 ? `you owe ${formatINR(-b)}` : 'settled'}
              </T>
            </Pressable>
          );
        })}
        <T size={12} color={t.muted}>
          Tap a name to settle up.
        </T>
      </Card>

      <Button
        testID="add-bill"
        label="Add a bill"
        onPress={() => router.push({ pathname: '/add', params: { groupId: group.id } })}
      />
      <Row>
        <View style={{ flex: 1 }}>
          <Button
            variant="soft"
            label="Edit group"
            onPress={() => router.push({ pathname: '/group-form', params: { id: group.id } })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            testID="invite-whatsapp"
            variant="soft"
            label="Invite"
            onPress={() => openWhatsApp(inviteMessage(group.name))}
          />
        </View>
      </Row>

      <Segmented<Tab>
        options={[
          { id: 'transactions', label: 'Transactions' },
          { id: 'analysis', label: 'Analysis' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'transactions' ? (
        <>
          <Wrap>
            {FILTERS.map((f) => (
              <Chip
                key={f.id}
                testID={`gf-${f.id}`}
                label={f.label}
                selected={filter === f.id}
                onPress={() => setFilter(f.id)}
              />
            ))}
          </Wrap>
          <TextInput
            testID="group-search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search note, category, person or amount"
            placeholderTextColor={t.faint}
            style={{
              backgroundColor: t.surface,
              borderRadius: radius.md,
              paddingHorizontal: 14,
              paddingVertical: 12,
              color: t.text,
              fontSize: 15,
            }}
          />
          {sections.length === 0 ? (
            <T color={t.muted}>
              {overview.items.length === 0
                ? 'Nothing in this group yet. Tap Add a bill, or pay from the linked account.'
                : 'Nothing matches. Try another filter or search.'}
            </T>
          ) : (
            sections.map((sec) => (
              <View key={sec.date} style={{ gap: 6 }}>
                <T size={13} weight="700" color={t.muted} testID="group-date-header">
                  {dayHeader(sec.date)}
                </T>
                {sec.items.map((it) => {
                  const d = describe(it);
                  return (
                    <Pressable
                      key={`${it.kind}-${it.txn.id}`}
                      testID={`gitem-${it.kind}`}
                      onPress={() => open(it)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 12,
                        backgroundColor: t.surface,
                        borderRadius: radius.md,
                        padding: 12,
                      }}
                    >
                      <View style={{ flex: 1, gap: 3 }}>
                        <Row style={{ gap: 8 }}>
                          <T weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>
                            {d.title}
                          </T>
                          {d.tag && <Tag label={d.tag} />}
                        </Row>
                        <T size={13} color={t.muted}>
                          {d.sub}
                        </T>
                      </View>
                      <T weight="800" color={d.color}>
                        {d.amount}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            ))
          )}
        </>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {[
              ['Total spent', stats.total],
              ['My trip cost', stats.myTripCost],
              ['Avg per person', stats.avgPerPerson],
              ['Avg per day', stats.avgPerDay],
              ['Biggest bill', stats.biggest],
            ].map(([label, v]) => (
              <Card key={label as string} style={{ flexBasis: '47%', flexGrow: 1, gap: 2 }}>
                <T size={12} color={t.muted}>
                  {label as string}
                </T>
                <T weight="800" size={18} testID={`stat-${label}`}>
                  {formatINR(v as number)}
                </T>
              </Card>
            ))}
          </View>

          <Card>
            <T size={12} weight="700" color={t.muted}>
              View by
            </T>
            <Wrap>
              {(['category', 'person', 'day'] as GroupView[]).map((v) => (
                <Chip
                  key={v}
                  testID={`view-${v}`}
                  label={v[0].toUpperCase() + v.slice(1)}
                  selected={view === v}
                  onPress={() => setView(v)}
                />
              ))}
            </Wrap>
            <T size={12} weight="700" color={t.muted}>
              Scope
            </T>
            <Wrap>
              {(
                [
                  ['all', 'All group spend'],
                  ['shared', 'Shared only'],
                  ['mine', 'My spends'],
                ] as [GroupScope, string][]
              ).map(([k, label]) => (
                <Chip key={k} testID={`scope-${k}`} label={label} selected={scope === k} onPress={() => setScope(k)} />
              ))}
            </Wrap>

            {empty ? (
              <T color={t.muted}>No spending to show for this view yet.</T>
            ) : view === 'category' ? (
              <CategoryChart key={scope} slices={slices} selected={picked} onSelect={setPicked} />
            ) : view === 'person' ? (
              <PersonChart key={scope} rows={personRows} />
            ) : (
              <DayChart key={scope} days={dayRows} />
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
