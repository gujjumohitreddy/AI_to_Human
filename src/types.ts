export type AppTab = 'studio' | 'conversation' | 'originality' | 'history';

export type ToneProfileId =
  | 'natural'
  | 'warm-empathetic'
  | 'concise'
  | 'fluency'
  | 'diplomatic'
  | 'executive'
  | 'academic-authentic'
  | 'conversational'
  | 'heartfelt-support';

export type HumanizeIntensity = 'light' | 'balanced' | 'deep';

export type ConversationMode = 'converse' | 'reply-coach';

export interface CleanupOptions {
  stripAiCliches: boolean;
  removeFiller: boolean;
  fixGrammar: boolean;
  stripFormatting: boolean;
}

export interface RemovedUnwantedItem {
  original: string;
  replacement: string;
  reason: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  culturalHint: string;
}

export interface ToneProfile {
  id: ToneProfileId;
  label: string;
  shortDesc: string;
  guidance: string;
}

export interface ClicheMatch {
  phrase: string;
  reason: string;
  count: number;
}

export interface SentenceRiskReport {
  index: number;
  text: string;
  wordCount: number;
  risk: 'low' | 'medium' | 'high';
  reasons: string[];
}

export interface LinguisticReport {
  wordCount: number;
  charCount: number;
  sentenceCount: number;
  readingTimeSec: number;
  sentenceLengths: number[];
  sentenceSpread: number;
  emDashCount: number;
  burstinessScore: number;
  burstinessLabel: 'Natural rhythm' | 'Moderate variation' | 'Uniform cadence';
  lexicalDiversity: number;
  cliches: ClicheMatch[];
  clicheTotalCount: number;
  structuralTells: string[];
  originalityScore: number;
  overlapPercent: number;
  sharedPhrases: string[];
  humanCadenceScore: number;
  aiLikelihoodScore?: number;
  aiRiskLevel?: 'low' | 'moderate' | 'high';
  humanWrittenScore?: number;
  resemblesAiScore?: number;
  plagiarismRiskScore?: number;
  contractionCount?: number;
  participialTailCount?: number;
}

export interface HumanizeResult {
  id: string;
  timestamp: string;
  sourceText: string;
  humanizedText: string;
  sourceLanguage: string;
  detectedLanguage: string;
  targetLanguage: string;
  tone: ToneProfileId;
  intensity: HumanizeIntensity;
  contextBrief: string;
  culturalNotes: string[];
  removedUnwanted?: RemovedUnwantedItem[];
  passesUsed?: number;
  modeUsed?: 'gemini' | 'local-fallback' | 'browser-ai';
  modelUsed?: string;
  toneAlignment: string;
  alternativeOpenings: string[];
  sourceReport: LinguisticReport;
  outputReport: LinguisticReport;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  culturalInsight?: string;
  empathyCue?: string;
  suggestedFollowUps?: string[];
  report?: LinguisticReport;
}

export interface SampleDraft {
  id: string;
  title: string;
  category: string;
  sourceLanguage: string;
  targetLanguage: string;
  tone: ToneProfileId;
  intensity: HumanizeIntensity;
  contextBrief: string;
  sourceText: string;
}

export interface ConversationStarter {
  id: string;
  title: string;
  mode: ConversationMode;
  targetLanguage: string;
  tone: ToneProfileId;
  relationshipContext: string;
  prompt: string;
}

export interface DiffToken {
  type: 'equal' | 'removed' | 'added';
  value: string;
}
