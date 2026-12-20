import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useReduceMotion } from '@/ui/motion';
import { showToast } from '@/ui/toast';
import { useTheme } from '@/ui/theme';

type Listener = (n: number) => void;
let listener: Listener | null = null;
let counter = 0;

/** A short confetti burst and a toast, e.g. when a savings jar reaches 25, 50, 75 or 100 percent. */
export function celebrate(message: string) {
  showToast(message);
  listener?.(++counter);
}

const COLORS = ['accent', 'indigo', 'warn', 'income', 'expense'] as const;

function Piece({ i }: { i: number }) {
  const t = useTheme();
  const y = useSharedValue(0);
  const o = useSharedValue(1);
  const x = ((i * 37) % 100) / 100;
  useEffect(() => {
    y.value = withDelay((i % 5) * 40, withTiming(260 + (i % 4) * 40, { duration: 1100, easing: Easing.out(Easing.quad) }));
    o.value = withDelay(700, withTiming(0, { duration: 500 }));
  }, [i, y, o]);
  const a = useAnimatedStyle(() => ({
    opacity: o.value,
    transform: [{ translateY: y.value }, { rotate: `${y.value * (i % 2 ? 1.4 : -1.4)}deg` }],
  }));
  return (
    <Animated.View
      style={[{ position: 'absolute', top: 60, left: `${x * 90 + 5}%`, width: 9, height: 14, borderRadius: 2, backgroundColor: t[COLORS[i % COLORS.length]] }, a]}
    />
  );
}

export function CelebrationHost() {
  const [burst, setBurst] = useState(0);
  const reduce = useReduceMotion();
  useEffect(() => {
    listener = (n) => {
      setBurst(n);
      setTimeout(() => setBurst((b) => (b === n ? 0 : b)), 1700);
    };
    return () => {
      listener = null;
    };
  }, []);
  if (!burst || reduce) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 100 }} testID="confetti">
      {Array.from({ length: 22 }, (_, i) => (
        <Piece key={`${burst}-${i}`} i={i} />
      ))}
    </View>
  );
}
