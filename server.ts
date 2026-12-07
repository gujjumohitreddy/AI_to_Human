import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  analyzeTextProfile,
  normalizeHumanPunctuation,
  stripAiArtifacts,
} from './src/utils/linguistics.ts';
import type {
  CleanupOptions,
  ConversationMode,
  HumanizeIntensity,
  RemovedUnwantedItem,
  ToneProfileId,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_ID = 'gemini-4-hydrogen';
const MAX_INPUT_CHARS = 12000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Add a valid key in Settings > Secrets to run live humanization.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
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

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const isRetryable = status === 429 || (typeof status === 'number' && status >= 500);
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** (attempt - 1)));
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const e = err as { status?: number; statusCode?: number; code?: string; message?: string };
  const status = e.statusCode ?? e.status ?? 500;
  const rawMessage = e.message ?? 'Unexpected server error while contacting the language model.';

  if (e.code === 'API_KEY_MISSING') {
    return { status: 503, message: rawMessage, code: 'API_KEY_MISSING' };
  }
  if (status === 403 || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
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
  return {
    status: status >= 400 && status < 600 ? status : 500,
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
  'CRITICAL ANTI-AI-DETECTOR CRAFT RULES:',
  '- NEVER use em-dashes (—), en-dashes (–), or semicolons (;). Use plain periods, commas, or parentheses.',
  '- NEVER use LLM transition openers: "However,", "Moreover,", "Furthermore,", "Additionally,", "Consequently,", "Ultimately,", "In conclusion,", "It is worth noting", "When it comes to".',
  '- NEVER use RLHF assistant phrases: "reach out to", "need a hand?", "rest assured", "count on", "moving forward", "deeply apologize", "I understand your frustration", "seamless", "robust", "comprehensive", "leverage", "streamline", "elevate", "crucial", "vital", "pivotal", "delve", "tapestry", "testament", "foster", "navigate", "underscore", "serves as".',
  '- NEVER use "not only ... but also" or neat three-item parallel lists.',
  '- NEVER end with a cheerful wrap-up, rhetorical help question ("Need a hand?"), or moral summary sentence. End directly on the last real point.',
  '- Break predictable rhythm: deliberately mix very short blunt sentences (4 to 8 words) next to longer natural thoughts (19 to 28 words). Allow occasional sentence-initial "And", "But", or "So" when natural.',
  '- Prefer concrete, ordinary verbs and nouns over abstract corporate nouns (e.g., write "missed the deadline" instead of "experienced a scheduling delay"; "email our team" instead of "reach out to our support desk"; "use" instead of "utilize").',
].join('\n');

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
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

    const ai = getAiClient();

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
    const pass1Response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_ID,
        contents: userPrompt,
        config: {
          systemInstruction,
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
      })
    );

    const parsed = JSON.parse((pass1Response.text ?? '{}').trim()) as {
      humanizedText?: string;
      detectedLanguage?: string;
      toneAlignment?: string;
      removedUnwanted?: RemovedUnwantedItem[];
      culturalNotes?: string[];
      alternativeOpenings?: string[];
    };

    let candidateText = normalizeHumanPunctuation(
      stripAiArtifacts((parsed.humanizedText ?? '').trim()).cleanedText
    );
    if (!candidateText) {
      res.status(502).json({ error: 'The model returned an empty rewrite. Please try again.' });
      return;
    }

    let passesUsed = 1;
    const pass1Audit = analyzeTextProfile(candidateText, workingText);

    // PASS 2: Adversarial Anti-AI-Detector Polish Pass
    // Always runs on Deep intensity, or automatically triggers whenever Pass 1 still carries AI tells, clichés, low burstiness, or source overlap
    const needsAdversarialPass =
      intensity === 'deep' ||
      pass1Audit.clicheTotalCount > 0 ||
      pass1Audit.emDashCount > 0 ||
      pass1Audit.overlapPercent > 8 ||
      (pass1Audit.sentenceCount >= 3 && pass1Audit.sentenceSpread < 8);

    if (needsAdversarialPass) {
      const detectedIssues: string[] = [...pass1Audit.structuralTells];
      if (pass1Audit.cliches.length > 0) {
        detectedIssues.push(
          `Remove these detected LLM phrases completely: ${pass1Audit.cliches.map((c) => `"${c.phrase}"`).join(', ')}`
        );
      }
      if (pass1Audit.sharedPhrases.length > 0) {
        detectedIssues.push(
          `Reword these overlapping phrases from the original: ${pass1Audit.sharedPhrases.join(', ')}`
        );
      }

      const pass2Instruction = [
        'You are a blunt human editor fixing a draft that an AI detector just flagged as too smooth, symmetrical, and predictable.',
        'Your job is to break the statistical LLM rhythm while preserving every single fact and staying in the exact requested target language and register.',
        ANTI_AI_DETECTOR_RULES,
        'Rewrite tactics for Pass 2:',
        '1. Replace predictable "smooth" word choices with slightly more specific, grounded everyday phrasing.',
        '2. Reorder a clause or combine/split sentences so sentence lengths swing dramatically (for instance: a 6-word sentence, then a 23-word sentence, then an 11-word sentence).',
        '3. Strip any subtle customer-service cadence, polite padding, or neat closing bow.',
        '4. Keep plain keyboard punctuation only (periods, commas, question marks, straight apostrophes). Zero em-dashes, zero semicolons.',
        `Target language: ${targetLanguage}. Mode: ${TONE_GUIDANCE[tone]}`,
      ].join('\n');

      const pass2Prompt = [
        detectedIssues.length > 0
          ? `Specific AI-detector flags to eliminate:\n- ${detectedIssues.join('\n- ')}`
          : 'Make the rhythm noticeably less symmetrical and less predictable than standard LLM prose.',
        '',
        'Draft to humanize further:',
        candidateText,
      ].join('\n');

      const pass2Response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_ID,
          contents: pass2Prompt,
          config: {
            systemInstruction: pass2Instruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                finalText: {
                  type: Type.STRING,
                  description:
                    'The final natural, uneven-cadence, genuinely human-sounding text in the target language with zero AI tells.',
                },
              },
              required: ['finalText'],
            },
          },
        })
      );

      const pass2Parsed = JSON.parse((pass2Response.text ?? '{}').trim()) as { finalText?: string };
      const cleanedPass2 = normalizeHumanPunctuation(
        stripAiArtifacts((pass2Parsed.finalText ?? '').trim()).cleanedText
      );
      if (cleanedPass2) {
        candidateText = cleanedPass2;
        passesUsed = 2;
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
    const outputReport = analyzeTextProfile(candidateText, workingText);

    const cleanOpenings = Array.isArray(parsed.alternativeOpenings)
      ? parsed.alternativeOpenings.slice(0, 2).map((line) => normalizeHumanPunctuation(line))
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
      removedUnwanted,
      culturalNotes: Array.isArray(parsed.culturalNotes) ? parsed.culturalNotes.slice(0, 3) : [],
      toneAlignment: parsed.toneAlignment || 'Natural & plainspoken',
      alternativeOpenings: cleanOpenings,
      sourceReport,
      outputReport,
    });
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

    const ai = getAiClient();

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

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_ID,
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
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      reply?: string;
      culturalInsight?: string;
      empathyCue?: string;
      suggestedFollowUps?: string[];
    };

    const reply = (parsed.reply ?? '').trim();
    if (!reply) {
      res.status(502).json({ error: 'Received an empty response. Please try again.' });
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

    const ai = getAiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_ID,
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
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      refinedText?: string;
      summary?: string;
    };

    const refinedText = (parsed.refinedText ?? '').trim();
    if (!refinedText) {
      res.status(502).json({ error: 'Refinement returned empty text. Please try again.' });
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

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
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
