/**
 * Market regime store — deterministic gate computed from SPY closes
 * (on-phone port of pipeline/regime.py), or fetched from the LAN desktop
 * when "Connect to desktop" is enabled. Cached for 30 minutes.
 */

import { create } from 'zustand';

import { fetchRegime, type Regime } from '../lib/regime';
import { fetchDesktopRegime } from '../lib/desktop';
import { useSettings } from './settings';

const TTL_MS = 30 * 60 * 1000;

interface RegimeState {
  regime: Regime | null;
  loading: boolean;
  source: 'device' | 'desktop' | null;
  refresh: (force?: boolean) => Promise<void>;
}

export const useRegime = create<RegimeState>((set, get) => ({
  regime: null,
  loading: false,
  source: null,

  refresh: async (force = false) => {
    const { regime, loading } = get();
    if (loading) return;
    if (!force && regime?.computedAt && Date.now() - regime.computedAt < TTL_MS) return;

    set({ loading: true });
    const { useDesktop, desktopUrl } = useSettings.getState();

    if (useDesktop && desktopUrl) {
      try {
        const fromDesktop = await fetchDesktopRegime(desktopUrl);
        set({ regime: fromDesktop, source: 'desktop', loading: false });
        return;
      } catch {
        // fall through to on-phone computation
      }
    }
    const computed = await fetchRegime();
    set({ regime: computed, source: 'device', loading: false });
  },
}));
