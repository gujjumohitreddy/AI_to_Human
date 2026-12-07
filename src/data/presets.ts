import type {
  ConversationStarter,
  HumanizeResult,
  LanguageOption,
  SampleDraft,
  ToneProfile,
} from '../types';
import { analyzeTextProfile } from '../utils/linguistics';

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', culturalHint: 'Direct, natural contractions & rhythm' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', culturalHint: 'Warm interpersonal cadence, tú/usted balance' },
  { code: 'fr', name: 'French', nativeName: 'Français', culturalHint: 'Nuanced politeness, idiomatic flow' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', culturalHint: 'Clear, candid, respectful du/Sie register' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', culturalHint: 'Contextual keigo & empathetic cushion phrases' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', culturalHint: 'Natural honorifics & relational warmth' },
  { code: 'zh', name: 'Mandarin Chinese', nativeName: '中文', culturalHint: 'Harmonious, idiomatic phrasing' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', culturalHint: 'Warm, respectful, natural conversational flow' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', culturalHint: 'Gracious, expressive, culturally grounded register' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', culturalHint: 'Approachable, human, warm rhythm' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', culturalHint: 'Expressive, natural conversational tone' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', culturalHint: 'Plainspoken, friendly, pragmatic clarity' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', culturalHint: 'Courteous, sincere interpersonal warmth' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', culturalHint: 'Relational pronouns & gentle tact' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', culturalHint: 'Respectful, community-minded expression' },
];

export const TONE_PROFILES: ToneProfile[] = [
  {
    id: 'natural',
    label: 'Natural',
    shortDesc: 'Effortless everyday human phrasing with zero AI stiffness',
    guidance: 'Best all-around mode for turning AI drafts into clean human writing',
  },
  {
    id: 'warm-empathetic',
    label: 'Empathetic',
    shortDesc: 'Validates emotion with sincere, unscripted human care',
    guidance: 'Ideal for apologies, customer care, and personal outreach',
  },
  {
    id: 'concise',
    label: 'Concise',
    shortDesc: 'Cuts filler, repetition, and wordy bloat while keeping meaning',
    guidance: 'Ideal for tightening long AI outputs into sharp prose',
  },
  {
    id: 'fluency',
    label: 'Fluency',
    shortDesc: 'Fixes grammar, awkward phrasing, and clunky transitions',
    guidance: 'Ideal for Grammarly-style clarity and readability polish',
  },
  {
    id: 'diplomatic',
    label: 'Formal',
    shortDesc: 'Polished, tactful, respectful register without robotic jargon',
    guidance: 'Ideal for professional notes, clients, and cross-cultural work',
  },
  {
    id: 'academic-authentic',
    label: 'Academic',
    shortDesc: 'Original scholarly phrasing free of formulaic AI transitions',
    guidance: 'Ideal for essays, papers, and research summaries',
  },
];

export const QUICK_REWRITE_MODES = TONE_PROFILES;

export const SAMPLE_DRAFTS: SampleDraft[] = [
  {
    id: 'sample-ai-email',
    title: 'AI Email · English',
    category: 'Work Email',
    sourceLanguage: 'Auto-detect',
    targetLanguage: 'English',
    tone: 'natural',
    intensity: 'deep',
    contextBrief: '',
    sourceText:
      "Certainly! Here is a draft for your email:\n\nIn today's **fast-paced world**, it is important to note that we deeply apologize for any inconvenience caused by the delay. Moreover, we strive to foster a sense of seamless reliability as we navigate the complexities of your request. Please do not hesitate to utilize our support desk.\n\nLet me know if you'd like any adjustments!",
  },
  {
    id: 'sample-essay-en',
    title: 'AI Essay · English',
    category: 'Academic',
    sourceLanguage: 'Auto-detect',
    targetLanguage: 'English',
    tone: 'academic-authentic',
    intensity: 'deep',
    contextBrief: '',
    sourceText:
      "In today's fast-paced world, remote collaboration has become a game-changer that plays a pivotal role in the modern workplace. Furthermore, it is important to note that digital tools delve into the rich tapestry of human connection, serving as a testament to how teams navigate the complexities of distance. In conclusion, organizations must unlock the potential of empathy to underscore the importance of trust.",
  },
  {
    id: 'sample-apology-es',
    title: 'Client Note · Spanish',
    category: 'Multilingual',
    sourceLanguage: 'Auto-detect',
    targetLanguage: 'Spanish',
    tone: 'warm-empathetic',
    intensity: 'deep',
    contextBrief: 'Partner in Madrid whose shipment slipped by three days',
    sourceText:
      "It is important to note that we deeply apologize for any inconvenience caused by the three-day shipping delay. Moreover, we strive to foster a sense of seamless reliability. Please do not hesitate to utilize our support desk.",
  },
  {
    id: 'sample-boundary-ja',
    title: 'Scope Pushback · Japanese',
    category: 'Multilingual',
    sourceLanguage: 'Auto-detect',
    targetLanguage: 'Japanese',
    tone: 'diplomatic',
    intensity: 'deep',
    contextBrief: 'Engineering partner in Tokyo',
    sourceText:
      'We cannot include the extra analytics module in this release because our engineering bandwidth is fully utilized. Moreover, it is crucial to note that adding scope now would compromise quality. We propose moving this item to next month.',
  },
];

