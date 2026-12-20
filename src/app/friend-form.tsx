import { useState } from 'react';
import { View } from 'react-native';

import { useStore } from '@/store/useStore';
import { Button, Field, Sheet, T, closeSheet } from '@/ui/components';
import { canPickContacts, pickContact } from '@/ui/invite';
import { useTheme } from '@/ui/theme';

export default function FriendForm() {
  const t = useTheme();
  const addFriend = useStore((s) => s.addFriend);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!name.trim()) return setError("Enter your friend's name.");
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return setError('That email does not look right.');
    addFriend(name, { phone, email });
    closeSheet();
  };

  const fromContacts = async () => {
    const c = await pickContact();
    if (!c) return;
    if (c.name) setName(c.name);
    if (c.phone) setPhone(c.phone);
    if (c.email) setEmail(c.email);
  };

  return (
    <Sheet title="Add friend" onClose={closeSheet} footer={<Button testID="save-friend" label="Add friend" onPress={save} />}>
      {canPickContacts() && <Button variant="soft" label="Pick from contacts" onPress={fromContacts} testID="pick-contact" />}
      <Field testID="friend-name" label="Name" value={name} onChangeText={setName} placeholder="e.g. Asha" onSubmitEditing={save} autoFocus />
      <Field testID="friend-phone" label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+91 98765 43210" />
      <Field testID="friend-email" label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="asha@example.com" />
      <View style={{ gap: 6 }}>
        <T size={13} color={t.muted}>
          Add phone or email to connect them later.
        </T>
        <T size={13} color={t.muted}>
          Friends do not need the app. You track the amounts here and can share a summary on WhatsApp.
        </T>
      </View>
      {error && <T color={t.expense} weight="600">{error}</T>}
    </Sheet>
  );
}
