import { Linking, Platform } from 'react-native';

export const APP_LINK = 'https://ayush5474.github.io/cashlytix-app/app/';

export const inviteMessage = (group: string) =>
  `Join our '${group}' group on Cashlytix to track shared expenses: ${APP_LINK}`;

export const whatsappUrl = (message: string, phone?: string) => {
  const digits = (phone ?? '').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
};

export const openWhatsApp = (message: string, phone?: string) => Linking.openURL(whatsappUrl(message, phone));

interface PickedContact {
  name?: string[];
  tel?: string[];
  email?: string[];
}

/** The browser Contact Picker (Chrome on Android). Not available on iPhone or desktop browsers. */
export const canPickContacts = () =>
  Platform.OS === 'web' && typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in globalThis;

export async function pickContact(): Promise<{ name: string; phone?: string; email?: string } | null> {
  if (!canPickContacts()) return null;
  try {
    const nav = navigator as unknown as { contacts: { select: (p: string[], o: { multiple: boolean }) => Promise<PickedContact[]> } };
    const [c] = await nav.contacts.select(['name', 'tel', 'email'], { multiple: false });
    if (!c) return null;
    return { name: c.name?.[0] ?? '', phone: c.tel?.[0], email: c.email?.[0] };
  } catch {
    return null;
  }
}