export const CONVERSATION_STARTERS: ConversationStarter[] = [
  {
    id: 'conv-frustrated-client',
    title: 'De-escalate a frustrated client in Spanish',
    mode: 'reply-coach',
    targetLanguage: 'Spanish',
    tone: 'warm-empathetic',
    relationshipContext: 'Long-term agency client in Mexico City frustrated by a missed Tuesday handoff',
    prompt:
      'They wrote: "We waited all afternoon for the revised deck and heard nothing. Our board meeting is tomorrow morning." Help me reply warmly, own the mistake, and reassure them the final slides arrive within two hours.',
  },
  {
    id: 'conv-tokyo-intro',
    title: 'Warm follow-up after a Tokyo intro call',
    mode: 'reply-coach',
    targetLanguage: 'Japanese',
    tone: 'diplomatic',
    relationshipContext: 'First partnership meeting with a senior product lead in Tokyo',
    prompt:
      'Draft a sincere thank-you message in natural Japanese after our intro call. Mention how much I appreciated their candid perspective on localization and suggest sharing a brief pilot plan next Tuesday.',
  },
  {
    id: 'conv-multilingual-chat',
    title: 'Practice empathetic French dialogue',
    mode: 'converse',
    targetLanguage: 'French',
    tone: 'natural',
    relationshipContext: 'Catching up with a close friend in Lyon who just moved into a new apartment',
    prompt:
      "Salut ! Je viens enfin de déballer mes derniers cartons à Lyon, mais je me sens un peu perdu dans ce nouveau quartier.",
  },
];

const SEED_SOURCE =
  "In today's fast-paced world, it is important to note that we deeply apologize for any inconvenience caused by the delay. Moreover, we strive to foster a sense of seamless reliability. Please do not hesitate to utilize our support desk.";
const SEED_OUTPUT =
  "Sorry about the hold-up with your order. You built your week around that Tuesday drop, and we missed it. I just walked over to dispatch to get your tracking sorted out, so I'll email you the exact delivery window before lunch.";

export const INITIAL_SEED_HISTORY: HumanizeResult[] = [
  {
    id: 'seed_demo_1',
    timestamp: '2026-12-06T16:30:00.000Z',
    sourceText: SEED_SOURCE,
    humanizedText: SEED_OUTPUT,
    sourceLanguage: 'Auto-detect',
    detectedLanguage: 'English',
    targetLanguage: 'English',
    tone: 'natural',
    intensity: 'deep',
    contextBrief: '',
    passesUsed: 2,
    removedUnwanted: [
      {
        original: "In today's fast-paced world, it is important to note that",
        replacement: '(removed)',
        reason: 'AI intro filler',
      },
      {
        original: 'deeply apologize for any inconvenience',
        replacement: 'Sorry about the hold-up with your order',
        reason: 'Scripted corporate apology',
      },
      {
        original: 'Moreover, we strive to foster a sense of seamless reliability',
        replacement: 'I just walked over to dispatch to get your tracking sorted out',
        reason: 'Robotic buzzword fluff',
      },
      {
        original: 'Please do not hesitate to utilize our support desk',
        replacement: "I'll email you the exact delivery window before lunch",
        reason: 'Generic sign-off & stiff verb',
      },
    ],
    culturalNotes: [
      'Replaced abstract corporate filler with concrete human actions and varied sentence lengths (7 to 25 words).',
      'Stripped em-dashes, formal transitions, and generic support sign-offs that trigger AI detectors.',
    ],
    toneAlignment: 'Plainspoken, human & accountable',
    alternativeOpenings: [
      "My bad on missing Tuesday's delivery.",
      "Look, we dropped the ball on your order this week.",
    ],
    sourceReport: analyzeTextProfile(SEED_SOURCE),
    outputReport: analyzeTextProfile(SEED_OUTPUT, SEED_SOURCE),
  },
];
