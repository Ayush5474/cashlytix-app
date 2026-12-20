import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { NET_RANGES, type NetPoint, type NetRange } from '@/domain/goals';
import { formatINR } from '@/domain/money';
import { Segmented, T } from '@/ui/components';
import { useCountUp, useProgress, useReduceMotion } from '@/ui/motion';
import { radius, useTheme } from '@/ui/theme';

/** Slow breathing teal glow behind a card. Static when the system asks for less motion. */
export function Glow({ size = 320, strong = false }: { size?: number; strong?: boolean }) {
  const t = useTheme();
  const reduce = useReduceMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) {
      o.value = 1;
      return;
    }
    o.value = withRepeat(withSequence(withTiming(0.55, { duration: 3200, easing: Easing.inOut(Easing.ease) }), withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.ease) })), -1);
  }, [reduce, o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -size * 0.55, left: '50%', marginLeft: -size / 2, width: size, height: size }, a]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={t.accent} stopOpacity={strong ? (t.isDark ? 0.28 : 0.2) : t.isDark ? 0.2 : 0.12} />
            <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={size} height={size} fill="url(#glow)" />
      </Svg>
    </Animated.View>
  );
}

/** Smooth line through the points (Catmull-Rom turned into cubic curves). */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

const H = 120;

/** Area chart of balance over time. The line draws itself in; a dot marks today. */
export function NetWorthChart({ points, animKey }: { points: NetPoint[]; animKey: string }) {
  const t = useTheme();
  const [w, setW] = useState(300);
  const p = useProgress(animKey, 900);

  const { line, area, last, len } = useMemo(() => {
    const values = points.map((x) => x.value);
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    const span = hi - lo || 1;
    const padX = 6;
    const pts = points.map((pt, i) => ({
      x: padX + (i * (w - padX * 2)) / Math.max(1, points.length - 1),
      y: hi === lo ? H / 2 : 12 + (1 - (pt.value - lo) / span) * (H - 28),
    }));
    const lineD = smoothPath(pts);
    const lastPt = pts[pts.length - 1];
    let length = 0;
    for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y) * 1.08;
    return { line: lineD, area: `${lineD} L${lastPt.x},${H} L${pts[0].x},${H} Z`, last: lastPt, len: Math.max(length, 1) };
  }, [points, w]);

  return (
    <View style={{ height: H }} onLayout={(e) => setW(Math.max(120, e.nativeEvent.layout.width))} testID="networth-chart">
      <Svg width={w} height={H}>
        <Defs>
          <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.accent} stopOpacity={t.isDark ? 0.32 : 0.22} />
            <Stop offset="1" stopColor={t.accent} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={area} fill="url(#fill)" opacity={p} />
        <Path d={line} fill="none" stroke={t.accent} strokeWidth={2.5} strokeLinecap="round" strokeDasharray={`${len}`} strokeDashoffset={len * (1 - p)} />
        {p > 0.96 && (
          <>
            <Circle cx={last.x} cy={last.y} r={9} fill={t.accent} opacity={0.2} />
            <Circle cx={last.x} cy={last.y} r={4.5} fill={t.accent} stroke={t.surface} strokeWidth={2} />
          </>
        )}
      </Svg>
    </View>
  );
}

/** The hero card: balance, change this month, chart and range tabs. */
export function NetWorthCard({
  label,
  value,
  change,
  series,
  range,
  onRange,
  animKey,
}: {
  label: string;
  value: number;
  change: number;
  series: NetPoint[];
  range: NetRange;
  onRange: (r: NetRange) => void;
  animKey: string;
}) {
  const t = useTheme();
  const shown = useCountUp(value, 600);
  return (
    <View
      testID="networth-card"
      style={{
        backgroundColor: t.isDark ? t.glass : t.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: t.isDark ? t.glassBorder : t.border,
        boxShadow: t.cardShadow,
        padding: 20,
        gap: 12,
        overflow: 'hidden',
      }}>
      <Glow strong />
      <T size={12} weight="600" color={t.muted} style={{ letterSpacing: 1.2, textTransform: 'uppercase' }}>
        {label}
      </T>
      <View style={{ gap: 4 }}>
        <T size={38} weight="700" style={{ letterSpacing: -1 }} testID="networth-value">
          {formatINR(shown)}
        </T>
        <T size={14} weight="600" color={change >= 0 ? t.income : t.expense} testID="networth-change">
          {change >= 0 ? '▲' : '▼'} {formatINR(Math.abs(change))} this month
        </T>
      </View>
      <NetWorthChart points={series} animKey={animKey} />
      <Segmented<NetRange> options={NET_RANGES.map((r) => ({ id: r, label: r }))} value={range} onChange={onRange} />
    </View>
  );
}
