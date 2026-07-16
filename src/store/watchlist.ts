/**
 * Watchlist store — a small list of tickers (up to 30) with live Yahoo quotes
 * and 7-day news headlines. Tickers persist in AsyncStorage.
 */

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { fetchNews, fetchQuotes, type NewsItem, type Quote } from '../lib/yahoo';

const KEY_TICKERS = 'watchlist.tickers';
export const MAX_TICKERS = 30;

const DEFAULT_TICKERS = ['AAPL', 'MSFT', 'NVDA', 'AMZN', 'GOOGL'];

interface WatchlistState {
  tickers: string[];
  quotes: Record<string, Quote>;
  news: Record<string, NewsItem[]>;
  refreshing: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  add: (ticker: string) => Promise<string | null>;
  remove: (ticker: string) => Promise<void>;
  refresh: () => Promise<void>;
  loadNews: (ticker: string) => Promise<void>;
}

export const useWatchlist = create<WatchlistState>((set, get) => ({
  tickers: DEFAULT_TICKERS,
  quotes: {},
  news: {},
  refreshing: false,
  error: null,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY_TICKERS);
      if (raw) {
        const tickers = (JSON.parse(raw) as string[]).filter(Boolean);
        if (tickers.length > 0) set({ tickers });
      }
    } catch {
      // keep defaults
    }
  },

  add: async (ticker) => {
    const t = ticker.trim().toUpperCase();
    if (!/^[A-Z0-9.^-]{1,10}$/.test(t)) return 'Enter a valid ticker symbol.';
    const { tickers } = get();
    if (tickers.includes(t)) return `${t} is already on the watchlist.`;
    if (tickers.length >= MAX_TICKERS) return `Watchlist is capped at ${MAX_TICKERS} tickers.`;
    const next = [...tickers, t];
    set({ tickers: next });
    await AsyncStorage.setItem(KEY_TICKERS, JSON.stringify(next));
    // Fetch the new quote in the background
    fetchQuotes([t])
      .then((q) => set((s) => ({ quotes: { ...s.quotes, ...q } })))
      .catch(() => undefined);
    return null;
  },

  remove: async (ticker) => {
    const next = get().tickers.filter((t) => t !== ticker);
    set({ tickers: next });
    await AsyncStorage.setItem(KEY_TICKERS, JSON.stringify(next));
  },

  refresh: async () => {
    if (get().refreshing) return;
    set({ refreshing: true, error: null });
    try {
      const quotes = await fetchQuotes(get().tickers);
      const gotAny = Object.keys(quotes).length > 0;
      set({
        quotes: { ...get().quotes, ...quotes },
        refreshing: false,
        error: gotAny ? null : 'Could not fetch quotes — check your connection.',
      });
    } catch (e) {
      set({ refreshing: false, error: e instanceof Error ? e.message : String(e) });
    }
  },

  loadNews: async (ticker) => {
    try {
      const items = await fetchNews(ticker);
      set((s) => ({ news: { ...s.news, [ticker]: items } }));
    } catch {
      set((s) => ({ news: { ...s.news, [ticker]: [] } }));
    }
  },
}));
