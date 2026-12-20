import { router } from 'expo-router';
import { View } from 'react-native';

import { ACCOUNT_TYPE_LABEL } from '@/domain/defaults';
import { AccountIcon } from '@/ui/AccountUi';
import { isOverdrawn } from '@/domain/groups';
import { accountBalance, isLiability, totalBalance } from '@/domain/ledger';
import { formatINR } from '@/domain/money';
import { useStore } from '@/store/useStore';
import { Button, Card, Empty, Header, Pressy, Reveal, Row, Screen, SectionTitle, T } from '@/ui/components';
import { useCountUp } from '@/ui/motion';
import { useTheme } from '@/ui/theme';
import { usePlan } from '@/ui/usePlan';

export default function Accounts() {
  const t = useTheme();
  const { guard } = usePlan();
  const accounts = useStore((s) => s.accounts);
  const transactions = useStore((s) => s.transactions);
  const total = useCountUp(totalBalance(accounts, transactions));

  return (
    <Screen header={<Header title="Accounts" subtitle="Your banks, wallets & cash" />}>
      <Reveal>
        <View style={{ gap: 4 }}>
          <T size={14} weight="600" color={t.muted}>
            Total balance
          </T>
          <T size={36} weight="800" style={{ letterSpacing: -0.8 }}>
            {formatINR(total)}
          </T>
          <T size={12} color={t.muted}>
            Credit card dues are subtracted. Accounts switched off are left out.
          </T>
        </View>
      </Reveal>

      <SectionTitle>Your banks, wallets & cash</SectionTitle>
      {accounts.length === 0 ? (
        <Empty title="Add where your money is" hint="e.g. Salary bank account, Amazon Pay, cash in hand" />
      ) : (
        accounts.map((a, i) => {
          const bal = accountBalance(a, transactions);
          const liability = isLiability(a.type);
          const over = isOverdrawn(a, transactions);
          return (
            <Reveal key={a.id} index={i}>
              <Pressy
                testID={`account-${a.name}`}
                onPress={() => router.push({ pathname: '/account/[id]', params: { id: a.id } })}
                scaleTo={0.985}>
                <Card style={{ opacity: a.includeInTotal ? 1 : 0.6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <AccountIcon type={a.type} />
                    <View style={{ gap: 2, flex: 1 }}>
                      <T weight="800" size={16}>
                        {a.name}
                      </T>
                      <T size={13} color={t.muted}>
                        {ACCOUNT_TYPE_LABEL[a.type]}
                        {a.includeInTotal ? '' : ' · not in total'}
                      </T>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <T weight="800" size={18} color={(liability && bal > 0) || over ? t.expense : t.text}>
                        {formatINR(bal)}
                      </T>
                      {liability && (
                        <T size={12} color={t.muted}>
                          owed
                        </T>
                      )}
                      {over && (
                        <View testID={`overdrawn-${a.name}`} style={{ backgroundColor: t.expense, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                          <T size={11} weight="800" color={t.onPrimary}>
                            Overdrawn
                          </T>
                        </View>
                      )}
                    </View>
                  </Row>
                  {(a.type === 'wallet' || over) && (
                    <Pressy
                      testID={`topup-${a.name}`}
                      onPress={() => router.push({ pathname: '/topup', params: { walletId: a.id } })}
                      style={{ alignSelf: 'flex-start', backgroundColor: t.primarySoft, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
                      <T weight="800" color={t.primary}>
                        Top up
                      </T>
                    </Pressy>
                  )}
                </Card>
              </Pressy>
            </Reveal>
          );
        })
      )}
      <Button
        label="+ Add bank / wallet"
        testID="add-account"
        onPress={() => guard('accounts', accounts.length, () => router.push('/account-form'))}
      />
    </Screen>
  );
}
