import { router } from 'expo-router';
import { View } from 'react-native';

import { useStore } from '@/store/useStore';
import { Button, Field, Sheet, T, closeSheet } from '@/ui/components';
import { useTheme } from '@/ui/theme';

/** Your name (used in the Home greeting) and sign-in. Settings live behind their own button. */
export default function Profile() {
  const t = useTheme();
  const name = useStore((s) => s.settings.name ?? '');
  const setSettings = useStore((s) => s.setSettings);
  return (
    <Sheet title="Your profile" onClose={closeSheet} footer={<Button label="Done" onPress={closeSheet} testID="profile-done" />}>
      <Field
        testID="profile-name"
        label="Your name"
        value={name}
        onChangeText={(v) => setSettings({ name: v })}
        placeholder="Shown in the Home greeting"
        autoCapitalize="words"
      />
      <View style={{ gap: 8 }}>
        <T size={13} color={t.muted}>
          Log in to back up and sync your data across devices.
        </T>
        <Button label="Log in or sign up" variant="soft" onPress={() => router.replace('/auth')} testID="profile-auth" />
      </View>
    </Sheet>
  );
}
