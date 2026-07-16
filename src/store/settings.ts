/**
 * Settings store.
 * - IBKR Flex token + Query ID live in expo-secure-store (Keychain / Keystore).
 * - Non-sensitive preferences live in AsyncStorage.
 * All data stays on the device — nothing is ever sent to a vibefolio server
 * (there is none).
 */

import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_TOKEN = 'ibkr_flex_token';
const KEY_QUERY_ID = 'ibkr_flex_query_id';
const KEY_DISCLAIMER = 'settings.disclaimerAccepted';
const KEY_DESKTOP_URL = 'settings.desktopUrl';
const KEY_USE_DESKTOP = 'settings.useDesktop';

interface SettingsState {
  hydrated: boolean;
  disclaimerAccepted: boolean;
  flexToken: string;
  flexQueryId: string;
  desktopUrl: string;
  /** Prefer the LAN desktop for AI + sync when reachable. */
  useDesktop: boolean;

  hydrate: () => Promise<void>;
  acceptDisclaimer: () => Promise<void>;
  setFlexCredentials: (token: string, queryId: string) => Promise<void>;
  setDesktopUrl: (url: string) => Promise<void>;
  setUseDesktop: (value: boolean) => Promise<void>;
}

export const useSettings = create<SettingsState>((set) => ({
  hydrated: false,
  disclaimerAccepted: false,
  flexToken: '',
  flexQueryId: '',
  desktopUrl: '',
  useDesktop: false,

  hydrate: async () => {
    try {
      const [token, queryId, disclaimer, desktopUrl, useDesktop] = await Promise.all([
        SecureStore.getItemAsync(KEY_TOKEN).catch(() => null),
        SecureStore.getItemAsync(KEY_QUERY_ID).catch(() => null),
        AsyncStorage.getItem(KEY_DISCLAIMER),
        AsyncStorage.getItem(KEY_DESKTOP_URL),
        AsyncStorage.getItem(KEY_USE_DESKTOP),
      ]);
      set({
        hydrated: true,
        flexToken: token ?? '',
        flexQueryId: queryId ?? '',
        disclaimerAccepted: disclaimer === '1',
        desktopUrl: desktopUrl ?? '',
        useDesktop: useDesktop === '1',
      });
    } catch {
      set({ hydrated: true });
    }
  },

  acceptDisclaimer: async () => {
    set({ disclaimerAccepted: true });
    await AsyncStorage.setItem(KEY_DISCLAIMER, '1');
  },

  setFlexCredentials: async (token, queryId) => {
    const t = token.trim();
    const q = queryId.trim();
    set({ flexToken: t, flexQueryId: q });
    if (t) await SecureStore.setItemAsync(KEY_TOKEN, t);
    else await SecureStore.deleteItemAsync(KEY_TOKEN).catch(() => undefined);
    if (q) await SecureStore.setItemAsync(KEY_QUERY_ID, q);
    else await SecureStore.deleteItemAsync(KEY_QUERY_ID).catch(() => undefined);
  },

  setDesktopUrl: async (url) => {
    set({ desktopUrl: url.trim() });
    await AsyncStorage.setItem(KEY_DESKTOP_URL, url.trim());
  },

  setUseDesktop: async (value) => {
    set({ useDesktop: value });
    await AsyncStorage.setItem(KEY_USE_DESKTOP, value ? '1' : '0');
  },
}));
