/**
 * On-device LLM via llama.rn (react-native binding of llama.cpp).
 *
 * The GGUF model is NEVER bundled in the binary (store size limits) — it is
 * downloaded on first use from Hugging Face into the app's document directory.
 *
 * llama.rn is a NATIVE module: it works in a development build / store build
 * (after `npx expo prebuild`), but NOT in Expo Go. The app feature-detects the
 * native module and gracefully disables on-device AI when it is missing.
 */

import { TurboModuleRegistry } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

export interface ModelSpec {
  id: string;
  name: string;
  url: string;
  fileName: string;
  /** Used for progress when the server omits Content-Length. */
  approxBytes: number;
}

/** Small instruct model — good quality/size tradeoff for phones (~1.1 GB). */
export const DEFAULT_MODEL: ModelSpec = {
  id: 'qwen3-1.7b-q4km',
  name: 'Qwen3 1.7B Instruct (Q4_K_M)',
  url: 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf',
  fileName: 'Qwen3-1.7B-Q4_K_M.gguf',
  approxBytes: 1_120_000_000,
};

const MODELS_DIR = `${FileSystem.documentDirectory ?? ''}models/`;

export function modelPath(spec: ModelSpec = DEFAULT_MODEL): string {
  return `${MODELS_DIR}${spec.fileName}`;
}

// ---------------------------------------------------------------------------
// Native module feature detection (Expo Go -> gracefully unavailable)
// ---------------------------------------------------------------------------

type LlamaModule = typeof import('llama.rn');
type LlamaContext = Awaited<ReturnType<LlamaModule['initLlama']>>;

let cachedAvailability: boolean | null = null;

/**
 * True when the llama.rn native module is linked into this binary
 * (development build or store build). False in Expo Go.
 */
export function isOnDeviceLLMSupported(): boolean {
  if (cachedAvailability !== null) return cachedAvailability;
  try {
    cachedAvailability = TurboModuleRegistry.get('RNLlama') != null;
  } catch {
    cachedAvailability = false;
  }
  return cachedAvailability;
}

function getLlama(): LlamaModule {
  if (!isOnDeviceLLMSupported()) {
    throw new Error(
      'On-device AI requires a development build — the llama.rn native module is not available in Expo Go. ' +
        'Run: npx expo prebuild && npx expo run:ios (or run:android), or use Connect to desktop mode.',
    );
  }
  // Safe: native module verified above.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('llama.rn') as LlamaModule;
}

// ---------------------------------------------------------------------------
// Model file management
// ---------------------------------------------------------------------------

/** Model is considered present only when the file is plausibly complete. */
export async function isModelDownloaded(spec: ModelSpec = DEFAULT_MODEL): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(modelPath(spec));
    return info.exists && !info.isDirectory && (info.size ?? 0) > spec.approxBytes * 0.5;
  } catch {
    return false;
  }
}

export async function downloadModel(
  spec: ModelSpec = DEFAULT_MODEL,
  onProgress?: (pct: number) => void,
): Promise<string> {
  await FileSystem.makeDirectoryAsync(MODELS_DIR, { intermediates: true }).catch(() => undefined);
  const dest = modelPath(spec);
  const resumable = FileSystem.createDownloadResumable(spec.url, dest, {}, (p) => {
    const total =
      p.totalBytesExpectedToWrite > 0 ? p.totalBytesExpectedToWrite : spec.approxBytes;
    onProgress?.(Math.max(0, Math.min(100, (p.totalBytesWritten / total) * 100)));
  });
  const result = await resumable.downloadAsync();
  if (!result?.uri) throw new Error('Model download did not complete.');
  if (result.status && result.status >= 400) {
    await deleteModel(spec);
    throw new Error(`Model download failed (HTTP ${result.status}).`);
  }
  return dest;
}

export async function deleteModel(spec: ModelSpec = DEFAULT_MODEL): Promise<void> {
  await releaseModel();
  await FileSystem.deleteAsync(modelPath(spec), { idempotent: true });
}

// ---------------------------------------------------------------------------
// Inference
// ---------------------------------------------------------------------------

let context: LlamaContext | null = null;

export async function loadModel(spec: ModelSpec = DEFAULT_MODEL): Promise<void> {
  if (context) return;
  const llama = getLlama();
  if (!(await isModelDownloaded(spec))) {
    throw new Error('Model not downloaded yet.');
  }
  context = await llama.initLlama({
    model: modelPath(spec).replace('file://', ''),
    n_ctx: 4096,
    n_gpu_layers: 99, // Metal / OpenCL where available; llama.cpp falls back to CPU
    use_mlock: true,
  });
}

export async function releaseModel(): Promise<void> {
  if (context) {
    try {
      await context.release();
    } catch {
      // already gone
    }
    context = null;
  }
}

export function isModelLoaded(): boolean {
  return context != null;
}

/** Remove Qwen3 <think> blocks and trim. */
export function cleanOutput(text: string): string {
  return text
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .replace(/^\s*<think>[\s\S]*$/g, '')
    .trim();
}

export interface GenerateOptions {
  system?: string;
  maxTokens?: number;
  temperature?: number;
  /** Streaming callback — receives each new token as it is generated. */
  onToken?: (token: string) => void;
}

/**
 * Run a single chat completion on-device. The model's chat template is applied
 * by llama.cpp; thinking is disabled to keep mobile latency low.
 */
export async function generate(prompt: string, opts: GenerateOptions = {}): Promise<string> {
  await loadModel();
  if (!context) throw new Error('Model failed to load.');

  const messages = [
    ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
    { role: 'user', content: prompt },
  ];

  const result = await context.completion(
    {
      messages,
      n_predict: opts.maxTokens ?? 512,
      temperature: opts.temperature ?? 0.4,
      top_p: 0.9,
      chat_template_kwargs: { enable_thinking: false },
      stop: ['<|im_end|>', '<|endoftext|>'],
    },
    opts.onToken ? (data) => opts.onToken?.(data.token) : undefined,
  );

  return cleanOutput(result.text ?? '');
}
