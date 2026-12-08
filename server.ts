import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  analyzeSentenceRisks,
  analyzeTextProfile,
  applyDeterministicDeAiCleanup,
  buildFreeHumanizeResult,
  generateFreeChatTurn,
  generateFreeSentenceAlternatives,
  rehumanizeFlaggedFree,
  stripAiArtifacts,
} from './src/utils/linguistics.ts';
import type {
  CleanupOptions,
  ConversationMode,
  HumanizeIntensity,
  LinguisticReport,
  RemovedUnwantedItem,
  ToneProfileId,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'gemini-4-hydrogen';
const FALLBACK_MODEL_ID = 'gemini-3.1-flash-lite';
const MAX_INPUT_CHARS = 12000;
const REQUEST_TIMEOUT_MS = 30000;

function resolveApiKey(req?: express.Request): string | null {
  const headerKey = req?.header('x-gemini-api-key')?.trim();
  if (headerKey && headerKey !== 'MY_GEMINI_API_KEY') {
    return headerKey;
  }
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey && envKey !== 'MY_GEMINI_API_KEY') {
    return envKey;
  }
  return null;
}

function getAiClient(req?: express.Request): GoogleGenAI {
  const apiKey = resolveApiKey(req);
  if (!apiKey) {
    const err = new Error(
      'No Gemini API key configured. Add your key in App Settings (top right) or set GEMINI_API_KEY in .env.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 401;
    err.code = 'API_KEY_MISSING';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isRetryableModelError(err: unknown): boolean {
  const e = err as { status?: number; message?: string };
  const status = e?.status;
  const msg = String(e?.message ?? '');
  return (
    status === 429 ||
    status === 503 ||
    (typeof status === 'number' && status >= 500) ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand')
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer) clearTimeout(timer);
    }),
    new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        const err = new Error(`${label} timed out due to temporary high demand.`) as Error & {
          status?: number;
        };
        err.status = 503;
        reject(err);
      }, ms);
    }),
  ]);
}

async function generateWithFallback(
  ai: GoogleGenAI,
  request: {
    contents: string;
    config: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
  }
) {
  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL_ID,
        contents: request.contents,
        config: request.config,
      }),
      REQUEST_TIMEOUT_MS,
      MODEL_ID
    );
    return { response, modelUsed: MODEL_ID };
  } catch (primaryErr: unknown) {
    if (!isRetryableModelError(primaryErr)) {
      throw primaryErr;
    }
    const { thinkingConfig: _omitThinking, ...fallbackConfig } = request.config ?? {};
    // Automatically fall back to Gemini 3.1 Flash Lite when Gemini 4 Hydrogen is overloaded (503/429)
    const response = await withTimeout(
      ai.models.generateContent({
        model: FALLBACK_MODEL_ID,
        contents: request.contents,
        config: fallbackConfig,
      }),
      REQUEST_TIMEOUT_MS,
      FALLBACK_MODEL_ID
    );
    return { response, modelUsed: FALLBACK_MODEL_ID };
  }
}

function safeParseModelJson<T>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

function unwrapErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string } | string;
        message?: string;
      };
      if (typeof parsed.error === 'string' && parsed.error.trim()) return parsed.error.trim();
      if (parsed.error && typeof parsed.error === 'object' && typeof parsed.error.message === 'string') {
        return parsed.error.message.trim();
      }
      if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message.trim();
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

// Reverse proxies intercept 403/502/503/504 and replace JSON bodies with HTML error pages.
// Always map those to proxy-safe JSON status codes (401/429/500) so the client gets clean JSON.
function toProxySafeStatus(status: number): number {
  if (status === 403) return 401;
  if (status === 502 || status === 503 || status === 504) return 429;
  return status >= 400 && status < 600 ? status : 500;
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const e = err as { status?: number; statusCode?: number; code?: string; message?: string };
  const status = e.statusCode ?? e.status ?? 500;
  const rawMessage = unwrapErrorMessage(
    e.message ?? 'Unexpected server error while contacting the language model.'
  );

  if (e.code === 'API_KEY_MISSING') {
    return { status: 401, message: rawMessage, code: 'API_KEY_MISSING' };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 401,
      message: 'API access was rejected. Please verify your Gemini API key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached. Wait a moment and try again, or attach a billing-enabled key in Settings > Secrets.',
      code: 'RESOURCE_EXHAUSTED',
    };
  }
  if (status === 503 || rawMessage.includes('UNAVAILABLE') || rawMessage.toLowerCase().includes('high demand')) {
    return {
      status: 429,
      message: 'The AI model is experiencing temporary high demand. Wait a few seconds and click Try Again.',
      code: 'MODEL_OVERLOADED',
    };
  }
  return {
    status: toProxySafeStatus(status),
    message: rawMessage,
    code: e.code ?? 'GENERATION_FAILED',
  };
}

