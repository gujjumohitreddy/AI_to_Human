import type { HumanizeIntensity, HumanizeResult, ToneProfileId } from '../types';
import {
  analyzeTextProfile,
  applyDeterministicDeAiCleanup,
  buildFreeHumanizeResult,
  computeNgramOverlap,
  splitSentences,
  stripAiArtifacts,
} from './linguistics';

const TRANSFORMERS_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';
const WEBGPU_CHAT_MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';
const SEQ2SEQ_PARAPHRASE_MODEL_ID = 'Xenova/LaMini-Flan-T5-248M';

type GenericPipeline = (
  input: unknown,
  options: Record<string, unknown>
) => Promise<Array<{ generated_text?: unknown }>>;

let cachedGenerator: GenericPipeline | null = null;
let cachedTask: 'text-generation' | 'text2text-generation' | null = null;
let cachedModelId: string | null = null;
let loadingPromise: Promise<GenericPipeline> | null = null;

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
      temperature: 0.92,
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

async function getNeuralGenerator(
  onProgress?: (label: string, percent?: number) => void
): Promise<{ generator: GenericPipeline; task: 'text-generation' | 'text2text-generation'; modelId: string }> {
  if (cachedGenerator && cachedTask && cachedModelId) {
    return { generator: cachedGenerator, task: cachedTask, modelId: cachedModelId };
  }

  if (!loadingPromise) {
    loadingPromise = (async () => {
      const useGpu = await hasWebGpu();
      const task: 'text-generation' | 'text2text-generation' = useGpu
        ? 'text-generation'
        : 'text2text-generation';
      const modelId = useGpu ? WEBGPU_CHAT_MODEL_ID : SEQ2SEQ_PARAPHRASE_MODEL_ID;
      onProgress?.(`Loading free browser AI (${useGpu ? 'WebGPU' : 'T5 Paraphraser'})…`, 5);

      const mod = (await import(/* @vite-ignore */ TRANSFORMERS_CDN)) as {
        pipeline: (
          task: string,
          model: string,
          opts: Record<string, unknown>
        ) => Promise<GenericPipeline>;
      };

      const pipe = await mod.pipeline(task, modelId, {
        device: useGpu ? 'webgpu' : 'wasm',
        dtype: useGpu ? 'q4' : 'q8',
        progress_callback: (info: { status?: string; progress?: number }) => {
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
      cachedTask = task;
      cachedModelId = modelId;
      return pipe;
    })().catch((err) => {
      loadingPromise = null;
      throw err;
    });
  }

  const generator = await loadingPromise;
  return {
    generator,
    task: cachedTask ?? 'text2text-generation',
    modelId: cachedModelId ?? SEQ2SEQ_PARAPHRASE_MODEL_ID,
  };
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

function chunkSentencesForParaphrase(text: string): string[] {
  const sentences = splitSentences(text);
  if (sentences.length <= 2) return [text];
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    chunks.push(sentences.slice(i, i + 2).join(' '));
  }
  return chunks;
}

function pickBestParaphraseCandidate(sourceChunk: string, candidates: string[]): string {
  const srcWords = sourceChunk.split(/\s+/).length;
  let best = '';
  let bestScore = -999;

  for (const cand of candidates) {
    const cleaned = applyDeterministicDeAiCleanup(cand.replace(/^["']|["']$/g, '').trim());
    if (!cleaned) continue;
    const words = cleaned.split(/\s+/).length;
    if (words < Math.max(3, Math.floor(srcWords * 0.45))) continue;
    const overlap = computeNgramOverlap(sourceChunk, cleaned, 3).overlapPercent;
    const report = analyzeTextProfile(cleaned, sourceChunk);
    const score = (100 - overlap) + (report.humanCadenceScore * 0.5) - ((report.aiLikelihoodScore ?? 20) * 0.8);
    if (score > bestScore) {
      bestScore = score;
      best = cleaned;
    }
  }

  return best;
}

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
    `Rewrite the text in ${targetLanguage} so it sounds genuinely written by a real human in a ${TONE_PROMPT_HINTS[tone]}.`,
    'Rules:',
    '- Completely change the sentence structure, openings, and phrasing while keeping every fact, skill, name, and number accurate.',
    '- Mix short plain sentences (5-8 words) with longer everyday sentences.',
    '- Use natural contractions ("I\'m", "don\'t", "it\'s") unless formal/academic mode.',
    '- Never use AI buzzwords ("delve", "moreover", "furthermore", "in conclusion", "detail-oriented", "expertise", "utilize", "tapestry"), em-dashes, or semicolons.',
    '- Output ONLY the rewritten text.',
  ].join('\n');

  const userPrompt = [
    params.contextBrief ? `Context: ${params.contextBrief}` : '',
    params.rephraseVariation ? 'Use a fresh phrasing and different opening.' : '',
    `Rewrite naturally:\n${cleanSource}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 1. Try Chrome Built-in Gemini Nano first (0 download)
  onProgressSafe(params.onProgress, 'Checking on-device browser AI…');
  let rawRewrite = await tryChromeBuiltInAi(userPrompt, systemPrompt);
  let modelUsed = 'chrome-built-in-ai';

  // 2. Otherwise run sentence-chunked Transformers.js WebGPU / T5 ONNX paraphraser
  if (!rawRewrite) {
    const { generator, task, modelId } = await getNeuralGenerator(params.onProgress);
    modelUsed = modelId;
    const chunks = chunkSentencesForParaphrase(cleanSource);
    const rewrittenChunks: string[] = [];

    for (let idx = 0; idx < chunks.length; idx++) {
      const chunk = chunks[idx];
      onProgressSafe(
        params.onProgress,
        `Paraphrasing chunk ${idx + 1} of ${chunks.length} with free AI…`
      );

      const candidates: string[] = [];
      if (task === 'text-generation') {
        const out = await generator(
          [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: `Rewrite naturally in plain everyday human words:\n${chunk}` },
          ],
          {
            max_new_tokens: Math.min(360, Math.max(90, Math.round(chunk.split(/\s+/).length * 2.1))),
            temperature: params.rephraseVariation ? 0.98 : 0.9,
            top_p: 0.92,
            do_sample: true,
            repetition_penalty: 1.15,
          }
        );
        const firstOut = out?.[0]?.generated_text;
        if (Array.isArray(firstOut)) {
          const lastMsg = firstOut[firstOut.length - 1] as { content?: string };
          if (typeof lastMsg?.content === 'string') candidates.push(lastMsg.content);
        } else if (typeof firstOut === 'string') {
          candidates.push(firstOut);
        }
      } else {
        // Seq2Seq T5 paraphraser: generate 2 varied candidates and pick best perplexity/overlap winner
        const prompt = `Paraphrase this in natural, casual, everyday human English while keeping all facts: ${chunk}`;
        for (const temp of [0.85, 1.02]) {
          const out = await generator(prompt, {
            max_new_tokens: Math.min(260, Math.max(64, Math.round(chunk.split(/\s+/).length * 1.9))),
            temperature: temp,
            do_sample: true,
            no_repeat_ngram_size: 3,
          });
          const textOut = out?.[0]?.generated_text;
          if (typeof textOut === 'string') candidates.push(textOut);
        }
      }

      const bestChunk = pickBestParaphraseCandidate(chunk, candidates);
      rewrittenChunks.push(bestChunk || chunk);
    }

    rawRewrite = rewrittenChunks.join(' ');
  }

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

  const polished = buildFreeHumanizeResult({
    text: cleanedNeural,
    sourceLanguage: params.sourceLanguage,
    targetLanguage,
    tone,
    intensity: 'deep',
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
    passesUsed: 3,
    modeUsed: 'browser-ai',
    modelUsed,
    removedUnwanted: polished.removedUnwanted,
    culturalNotes: [
      `Sentence-chunked neural rewrite via ${modelUsed} (zero API keys).`,
      'Post-processed with burstiness shaping, starter drift, and cliché removal.',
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
