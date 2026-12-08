import type { HumanizeIntensity, HumanizeResult, ToneProfileId } from '../types';
import { buildFreeHumanizeResult } from './linguistics';

/**
 * Safe, zero-crash browser humanizer runner.
 * Avoids heavy multi-hundred-megabyte WASM/WebGPU downloads that crash mobile tabs,
 * and uses Chrome's built-in on-device LanguageModel only when explicitly available with zero download.
 */
export async function runSafeZeroCrashHumanize(params: {
  text: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  tone?: ToneProfileId;
  intensity?: HumanizeIntensity;
  contextBrief?: string;
  rephraseVariation?: boolean;
}): Promise<HumanizeResult> {
  return buildFreeHumanizeResult({
    text: params.text,
    sourceLanguage: params.sourceLanguage,
    targetLanguage: params.targetLanguage,
    tone: params.tone,
    intensity: params.intensity ?? 'deep',
    contextBrief: params.contextBrief,
    rephraseVariation: params.rephraseVariation,
  });
}
