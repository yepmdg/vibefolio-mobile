/**
 * IBKR portfolio store — syncs via the Flex Web Service (direct HTTPS from
 * the phone) or via the LAN desktop when "Connect to desktop" is enabled.
 * The last successful portfolio is cached in AsyncStorage so the tab renders
 * instantly offline.
 */

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { FlexError, syncPortfolio, type FlexPortfolio } from '../lib/ibkrFlex';
import { desktopSync } from '../lib/desktop';
import { useSettings } from './settings';

const KEY_CACHE = 'portfolio.cache';

interface PortfolioState {
  portfolio: FlexPortfolio | null;
  syncing: boolean;
  progress: string;
  error: string | null;
  /** True when IBKR said the token / Query ID is wrong or expired (1003/1012/1015/1020). */
  credentialsInvalid: boolean;
  lastSyncAt: number | null;
  /** Rebalance advice returned by the desktop, when desktop sync was used. */
  desktopAdvice: string | null;

  hydrate: () => Promise<void>;
  sync: () => Promise<void>;
}

export const usePortfolio = create<PortfolioState>((set, get) => ({
  portfolio: null,
  syncing: false,
  progress: '',
  error: null,
  credentialsInvalid: false,
  lastSyncAt: null,
  desktopAdvice: null,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY_CACHE);
      if (raw) {
        const cached = JSON.parse(raw) as { portfolio: FlexPortfolio; lastSyncAt: number };
        set({ portfolio: cached.portfolio, lastSyncAt: cached.lastSyncAt });
      }
    } catch {
      // ignore cache errors
    }
  },

  sync: async () => {
    if (get().syncing) return;
    const { flexToken, flexQueryId, useDesktop, desktopUrl } = useSettings.getState();
    set({ syncing: true, error: null, credentialsInvalid: false, progress: 'Starting sync...' });
    try {
      let portfolio: FlexPortfolio;
      let desktopAdvice: string | null = null;

      if (useDesktop && desktopUrl) {
        set({ progress: 'Syncing via desktop...' });
        const result = await desktopSync(desktopUrl);
        portfolio = result.portfolio;
        desktopAdvice = result.rebalancing;
      } else {
        if (!flexToken || !flexQueryId) {
          throw new FlexError('Missing Flex token or Query ID.');
        }
        portfolio = await syncPortfolio(flexToken, flexQueryId, (msg) =>
          set({ progress: msg }),
        );
      }

      const lastSyncAt = Date.now();
      set({ portfolio, lastSyncAt, desktopAdvice, syncing: false, progress: '' });
      await AsyncStorage.setItem(KEY_CACHE, JSON.stringify({ portfolio, lastSyncAt }));
    } catch (e) {
      set({
        syncing: false,
        progress: '',
        error: e instanceof Error ? e.message : String(e),
        credentialsInvalid: e instanceof FlexError && e.credentialsInvalid,
      });
    }
  },
}));