const TONE_GUIDANCE: Record<ToneProfileId, string> = {
  natural:
    'Write like an ordinary, sharp person typing directly to another person—plain everyday words, natural contractions, slightly uneven human rhythm, zero PR polish.',
  'warm-empathetic':
    'Genuine human warmth and direct honesty—acknowledge the real situation plainly without sounding like a customer-support chatbot or therapy script.',
  concise:
    'Blunt, clear, clutter-free human writing—drop every filler clause, throat-clearing opener, and redundant adjective while keeping every real fact.',
  fluency:
    'Clean, smooth, grammatical prose that still sounds typed by a real human writer—fix awkward phrasing without adding polished AI transitions.',
  conversational:
    'Relaxed spoken cadence with everyday verbs, natural contractions, and casual transitions.',
  diplomatic:
    'Tactful, respectful, plainspoken professional tone—courteous and clear without corporate clichés or stiff passive constructions.',
  executive:
    'Direct, concrete leadership voice—short sentences mixed with clear reasoning, zero buzzwords.',
  'academic-authentic':
    'Clear, original human academic voice—grounded argumentation and natural phrasing, never using formulaic essay transitions ("Furthermore", "In conclusion", "Plays a pivotal role").',
  'heartfelt-support':
    'Quiet, sincere human solidarity—simple words that feel personally written, never generic sympathy clichés.',
};

const INTENSITY_GUIDANCE: Record<HumanizeIntensity, string> = {
  light:
    'Fix grammar, strip unwanted AI clichés, filler, and em-dashes while staying close to the source structure.',
  balanced:
    'Reword stiff sentences into ordinary human speech, break uniform sentence lengths, remove robotic transitions, and keep all factual details.',
  deep:
    'Deconstruct the core facts completely and write fresh, unpolished-feeling human prose from scratch—zero verbatim 3-word overlap, sharp sentence-length contrast, concrete everyday verbs, and zero LLM symmetry.',
};

const ANTI_AI_DETECTOR_RULES = [
  'CRITICAL ANTI-AI-DETECTOR STYLOMETRY RULES (to pass Grammarly & QuillBot AI detection):',
  '- NEVER write in the "fake-casual LinkedIn humanizer" voice. Strictly BAN punchy dramatic hooks and antitheses like: "X isn\'t a Y anymore", "It\'s not just X, it\'s Y", "X only goes so far", "Here\'s the thing", "The truth is", "At the end of the day", "on the same page", "whether you\'re X or Y", "that\'s the only way".',
  '- NEVER use formal LLM clichés or transitions: "Moreover,", "Furthermore,", "Additionally,", "However,", "Therefore,", "Consequently,", "Ultimately,", "In conclusion,", "In addition,", "As a result,", "That being said,", "With that in mind,", "On the other hand,", "Notably,", "Specifically,", "It is important/worth noting", "When it comes to", "delve", "tapestry", "testament", "pivotal", "crucial", "vital", "seamless", "robust", "comprehensive", "leverage", "streamline", "elevate", "foster", "navigate", "underscore", "serves as", "plays a significant role", "facilitate", "empower", "holistic", "multifaceted", "landscape", "ever-evolving", "myriad", "plethora", "tailored to", "reach out to", "need a hand?", "rest assured", "moving forward".',
  '- NEVER end sentences with trailing participial "-ing" clauses like ", making it easier to...", ", ensuring that...", ", allowing teams to...", or ", highlighting the need...". Split those into plain separate clauses or normal finite verbs.',
  '- NEVER use symmetrical "rule-of-three" adjective/noun triplets ("fast, reliable, and scalable"). Use 1 or 2 concrete words instead.',
  '- NEVER use em-dashes (—), en-dashes (–), or semicolons (;). Only use regular periods, commas, parentheses, and question marks.',
  '- Vary sentence length sharply: mix short blunt sentences (4-9 words) with longer, looser multi-clause sentences (20-32 words) connected with everyday words like "because", "though", "since", "so", or "when".',
  '- Unless Formal/Academic mode is active, use natural contractions ("don\'t", "it\'s", "we\'re", "can\'t", "won\'t") instead of stiff uncontracted pairs ("do not", "it is", "cannot").',
  '- DO NOT follow the symmetrical AI 3-part template (Topic hook -> Balanced explanation -> Neat moral summary). Start directly in the middle of the real point and stop cleanly once the facts are said.',
].join('\n');

