import { Pressable, View } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';

import { formatINR } from '@/domain/money';
import { Button, T } from '@/ui/components';
import { radius, useTheme } from '@/ui/theme';

/** Asks before saving something bigger than the account balance. It warns, it never blocks. */
export function OverdrawSheet({
  name,
  balance,
  amount,
  onChangeAccount,
  onTopUp,
  onContinue,
  onDismiss,
}: {
  name: string;
  balance: number;
  amount: number;
  onChangeAccount: () => void;
  onTopUp?: () => void;
  onContinue: () => void;
  onDismiss: () => void;
}) {
  const t = useTheme();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', zIndex: 50 }} testID="overdraw-sheet">
      <Animated.View entering={FadeIn.duration(200)} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        <Pressable onPress={onDismiss} style={{ flex: 1, backgroundColor: t.overlay }} accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.springify().damping(22)}
        style={{ backgroundColor: t.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 14, borderWidth: 1, borderColor: t.border }}>
        <T size={18} weight="700" testID="overdraw-text">
          {name} has only {formatINR(Math.max(balance, 0))}. Pay {formatINR(amount)} anyway?
        </T>
        <T size={13} color={t.muted}>
          If you continue, the balance goes below zero and the account is marked Overdrawn.
        </T>
        <View style={{ gap: 8 }}>
          <Button testID="overdraw-continue" label="Continue" onPress={onContinue} />
          <Button testID="overdraw-change" variant="soft" label="Change account" onPress={onChangeAccount} />
          {onTopUp && <Button testID="overdraw-topup" variant="soft" label="Top up first" onPress={onTopUp} />}
        </View>
      </Animated.View>
    </View>
  );
}
