import type { HumanizeIntensity, HumanizeResult, ToneProfileId } from '../types';
import {
  analyzeTextProfile,
  applyDeterministicDeAiCleanup,
  buildFreeHumanizeResult,
  stripAiArtifacts,
} from './linguistics';

const TRANSFORMERS_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';
const WEBGPU_MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';
const WASM_MODEL_ID = 'HuggingFaceTB/SmolLM2-360M-Instruct';

type TextGenPipeline = (
  messages: Array<{ role: string; content: string }>,
  options: Record<string, unknown>
) => Promise<Array<{ generated_text: Array<{ role: string; content: string }> | string }>>;

let cachedGenerator: TextGenPipeline | null = null;
let cachedModelId: string | null = null;
let loadingPromise: Promise<TextGenPipeline> | null = null;

interface ChromeLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}

interface ChromeLanguageModelApi {
  availability?: () => Promise<string>;
  create: (opts?: { systemPrompt?: string; temperature?: number; topK?: number }) => Promise<ChromeLanguageModelSession>;
}

async function tryChromeBuiltInAi(
  prompt: string,
  systemPrompt: string
): Promise<string | null> {
  const g = globalThis as unknown as { LanguageModel?: ChromeLanguageModelApi };
  if (!g.LanguageModel || typeof g.LanguageModel.create !== 'function') {
    return null;
  }
  try {
    if (typeof g.LanguageModel.availability === 'function') {
      const avail = await g.LanguageModel.availability();
      if (avail === 'unavailable' || avail === 'no') {
        return null;
      }
    }
    const session = await g.LanguageModel.create({
      systemPrompt,
      temperature: 0.9,
      topK: 40,
    });
    try {
      const out = await session.prompt(prompt);
      return typeof out === 'string' && out.trim() ? out.trim() : null;
    } finally {
      session.destroy?.();
    }
  } catch {
    return null;
  }
}

async function hasWebGpu(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & { gpu?: { requestAdapter?: () => Promise<unknown> } };
    if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function getTransformersGenerator(
  onProgress?: (label: string, percent?: number) => void
): Promise<{ generator: TextGenPipeline; modelId: string }> {
  if (cachedGenerator && cachedModelId) {
    return { generator: cachedGenerator, modelId: cachedModelId };
  }

  if (!loadingPromise) {
    loadingPromise = (async () => {
      const useGpu = await hasWebGpu();
      const modelId = useGpu ? WEBGPU_MODEL_ID : WASM_MODEL_ID;
      onProgress?.(`Loading free browser AI (${useGpu ? 'WebGPU' : 'CPU WASM'})…`, 5);

      const mod = (await import(/* @vite-ignore */ TRANSFORMERS_CDN)) as {
        pipeline: (
          task: string,
          model: string,
          opts: Record<string, unknown>
        ) => Promise<TextGenPipeline>;
      };

      const pipe = await mod.pipeline('text-generation', modelId, {
        device: useGpu ? 'webgpu' : 'wasm',
        dtype: 'q4',
        progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
          if (typeof info?.progress === 'number') {
            onProgress?.(
              `Downloading free AI model (${Math.round(info.progress)}%)…`,
              Math.round(info.progress)
            );
          } else if (info?.status === 'ready') {
            onProgress?.('Free browser AI ready — rewriting…', 100);
          }
        },
      });

      cachedGenerator = pipe;
      cachedModelId = modelId;
      return pipe;
    })().catch((err) => {
      loadingPromise = null;
      throw err;
    });
  }

  const generator = await loadingPromise;
  return { generator, modelId: cachedModelId ?? WASM_MODEL_ID };
}

export function isBrowserNeuralLoaded(): boolean {
  return Boolean(cachedGenerator);
}

const TONE_PROMPT_HINTS: Record<ToneProfileId, string> = {
  natural: 'casual, plainspoken everyday person typing naturally',
  'warm-empathetic': 'warm, sincere, human voice',
  concise: 'short, direct, clutter-free human writing',
  fluency: 'smooth, clear everyday writing',
  conversational: 'relaxed spoken tone with contractions',
  diplomatic: 'polite, plainspoken professional tone without corporate buzzwords',
  executive: 'direct, concise leadership tone',
  'academic-authentic': 'clear original student/researcher voice without essay clichés',
  'heartfelt-support': 'quiet, genuine human empathy',
};