function isAllowedCorsOrigin(origin: string): boolean {
  if (
    origin.startsWith('chrome-extension://') ||
    origin.startsWith('moz-extension://') ||
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(origin)
  ) {
    return true;
  }
  const configuredAppUrl = process.env.APP_URL?.trim();
  if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL') {
    try {
      if (new URL(configuredAppUrl).origin === origin) return true;
    } catch {
      // Ignore malformed APP_URL
    }
  }
  return origin.startsWith('https://');
}

function scoreHumanCandidate(report: LinguisticReport): number {
  return (
    report.humanCadenceScore -
    (report.aiLikelihoodScore ?? 30) * 1.15 -
    report.clicheTotalCount * 14 -
    report.emDashCount * 10 -
    report.overlapPercent * 0.6
  );
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  const origin = req.header('origin');
  if (origin && isAllowedCorsOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, X-Gemini-Api-Key');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.get('/api/health', (req, res) => {
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY.trim() !== '' &&
      process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
  );
  const hasRequestKey = Boolean(req.header('x-gemini-api-key')?.trim());
  res.json({
    ok: true,
    hasServerKey,
    hasKey: hasServerKey || hasRequestKey,
    model: MODEL_ID,
    fallbackModel: FALLBACK_MODEL_ID,
  });
});

