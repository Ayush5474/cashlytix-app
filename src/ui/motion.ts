import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform } from 'react-native';

/** Short vibration on phones. Silent on the web and when the device has no motor. */
export function haptic(kind: 'light' | 'select' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'select') void Haptics.selectionAsync();
    else if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // haptics are a nicety, never a requirement
  }
}

/** True when the system asks for less motion. Animations then jump straight to their final state. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(() =>
    Platform.OS === 'web' && typeof window !== 'undefined' && !!window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const on = () => setReduce(mq.matches);
      mq.addEventListener?.('change', on);
      return () => mq.removeEventListener?.('change', on);
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/** Counts from the previous value to `target`, so balances roll instead of jumping. */
export function useCountUp(target: number, ms = 600): number {
  const reduce = useReduceMotion();
  const [value, setValue] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    if (reduce) {
      current.current = target;
      setValue(target);
      return;
    }
    const from = current.current;
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - start) / ms);
      current.current = from + (target - from) * easeOut(p);
      setValue(current.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return Math.round(value);
}

/** 0 to 1 over `ms`, restarting whenever `key` changes. Drives chart and bar draw-in. */
export function useProgress(key: unknown, ms = 700): number {
  const reduce = useReduceMotion();
  const [p, setP] = useState(0);
  useEffect(() => {
    if (reduce) {
      setP(1);
      return;
    }
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const v = Math.min(1, (Date.now() - start) / ms);
      setP(easeOut(v));
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    setP(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, ms, reduce]);
  return reduce ? 1 : p;
}


/** Height of the on-screen keyboard (0 when hidden) so layouts can lift above it. */
export function useKeyboardInset(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null;
      if (!vv) return;
      const update = () => {
        const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        setH(covered > 80 ? covered : 0);
      };
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
      update();
      return () => {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      };
    }
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      setH(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return h;
}
