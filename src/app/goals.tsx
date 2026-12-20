import { router } from 'expo-router';
import { View } from 'react-native';

import { todayISO } from '@/domain/dates';
import { goalPercent, goalSaved, smartLine } from '@/domain/goals';
import { formatCompactINR, formatINR } from '@/domain/money';
import { useStore } from '@/store/useStore';
import { Button, Card, Empty, Header, Pressy, Reveal, Row, Screen, T } from '@/ui/components';
import { SavingsJar } from '@/ui/Jar';
import { useTheme } from '@/ui/theme';

export default function Goals() {
  const t = useTheme();
  const goals = useStore((s) => s.goals);
  const active = goals.filter((g) => !g.archived);
  const archived = goals.filter((g) => g.archived);
  const today = todayISO();

  return (
    <Screen header={<Header title="Savings jars" back />}>
      {active.length === 0 ? (
        <Empty
          title="Start your first savings jar"
          hint="Pick something to save for, set a target, and watch the jar fill up."
          action={<Button testID="first-jar" label="+ Add jar" onPress={() => router.push('/goal-form')} />}
        />
      ) : (
        active.map((g, i) => {
          const line = smartLine(g, today, formatINR);
          return (
            <Reveal key={g.id} index={i}>
              <Card>
                <Row>
                  <SavingsJar percent={goalPercent(g)} color={g.color} size={84} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <T weight="700" size={17}>
                      {g.name}
                    </T>
                    <T color={t.muted}>
                      {formatCompactINR(goalSaved(g))} / {formatCompactINR(g.target)}
                    </T>
                    {line && (
                      <T size={13} color={t.primary} weight="600">
                        {line}
                      </T>
                    )}
                  </View>
                </Row>
                <Row>
                  <View style={{ flex: 1 }}>
                    <Button testID={`jar-add-${g.name}`} label="Add money" onPress={() => router.push({ pathname: '/goal-money', params: { goalId: g.id } })} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button variant="soft" label="Withdraw" onPress={() => router.push({ pathname: '/goal-money', params: { goalId: g.id, mode: 'withdraw' } })} />
                  </View>
                </Row>
                <Pressy onPress={() => router.push({ pathname: '/goal-form', params: { id: g.id } })} style={{ alignSelf: 'flex-start' }}>
                  <T size={13} weight="700" color={t.muted}>
                    Edit or archive
                  </T>
                </Pressy>
              </Card>
            </Reveal>
          );
        })
      )}
      {active.length > 0 && <Button testID="add-jar" label="+ Add jar" onPress={() => router.push('/goal-form')} />}
      {archived.length > 0 && (
        <Card>
          <T weight="700">Archived</T>
          {archived.map((g) => (
            <Pressy key={g.id} onPress={() => router.push({ pathname: '/goal-form', params: { id: g.id } })}>
              <T color={t.muted}>
                {g.name} · {formatINR(goalSaved(g))}
              </T>
            </Pressy>
          ))}
        </Card>
      )}
    </Screen>
  );
}