app.post('/api/humanize', async (req, res) => {
  try {
    const body = req.body as {
      text?: string;
      sourceLanguage?: string;
      targetLanguage?: string;
      tone?: ToneProfileId;
      intensity?: HumanizeIntensity;
      contextBrief?: string;
      cleanup?: Partial<CleanupOptions>;
      rephraseVariation?: boolean;
      allowLocalFallback?: boolean;
    };

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Paste or type your AI text first to humanize it.' });
      return;
    }
    if (rawText.length > MAX_INPUT_CHARS) {
      res.status(400).json({
        error: `Input exceeds ${MAX_INPUT_CHARS.toLocaleString()} characters. Please shorten the text and try again.`,
      });
      return;
    }

    const cleanup: CleanupOptions = {
      stripAiCliches: body.cleanup?.stripAiCliches ?? true,
      removeFiller: body.cleanup?.removeFiller ?? true,
      fixGrammar: body.cleanup?.fixGrammar ?? true,
      stripFormatting: body.cleanup?.stripFormatting ?? true,
    };

    const artifactCleanup = cleanup.stripFormatting
      ? stripAiArtifacts(rawText)
      : { cleanedText: rawText, removedCount: 0, notes: [] as string[] };
    const workingText = artifactCleanup.cleanedText || rawText;

    const sourceLanguage =
      typeof body.sourceLanguage === 'string' && body.sourceLanguage.trim()
        ? body.sourceLanguage.trim()
        : 'Auto-detect';
    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';
    const tone: ToneProfileId =
      body.tone && body.tone in TONE_GUIDANCE ? body.tone : 'natural';
    const intensity: HumanizeIntensity =
      body.intensity && body.intensity in INTENSITY_GUIDANCE ? body.intensity : 'deep';
    const contextBrief = typeof body.contextBrief === 'string' ? body.contextBrief.trim() : '';

    if (!resolveApiKey(req)) {
      res.json(
        buildFreeHumanizeResult({
          text: rawText,
          sourceLanguage,
          targetLanguage,
          tone,
          intensity,
          contextBrief,
          stripAiCliches: cleanup.stripAiCliches,
          stripFormatting: cleanup.stripFormatting,
          rephraseVariation: body.rephraseVariation,
        })
      );
      return;
    }

    const ai = getAiClient(req);

    const cleanupDirectives: string[] = [
      'Output ONLY clean, ready-to-paste human prose in humanizedText—zero chatbot intros, zero markdown bold/asterisks, zero sign-off chatter.',
    ];
    if (cleanup.stripAiCliches) {
      cleanupDirectives.push('Strip every AI cliché, buzzword, and robotic transition.');
    }
    if (cleanup.removeFiller) {
      cleanupDirectives.push('Cut padded intros, redundant qualifiers, and repetitive filler clauses.');
    }
    if (cleanup.fixGrammar) {
      cleanupDirectives.push('Ensure natural grammar and effortless readability without over-polishing into robotic textbook prose.');
    }
    if (body.rephraseVariation) {
      cleanupDirectives.push('Use a completely different sentence structure and fresher everyday phrasing than the obvious first rewrite.');
    }

    const systemInstruction = [
      'You are a seasoned human editor who rewrites AI-generated text so it sounds genuinely written by a real person and avoids statistical AI writing patterns.',
      ANTI_AI_DETECTOR_RULES,
      ...cleanupDirectives,
      `Rewrite mode: ${TONE_GUIDANCE[tone]}`,
      `Rewrite strength: ${INTENSITY_GUIDANCE[intensity]}`,
    ].join('\n');

    const userPrompt = [
      `Target language: ${targetLanguage}`,
      sourceLanguage !== 'Auto-detect' ? `Source language: ${sourceLanguage}` : '',
      contextBrief ? `Audience / context: ${contextBrief}` : '',
      '',
      'Source text to deconstruct and rewrite like a real human:',
      workingText,
    ]
      .filter(Boolean)
      .join('\n');

    // PASS 1: Deconstruct source draft and produce grounded human draft + structured metadata
    const pass1Result = await generateWithFallback(ai, {
      contents: userPrompt,
      config: {
        systemInstruction,
        temperature: body.rephraseVariation ? 1.15 : 1.0,
        topP: 0.95,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            humanizedText: {
              type: Type.STRING,
              description:
                'Clean, plainspoken, copy-ready human writing in the target language with zero em-dashes, zero AI clichés, and natural irregular sentence lengths.',
            },
            detectedLanguage: {
              type: Type.STRING,
              description: 'Detected language of the source text.',
            },
            toneAlignment: {
              type: Type.STRING,
              description: 'Short 3-6 word description of the final tone.',
            },
            removedUnwanted: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  original: {
                    type: Type.STRING,
                    description: 'Exact unwanted phrase, cliché, or fluff segment from the source.',
                  },
                  replacement: {
                    type: Type.STRING,
                    description: 'Human replacement phrase, or "(removed)" if cut.',
                  },
                  reason: {
                    type: Type.STRING,
                    description: 'Short 2-5 word reason (e.g., "AI intro filler", "Robotic cliché").',
                  },
                },
                required: ['original', 'replacement', 'reason'],
              },
              description: 'Up to 6 concrete unwanted phrases removed or simplified.',
            },
            culturalNotes: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 concise notes explaining the key naturalization improvements.',
            },
            alternativeOpenings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 plainspoken alternative opening sentences in the target language (no em-dashes).',
            },
          },
          required: [
            'humanizedText',
            'detectedLanguage',
            'toneAlignment',
            'removedUnwanted',
            'culturalNotes',
            'alternativeOpenings',
          ],
        },
      },
    });

    const parsed = safeParseModelJson<{
      humanizedText?: string;
      detectedLanguage?: string;
      toneAlignment?: string;
      removedUnwanted?: RemovedUnwantedItem[];
      culturalNotes?: string[];
      alternativeOpenings?: string[];
    }>(pass1Result.response.text);

    let modelUsed = pass1Result.modelUsed;
    let candidateText = applyDeterministicDeAiCleanup((parsed.humanizedText ?? '').trim());
    if (!candidateText) {
      res.status(500).json({ error: 'The model returned an empty rewrite. Please try again.' });
      return;
    }

    let passesUsed = 1;
    let bestAudit = analyzeTextProfile(candidateText, workingText);
    let bestScore = scoreHumanCandidate(bestAudit);
    const pass1SentenceRisks = analyzeSentenceRisks(candidateText, workingText);
    const flaggedSentences = pass1SentenceRisks.filter((s) => s.risk !== 'low');

    // PASS 2: Plain-text Anti-Detector Rewrite (no JSON constraint, higher sampling diversity)
    const needsAdversarialPass =
      intensity !== 'light' ||
      flaggedSentences.length > 0 ||
      bestAudit.clicheTotalCount > 0 ||
      bestAudit.emDashCount > 0 ||
      (bestAudit.aiLikelihoodScore ?? 0) >= 28 ||
      bestAudit.overlapPercent > 8;

    if (needsAdversarialPass) {
      const detectedIssues: string[] = [
        ...bestAudit.structuralTells,
        ...flaggedSentences.map((s) => `Sentence "${s.text}" flagged: ${s.reasons.join('; ')}`),
      ];
      if (bestAudit.sharedPhrases.length > 0) {
        detectedIssues.push(
          `Reword these overlapping phrases completely: ${bestAudit.sharedPhrases.join(', ')}`
        );
      }

      const pass2Instruction = [
        'You are a real human writer rewriting a stiff draft in your own natural voice so it scores as genuinely human-written on strict AI detectors (Grammarly, QuillBot, GPTZero).',
        ANTI_AI_DETECTOR_RULES,
        'Strict Pass 2 adjustments:',
        '1. Return ONLY the rewritten prose as plain text—no JSON, no markdown, no intro, no notes.',
        '2. Break uniform LLM sentence rhythm: pair at least one brief, direct sentence (5-8 words) next to a longer, organic multi-clause sentence (20-32 words) with natural connectors ("because", "though", "since", "when").',
        '3. Strip any trailing participial "-ing" clauses (", making...", ", ensuring...", ", allowing..."), rule-of-three lists, and slick aphorisms.',
        '4. Do not over-polish! Real human writing is direct, slightly uneven, and specific rather than dramatic, symmetrical, or essay-shaped.',
        '5. Preserve every real fact from the draft in the exact requested target language, using regular keyboard punctuation only.',
        `Target language: ${targetLanguage}. Mode: ${TONE_GUIDANCE[tone]}`,
      ].join('\n');

      const pass2Prompt = [
        detectedIssues.length > 0
          ? `Fix these specific AI-detector flags:\n- ${detectedIssues.join('\n- ')}`
          : 'Rewrite this so it sounds completely natural and un-synthetic, with varied sentence lengths and everyday wording.',
        contextBrief ? `Keep this real-world context woven in naturally: ${contextBrief}` : '',
        '',
        'Draft to rewrite:',
        candidateText,
      ]
        .filter(Boolean)
        .join('\n');

      try {
        const pass2Result = await generateWithFallback(ai, {
          contents: pass2Prompt,
          config: {
            systemInstruction: pass2Instruction,
            temperature: body.rephraseVariation ? 1.25 : 1.12,
            topP: 0.95,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const cleanedPass2 = applyDeterministicDeAiCleanup((pass2Result.response.text ?? '').trim());
        if (cleanedPass2) {
          const pass2Audit = analyzeTextProfile(cleanedPass2, workingText);
          const pass2Score = scoreHumanCandidate(pass2Audit);
          if (pass2Score >= bestScore - 3) {
            candidateText = cleanedPass2;
            bestAudit = pass2Audit;
            bestScore = pass2Score;
            passesUsed = 2;
            modelUsed = pass2Result.modelUsed;
          }
        }
      } catch {
        // Keep the verified Pass 1 Gemini output if Pass 2 hits a transient upstream spike
      }
    }

    // PASS 3: Targeted repair pass in Deep mode if AI-detector flags or uniform cadence remain
    if (intensity === 'deep' && ((bestAudit.aiLikelihoodScore ?? 0) >= 38 || bestAudit.structuralTells.length > 0)) {
      const remainingRisks = analyzeSentenceRisks(candidateText, workingText).filter((s) => s.risk !== 'low');
      if (remainingRisks.length > 0 || bestAudit.structuralTells.length > 0) {
        try {
          const pass3Result = await generateWithFallback(ai, {
            contents: [
              `Target language: ${targetLanguage}`,
              `Remaining AI-detector tells to eliminate: ${[
                ...bestAudit.structuralTells,
                ...remainingRisks.map((r) => `"${r.text}" (${r.reasons.join(', ')})`),
              ].join(' | ')}`,
              '',
              'Rewrite the text below as plain text only, keeping all facts intact while changing sentence openings, splitting or merging uniform sentences, and replacing any stiff phrasing with ordinary everyday speech:',
              candidateText,
            ].join('\n'),
            config: {
              systemInstruction: [
                'Output ONLY the revised plain text. No quotes, no preamble, no explanation.',
                ANTI_AI_DETECTOR_RULES,
                `Mode: ${TONE_GUIDANCE[tone]}`,
              ].join('\n'),
              temperature: 1.18,
              topP: 0.95,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });

          const cleanedPass3 = applyDeterministicDeAiCleanup((pass3Result.response.text ?? '').trim());
          if (cleanedPass3) {
            const pass3Audit = analyzeTextProfile(cleanedPass3, workingText);
            const pass3Score = scoreHumanCandidate(pass3Audit);
            if (pass3Score > bestScore) {
              candidateText = cleanedPass3;
              bestAudit = pass3Audit;
              bestScore = pass3Score;
              passesUsed = 3;
              modelUsed = pass3Result.modelUsed;
            }
          }
        } catch {
          // Keep best verified output
        }
      }
    }

    const artifactRemovals: RemovedUnwantedItem[] = artifactCleanup.notes.map((note) => ({
      original: note,
      replacement: '(removed)',
      reason: 'Copy-paste artifact',
    }));

    const modelRemovals = Array.isArray(parsed.removedUnwanted) ? parsed.removedUnwanted.slice(0, 6) : [];
    const removedUnwanted = [...artifactRemovals, ...modelRemovals].slice(0, 8);

    const sourceReport = analyzeTextProfile(rawText);
    const outputReport = bestAudit;

    const cleanOpenings = Array.isArray(parsed.alternativeOpenings)
      ? parsed.alternativeOpenings.slice(0, 2).map((line) => applyDeterministicDeAiCleanup(line))
      : [];

    res.json({
      id: `vh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      sourceText: rawText,
      humanizedText: candidateText,
      sourceLanguage,
      detectedLanguage: parsed.detectedLanguage || sourceLanguage,
      targetLanguage,
      tone,
      intensity,
      contextBrief,
      passesUsed,
      modeUsed: 'gemini',
      modelUsed,
      removedUnwanted,
      culturalNotes: Array.isArray(parsed.culturalNotes) ? parsed.culturalNotes.slice(0, 3) : [],
      toneAlignment: parsed.toneAlignment || 'Plainspoken & human',
      alternativeOpenings: cleanOpenings,
      sourceReport,
      outputReport,
    });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

app.post('/api/sentence-alternatives', async (req, res) => {
  try {
    const body = req.body as {
      sentence?: string;
      fullText?: string;
      targetLanguage?: string;
      tone?: ToneProfileId;
    };

    const sentence = typeof body.sentence === 'string' ? body.sentence.trim() : '';
    if (!sentence) {
      res.status(400).json({ error: 'Select a sentence to generate human alternatives.' });
      return;
    }

    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';
    const tone: ToneProfileId =
      body.tone && body.tone in TONE_GUIDANCE ? body.tone : 'natural';
    const fullText = typeof body.fullText === 'string' ? body.fullText.trim() : '';

    if (!resolveApiKey(req)) {
      res.json({ alternatives: generateFreeSentenceAlternatives(sentence) });
      return;
    }

    const ai = getAiClient(req);
    const { response } = await generateWithFallback(ai, {
      contents: [
        `Target language: ${targetLanguage}`,
        fullText ? `Surrounding paragraph:\n${fullText}` : '',
        `Sentence to rewrite into 3 distinct ordinary human alternatives:\n${sentence}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      config: {
        systemInstruction: [
          'Give 3 genuinely different, plainspoken, un-dramatic human rewrites for the selected sentence.',
          ANTI_AI_DETECTOR_RULES,
          `Tone: ${TONE_GUIDANCE[tone]}`,
          'Option 1: Very plain and matter-of-fact. Option 2: Slightly looser everyday spoken phrasing. Option 3: Concrete and concise.',
        ].join('\n'),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            alternatives: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  style: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ['style', 'text'],
              },
            },
          },
          required: ['alternatives'],
        },
      },
    });

    const parsed = safeParseModelJson<{
      alternatives?: Array<{ style: string; text: string }>;
    }>(response.text);

    const alternatives = Array.isArray(parsed.alternatives)
      ? parsed.alternatives.slice(0, 3).map((item) => ({
          style: item.style || 'Plain',
          text: applyDeterministicDeAiCleanup(item.text || ''),
        }))
      : [];

    res.json({ alternatives: alternatives.filter((a) => a.text.length > 0) });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

