import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { PersonBar, Slice } from '@/domain/groups';
import { formatCompactINR, formatINR } from '@/domain/money';
import type { CategorySpend } from '@/domain/selectors';
import { T } from '@/ui/components';
import { Donut, sliceColor } from '@/ui/Donut';
import { useProgress } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

const H = 140;

/** Donut with a legend row per category: colour dot, name, amount and percentage. */
export function CategoryChart({
  slices,
  selected,
  onSelect,
}: {
  slices: Slice[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const t = useTheme();
  const total = slices.reduce((s, x) => s + x.value, 0);
  const data: CategorySpend[] = slices.map((s) => ({
    categoryId: s.id,
    name: s.label,
    amount: s.value,
    count: 1,
    share: total ? s.value / total : 0,
  }));
  return (
    <Animated.View entering={FadeIn.duration(300)} style={{ gap: 14 }}>
      <Donut data={data} selected={selected} onSelect={onSelect} />
      {slices.map((s, i) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: sliceColor(i),
            }}
          />
          <T style={{ flex: 1 }} weight="600">
            {s.label}
          </T>
          <T color={t.muted}>{total ? Math.round((s.value / total) * 100) : 0}%</T>
          <T weight="700" style={{ minWidth: 80, textAlign: 'right' }}>
            {formatINR(s.value)}
          </T>
        </View>
      ))}
    </Animated.View>
  );
}

/** Paid versus share for each member. The taller "paid" bar shows who covered extra. */
export function PersonChart({ rows }: { rows: PersonBar[] }) {
  const t = useTheme();
  const p = useProgress(rows.map((r) => `${r.paid}:${r.share}`).join(','), 600);
  const max = Math.max(...rows.flatMap((r) => [r.paid, r.share]), 1);
  return (
    <Animated.View entering={FadeIn.duration(300)} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <Legend color={t.primary} label="Paid" />
        <Legend color={t.want} label="Share" />
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          height: H,
          gap: 10,
        }}
      >
        {rows.map((r) => (
          <View
            key={r.id}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: 3,
              height: H,
            }}
          >
            <View
              testID={`paid-${r.label}`}
              style={{
                flex: 1,
                height: Math.max(2, (r.paid / max) * H * p),
                backgroundColor: t.primary,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
              }}
            />
            <View
              style={{
                flex: 1,
                height: Math.max(2, (r.share / max) * H * p),
                backgroundColor: t.want,
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {rows.map((r) => (
          <T key={r.id} size={12} color={t.muted} numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
            {r.label}
          </T>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T weight="600">{r.label}</T>
          <T
            color={r.paid - r.share > 0 ? t.income : r.paid - r.share < 0 ? t.expense : t.muted}
            size={13}
            weight="600"
          >
            paid {formatINR(r.paid)} · share {formatINR(r.share)}
          </T>
        </View>
      ))}
    </Animated.View>
  );
}

/** Spend per day across the trip. */
export function DayChart({ days }: { days: Slice[] }) {
  const t = useTheme();
  const p = useProgress(days.map((d) => d.value).join(','), 600);
  const max = Math.max(...days.map((d) => d.value), 1);
  return (
    <Animated.View entering={FadeIn.duration(300)} style={{ gap: 6 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          height: H,
          gap: days.length > 14 ? 2 : 6,
        }}
      >
        {days.map((d) => (
          <View
            key={d.id}
            testID={`day-${d.id}`}
            style={{
              flex: 1,
              height: Math.max(2, (d.value / max) * H * p),
              backgroundColor: t.primary,
              borderTopLeftRadius: 5,
              borderTopRightRadius: 5,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: days.length > 14 ? 2 : 6 }}>
        {days.map((d) => (
          <T key={d.id} size={10} color={t.muted} style={{ flex: 1, textAlign: 'center' }}>
            {d.label}
          </T>
        ))}
      </View>
      <T size={12} color={t.muted}>
        Highest day: {formatCompactINR(max)}
      </T>
    </Animated.View>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: color,
        }}
      />
      <T size={12} color={t.muted}>
        {label}
      </T>
    </View>
  );
}
