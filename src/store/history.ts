/**
 * Reports / History store — past AI evaluations, stored locally in
 * AsyncStorage only. Nothing leaves the device.
 */

import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY_HISTORY = 'history.evaluations';
const MAX_ITEMS = 100;

export interface Evaluation {
  id: string;
  ts: number;
  kind: 'portfolio' | 'ticker';
  ticker?: string;
  title: string;
  output: string;
  engine: 'on-device' | 'desktop';
  regime?: string;
  model?: string;
}

interface HistoryState {
  evaluations: Evaluation[];
  hydrate: () => Promise<void>;
  add: (e: Omit<Evaluation, 'id' | 'ts'>) => Promise<Evaluation>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
}

async function persist(evaluations: Evaluation[]) {
  await AsyncStorage.setItem(KEY_HISTORY, JSON.stringify(evaluations)).catch(() => undefined);
}

export const useHistory = create<HistoryState>((set, get) => ({
  evaluations: [],

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(KEY_HISTORY);
      if (raw) set({ evaluations: JSON.parse(raw) as Evaluation[] });
    } catch {
      // start empty
    }
  },

  add: async (e) => {
    const evaluation: Evaluation = {
      ...e,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ts: Date.now(),
    };
    const evaluations = [evaluation, ...get().evaluations].slice(0, MAX_ITEMS);
    set({ evaluations });
    await persist(evaluations);
    return evaluation;
  },

  remove: async (id) => {
    const evaluations = get().evaluations.filter((e) => e.id !== id);
    set({ evaluations });
    await persist(evaluations);
  },

  clear: async () => {
    set({ evaluations: [] });
    await AsyncStorage.removeItem(KEY_HISTORY).catch(() => undefined);
  },
}));
