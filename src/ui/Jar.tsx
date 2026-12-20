import { useId } from 'react';
import { View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import type { CategoryColorKey } from '@/domain/types';
import { T } from '@/ui/components';
import { useSwatch } from '@/ui/CategoryTile';
import { useProgress } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

const BODY = 'M14 22 H66 A8 8 0 0 1 74 30 V84 A14 14 0 0 1 60 98 H20 A14 14 0 0 1 6 84 V30 A8 8 0 0 1 14 22 Z';

/** A rounded jar that fills from the bottom to the percentage saved. */
export function SavingsJar({ percent, color, size = 96 }: { percent: number; color: CategoryColorKey; size?: number }) {
  const t = useTheme();
  const cid = `jar-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const sw = useSwatch(color);
  const p = useProgress(percent, 900);
  const level = Math.max(0, Math.min(100, percent)) / 100;
  const bodyTop = 22;
  const bodyH = 76;
  const fillH = bodyH * level * p;
  return (
    <View style={{ width: size, height: size * 1.25, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size * 1.25} viewBox="0 0 80 100">
        <Defs>
          <ClipPath id={cid}>
            <Path d={BODY} />
          </ClipPath>
        </Defs>
        <Rect x={20} y={6} width={40} height={11} rx={5} fill={t.track} />
        <Path d={BODY} fill={sw.bg} />
        <G clipPath={`url(#${cid})`}>
          <Rect x={0} y={bodyTop + bodyH - fillH} width={80} height={fillH + 1} fill={sw.fg} opacity={0.9} />
        </G>
        <Path d={BODY} fill="none" stroke={sw.fg} strokeWidth={2} opacity={0.55} />
      </Svg>
      <View style={{ position: 'absolute', top: size * 0.55 }}>
        <T size={size * 0.2} weight="700" color="#FFFFFF" style={{ textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 }} testID="jar-percent">
          {percent}%
        </T>
      </View>
    </View>
  );
}
