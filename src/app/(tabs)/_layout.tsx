import { Tabs, router } from 'expo-router';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';

import { Icon, type IconName } from '@/ui/Icon';
import { haptic } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

/** The raised "+" in the middle of the bar. It opens Add transaction. */
function AddButton({ desktop }: { desktop: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flex: desktop ? undefined : 1, alignItems: 'center', justifyContent: 'center', paddingVertical: desktop ? 8 : 0 }}>
      <Pressable
        testID="fab-add"
        accessibilityLabel="Add transaction"
        accessibilityRole="button"
        onPress={() => {
          haptic('select');
          router.push('/add');
        }}
        style={({ pressed }) => ({
          width: desktop ? 'auto' : 56,
          height: desktop ? 48 : 56,
          paddingHorizontal: desktop ? 20 : 0,
          borderRadius: desktop ? 18 : 28,
          backgroundColor: t.accent,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          marginTop: desktop ? 0 : -22,
          transform: [{ scale: pressed ? 0.94 : 1 }],
          boxShadow: t.isDark ? `0 0 24px ${t.glow}` : '0 8px 20px rgba(22,138,74,0.35)',
        })}>
        <Icon name="plus" size={26} color={t.isDark ? t.onPrimary : '#FFFFFF'} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  // The bar always sits at the bottom. On wide web screens it becomes a centred floating pill.
  const desktop = false;
  const wide = Platform.OS === 'web' && width >= 700;
  const floating = t.isDark || wide;
  const barSide = wide ? Math.max(14, (width - 560) / 2) : 14;
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ color }: { color: unknown }) => <Icon name={icon} color={color as string} />,
  });
  const glass = Platform.OS === 'web' ? ({ backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' } as object) : {};
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.faint,
        tabBarPosition: desktop ? 'left' : 'bottom',
        tabBarVariant: desktop ? 'material' : 'uikit',
        tabBarStyle: {
          backgroundColor: floating ? (t.isDark ? 'rgba(17,24,21,0.78)' : 'rgba(255,255,255,0.92)') : t.surface,
          borderTopColor: t.border,
          borderRightColor: t.border,
          ...(desktop ? { width: 224, paddingTop: 12 } : {}),
          ...(Platform.OS === 'web' && !desktop ? { height: 68, paddingTop: 6, paddingBottom: 8 } : { paddingTop: 4 }),
          ...(floating
            ? {
                position: 'absolute',
                left: barSide,
                right: barSide,
                bottom: 12,
                borderRadius: 28,
                borderWidth: 1,
                borderColor: t.glassBorder,
                borderTopColor: t.glassBorder,
                boxShadow: t.isDark ? 'none' : '0 8px 28px rgba(14,26,20,0.12)',
                overflow: 'visible',
                ...glass,
              }
            : {}),
        },
        tabBarLabelStyle: { fontFamily: 'Inter_600SemiBold', fontSize: desktop ? 14 : 11 },
        sceneStyle: { backgroundColor: t.bg, paddingBottom: floating ? 92 : 0 },
      }}>
      <Tabs.Screen name="index" options={tab('Home', 'home')} />
      <Tabs.Screen name="transactions" options={tab('Activity', 'list')} />
      <Tabs.Screen
        name="new"
        options={{ title: 'Add', tabBarButton: () => <AddButton desktop={desktop} /> }}
        listeners={{ tabPress: (e) => e.preventDefault() }}
      />
      <Tabs.Screen name="split" options={tab('Split', 'users')} />
      <Tabs.Screen name="accounts" options={tab('Accounts', 'wallet')} />
      <Tabs.Screen name="more" options={{ tabBarButton: () => null, tabBarItemStyle: { display: "none" } }} />
    </Tabs>
  );
}