app.post('/api/chat', async (req, res) => {
  try {
    const body = req.body as {
      messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
      targetLanguage?: string;
      tone?: ToneProfileId;
      relationshipContext?: string;
      mode?: ConversationMode;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUserMessage || !lastUserMessage.content?.trim()) {
      res.status(400).json({ error: 'Please write a message to continue the conversation.' });
      return;
    }

    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';
    const tone: ToneProfileId =
      body.tone && body.tone in TONE_GUIDANCE ? body.tone : 'warm-empathetic';
    const mode: ConversationMode = body.mode === 'reply-coach' ? 'reply-coach' : 'converse';
    const relationshipContext =
      typeof body.relationshipContext === 'string' ? body.relationshipContext.trim() : '';

    if (!resolveApiKey(req)) {
      res.json(
        generateFreeChatTurn({
          lastUserMessage: lastUserMessage.content,
          mode,
          targetLanguage,
          tone,
        })
      );
      return;
    }

    const ai = getAiClient(req);

    const modePrompt =
      mode === 'reply-coach'
        ? 'You are helping the user craft a deeply natural, human, empathetic reply to an incoming message they received. Produce the ready-to-send reply directly in the reply field, in the requested target language.'
        : 'You are engaging in a natural, empathetic, context-aware multilingual conversation with the user. Respond like an attentive, emotionally intelligent human speaker of the target language—never robotic, never bulleted lists unless truly helpful, never AI clichés.';

    const systemInstruction = [
      modePrompt,
      `Target language for your reply: ${targetLanguage}.`,
      `Tone & empathy style: ${TONE_GUIDANCE[tone]}`,
      relationshipContext ? `Relationship / situational context: ${relationshipContext}` : '',
      'Avoid all synthetic LLM fillers ("delve", "tapestry", "I understand your frustration", "it is important to note"). Write with natural spoken rhythm and varied sentence lengths.',
    ]
      .filter(Boolean)
      .join('\n');

    const transcript = messages
      .slice(-10)
      .map((m) => `${m.role === 'user' ? 'User' : 'Partner'}: ${m.content.trim()}`)
      .join('\n\n');

    const { response } = await generateWithFallback(ai, {
      contents: `Conversation so far:\n\n${transcript}\n\nRespond to the latest User message in ${targetLanguage}.`,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Natural, empathetic human response in the target language.',
            },
            culturalInsight: {
              type: Type.STRING,
              description:
                'One concise sentence explaining the cultural or pragmatic nuance used in this phrasing (written in English so the user understands why it works).',
            },
            empathyCue: {
              type: Type.STRING,
              description: 'Short 3-6 word emotional posture tag (e.g., "Validates worry before advising").',
            },
            suggestedFollowUps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 short, actionable steering instructions the user could click next (e.g., "Make it warmer", "Shorten for text message", "Add a gentle boundary").',
            },
          },
          required: ['reply', 'culturalInsight', 'empathyCue', 'suggestedFollowUps'],
        },
      },
    });

    const parsed = safeParseModelJson<{
      reply?: string;
      culturalInsight?: string;
      empathyCue?: string;
      suggestedFollowUps?: string[];
    }>(response.text);

    const reply = (parsed.reply ?? '').trim();
    if (!reply) {
      res.status(500).json({ error: 'Received an empty response. Please try again.' });
      return;
    }

    const report = analyzeTextProfile(reply, lastUserMessage.content);

    res.json({
      id: `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      content: reply,
      timestamp: new Date().toISOString(),
      culturalInsight: parsed.culturalInsight || 'Adapted phrasing to sound direct, warm, and natural.',
      empathyCue: parsed.empathyCue || 'Empathetic alignment',
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps.slice(0, 3)
        : ['Make it warmer', 'Keep it briefer', 'More formal register'],
      report,
    });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

app.post('/api/rehumanize-phrases', async (req, res) => {
  try {
    const body = req.body as {
      text?: string;
      referenceSource?: string;
      flaggedPhrases?: string[];
      targetLanguage?: string;
    };

    const text = typeof body.text === 'string' ? body.text.trim() : '';
    const referenceSource = typeof body.referenceSource === 'string' ? body.referenceSource.trim() : '';
    const flaggedPhrases = Array.isArray(body.flaggedPhrases) ? body.flaggedPhrases : [];
    const targetLanguage =
      typeof body.targetLanguage === 'string' && body.targetLanguage.trim()
        ? body.targetLanguage.trim()
        : 'English';

    if (!text) {
      res.status(400).json({ error: 'Text is required for originality refinement.' });
      return;
    }

    if (!resolveApiKey(req)) {
      res.json(rehumanizeFlaggedFree(text, referenceSource || undefined));
      return;
    }

    const ai = getAiClient(req);
    const { response } = await generateWithFallback(ai, {
      contents: [
        `Target language: ${targetLanguage}`,
        flaggedPhrases.length > 0
          ? `Eliminate these overlapping or robotic phrases completely: ${flaggedPhrases.join(', ')}`
          : 'Rewrite the text to remove any stiff cadence or source-phrase overlap.',
        referenceSource ? `\nReference source (avoid sharing any 3-word sequences with this):\n${referenceSource}` : '',
        `\nCurrent text to refine:\n${text}`,
      ].join('\n'),
      config: {
        systemInstruction:
          'You are a precision human copy-editor. Rewrite the current text so it sounds effortlessly human, has varied sentence rhythm, preserves all facts and warmth, and shares zero verbatim 3-word sequences with the reference source or AI cliché list.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            refinedText: { type: Type.STRING },
            summary: { type: Type.STRING },
          },
          required: ['refinedText', 'summary'],
        },
      },
    });

    const parsed = safeParseModelJson<{
      refinedText?: string;
      summary?: string;
    }>(response.text);

    const refinedText = applyDeterministicDeAiCleanup((parsed.refinedText ?? '').trim());
    if (!refinedText) {
      res.status(500).json({ error: 'Refinement returned empty text. Please try again.' });
      return;
    }

    const report = analyzeTextProfile(refinedText, referenceSource || undefined);
    res.json({
      refinedText,
      summary: parsed.summary || 'Rewrote overlapping and robotic phrases for fresh human cadence.',
      report,
    });
  } catch (err: unknown) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
  }
});

// Ensure unknown /api/* paths always return JSON (never fall through to HTML index.html)
app.all('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
});

// Ensure Express body-parser or middleware errors on /api/* return clean JSON (never HTML)
app.use(
  (
    err: Error & { status?: number; statusCode?: number; type?: string },
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (!req.path.startsWith('/api')) {
      next(err);
      return;
    }
    const status = err.statusCode ?? err.status ?? 400;
    const message =
      err.type === 'entity.too.large'
        ? 'Your text is too large for a single request. Split it into smaller parts and try again.'
        : err.type === 'entity.parse.failed'
          ? 'Invalid request payload sent to the server.'
          : err.message || 'Server error while handling the API request.';
    res.status(toProxySafeStatus(status)).json({ error: message, code: 'REQUEST_ERROR' });
  }
);

async function startServer() {
  const distDir = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndexPath)) {
        res.sendFile(distIndexPath);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`VerbaHuman server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VerbaHuman server:', err);
  process.exit(1);
});
