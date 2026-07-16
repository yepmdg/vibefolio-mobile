/**
 * On-device LLM state — download / load / generate lifecycle for the GGUF
 * model. When the native module is missing (Expo Go) the status is
 * "unsupported" and the Advisor tab explains the dev-build requirement.
 */

import { create } from 'zustand';

import {
  DEFAULT_MODEL,
  deleteModel,
  downloadModel,
  generate,
  isModelDownloaded,
  isOnDeviceLLMSupported,
  releaseModel,
  type GenerateOptions,
} from '../lib/llm';

export type LLMStatus =
  | 'unsupported' // Expo Go — native module not linked
  | 'not-downloaded'
  | 'downloading'
  | 'ready'
  | 'generating'
  | 'error';

interface LLMState {
  status: LLMStatus;
  progressPct: number;
  error: string | null;
  modelName: string;

  init: () => Promise<void>;
  download: () => Promise<void>;
  removeModel: () => Promise<void>;
  run: (prompt: string, opts?: GenerateOptions) => Promise<string>;
}

export const useLLM = create<LLMState>((set, get) => ({
  status: 'not-downloaded',
  progressPct: 0,
  error: null,
  modelName: DEFAULT_MODEL.name,

  init: async () => {
    if (!isOnDeviceLLMSupported()) {
      set({ status: 'unsupported' });
      return;
    }
    set({ status: (await isModelDownloaded()) ? 'ready' : 'not-downloaded' });
  },

  download: async () => {
    if (get().status === 'downloading') return;
    set({ status: 'downloading', progressPct: 0, error: null });
    try {
      await downloadModel(DEFAULT_MODEL, (pct) => set({ progressPct: pct }));
      set({ status: 'ready', progressPct: 100 });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },

  removeModel: async () => {
    await deleteModel();
    set({ status: 'not-downloaded', progressPct: 0 });
  },

  run: async (prompt, opts) => {
    const { status } = get();
    if (status !== 'ready') throw new Error('Model is not ready.');
    set({ status: 'generating', error: null });
    try {
      const text = await generate(prompt, opts);
      set({ status: 'ready' });
      return text;
    } catch (e) {
      // A failed generation can leave a broken context — release it.
      await releaseModel().catch(() => undefined);
      const message = e instanceof Error ? e.message : String(e);
      set({ status: 'error', error: message });
      throw new Error(message);
    }
  },
}));