export async function runBrowserNeuralHumanize(params: {
  text: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  tone?: ToneProfileId;
  intensity?: HumanizeIntensity;
  contextBrief?: string;
  rephraseVariation?: boolean;
  onProgress?: (label: string, percent?: number) => void;
}): Promise<HumanizeResult> {
  const tone: ToneProfileId = params.tone ?? 'natural';
  const intensity: HumanizeIntensity = params.intensity ?? 'deep';
  const targetLanguage = params.targetLanguage || 'English';
  const cleanSource = stripAiArtifacts(params.text).cleanedText || params.text.trim();

  const systemPrompt = [
    `Rewrite the user's text in ${targetLanguage} so it sounds genuinely written by a real human in a ${TONE_PROMPT_HINTS[tone]}.`,
    'Rules:',
    '- Change the sentence structures, word choices, and sentence openings completely while keeping every real fact, skill, name, and number accurate.',
    '- Mix short direct sentences (5-9 words) with longer everyday multi-clause sentences.',
    '- Use natural contractions ("I\'m", "don\'t", "it\'s") unless formal/academic mode.',
    '- Never use AI buzzwords ("delve", "moreover", "furthermore", "in conclusion", "detail-oriented", "expertise", "utilize", "tapestry"), em-dashes, or semicolons.',
    '- Output ONLY the rewritten text with zero intro, quotes, or explanation.',
  ].join('\n');

  const userPrompt = [
    params.contextBrief ? `Context: ${params.contextBrief}` : '',
    params.rephraseVariation ? 'Use a fresh phrasing and different opening than usual.' : '',
    `Rewrite this text naturally:\n${cleanSource}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 1. Try Chrome Built-in Gemini Nano first (0 download)
  onProgressSafe(params.onProgress, 'Checking on-device browser AI…');
  let rawRewrite = await tryChromeBuiltInAi(userPrompt, systemPrompt);
  let modelUsed = 'chrome-built-in-ai';

  // 2. Otherwise run Transformers.js WebGPU / WASM model in browser
  if (!rawRewrite) {
    const { generator, modelId } = await getTransformersGenerator(params.onProgress);
    modelUsed = modelId;
    onProgressSafe(params.onProgress, 'Rewriting with free browser AI…');

    const maxNewTokens = Math.min(700, Math.max(180, Math.round(cleanSource.split(/\s+/).length * 2.2)));
    const out = await generator(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      {
        max_new_tokens: maxNewTokens,
        temperature: params.rephraseVariation ? 0.98 : 0.88,
        top_p: 0.92,
        do_sample: true,
        repetition_penalty: 1.12,
      }
    );

    const firstOut = out?.[0]?.generated_text;
    if (Array.isArray(firstOut)) {
      const lastMsg = firstOut[firstOut.length - 1];
      rawRewrite = typeof lastMsg?.content === 'string' ? lastMsg.content.trim() : '';
    } else if (typeof firstOut === 'string') {
      rawRewrite = firstOut.trim();
    }
  }

  // Clean output & fall back gracefully if model output was empty/too short
  const cleanedNeural = applyDeterministicDeAiCleanup(
    (rawRewrite ?? '').replace(/^["']|["']$/g, '').trim()
  );
  const srcWords = cleanSource.split(/\s+/).length;
  const outWords = cleanedNeural.split(/\s+/).length;

  if (!cleanedNeural || outWords < Math.max(4, Math.floor(srcWords * 0.35))) {
    return buildFreeHumanizeResult({
      text: params.text,
      sourceLanguage: params.sourceLanguage,
      targetLanguage,
      tone,
      intensity,
      contextBrief: params.contextBrief,
      rephraseVariation: params.rephraseVariation,
    });
  }

  // Run light de-AI polish over the neural rewrite to eliminate any residual AI tells
  const polished = buildFreeHumanizeResult({
    text: cleanedNeural,
    sourceLanguage: params.sourceLanguage,
    targetLanguage,
    tone,
    intensity: 'balanced',
    contextBrief: params.contextBrief,
  });

  const sourceReport = analyzeTextProfile(params.text);
  const outputReport = analyzeTextProfile(polished.humanizedText, cleanSource);

  return {
    id: `vh_bai_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    sourceText: params.text,
    humanizedText: polished.humanizedText,
    sourceLanguage: params.sourceLanguage || 'Auto-detect',
    detectedLanguage: params.sourceLanguage && params.sourceLanguage !== 'Auto-detect' ? params.sourceLanguage : 'English',
    targetLanguage,
    tone,
    intensity,
    contextBrief: params.contextBrief || '',
    passesUsed: 2,
    modeUsed: 'browser-ai',
    modelUsed,
    removedUnwanted: polished.removedUnwanted,
    culturalNotes: [
      `Rewritten locally in your browser via ${modelUsed} (zero API keys, zero server cost).`,
      'Followed by a deterministic de-AI cadence & cliché audit pass.',
    ],
    toneAlignment: `${TONE_PROMPT_HINTS[tone]} · free browser AI`,
    alternativeOpenings: polished.alternativeOpenings,
    sourceReport,
    outputReport,
  };
}

function onProgressSafe(
  cb: ((label: string, percent?: number) => void) | undefined,
  label: string,
  percent?: number
) {
  try {
    cb?.(label, percent);
  } catch {
    // Ignore UI callback errors
  }
}
