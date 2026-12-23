import type {
  ClicheMatch,
  DiffToken,
  HumanizeResult,
  LinguisticReport,
  SentenceRiskReport,
} from '../types';
import { LEXICAL_PERTURBATION_RULES } from './synonymBank';

interface ClichePattern {
  phrase: string;
  regex: RegExp;
  reason: string;
}

const AI_CLICHE_PATTERNS: ClichePattern[] = [
  { phrase: 'delve into', regex: /\bdelv(?:e|es|ing|ed)\s+into\b/gi, reason: 'Overused LLM transition phrase' },
  { phrase: "in today's fast-paced world", regex: /\bin\s+today['’]s\s+fast-paced\s+(?:world|landscape|environment)\b/gi, reason: 'Generic AI opening cliché' },
  { phrase: 'it is important to note', regex: /\bit(?:\s+is|'s)\s+(?:important|crucial|worth|essential)\s+(?:to\s+note|noting)\b/gi, reason: 'Stiff LLM filler phrasing' },
  { phrase: 'tapestry', regex: /\b(?:rich\s+)?tapestry\b/gi, reason: 'Overused metaphorical filler' },
  { phrase: 'testament to', regex: /\btestament\s+to\b/gi, reason: 'Formulaic emphasis marker' },
  { phrase: 'navigate the complexities', regex: /\bnavigat(?:e|ing)\s+the\s+complexit(?:y|ies)\b/gi, reason: 'Corporate AI boilerplate' },
  { phrase: 'foster a sense of', regex: /\bfoster(?:ing|s)?\s+a\s+sense\s+of\b/gi, reason: 'Abstract filler phrasing' },
  { phrase: 'underscore the importance', regex: /\bunderscor(?:e|es|ing)\s+the\s+importance\b/gi, reason: 'Formal automated cadence' },
  { phrase: 'in conclusion', regex: /\bin\s+conclusion\s*,?/gi, reason: 'Formulaic essay signposting' },
  { phrase: 'moreover / furthermore', regex: /\b(?:moreover|furthermore|additionally|consequently)\s*,/gi, reason: 'Mechanical LLM transition' },
  { phrase: 'however / therefore', regex: /(?:^|[.!?]\s+)(?:however|therefore|nonetheless|nevertheless)\s*,/gi, reason: 'Predictable AI sentence opener' },
  { phrase: 'ultimately', regex: /\bultimately\s*,/gi, reason: 'Formulaic LLM wrap-up marker' },
  { phrase: 'seamless', regex: /\bseamless(?:ly)?\b/gi, reason: 'Overused AI copy adjective' },
  { phrase: 'game-changer', regex: /\bgame[- ]changer\b/gi, reason: 'Cliché marketing hyperbole' },
  { phrase: 'unlock the power', regex: /\bunlock(?:ing)?\s+the\s+(?:power|potential)\b/gi, reason: 'Templated promotional phrasing' },
  { phrase: 'pivotal / crucial role', regex: /\b(?:pivotal|crucial|vital)\s+role\b/gi, reason: 'Formulaic academic AI phrase' },
  { phrase: 'realm of', regex: /\brealm\s+of\b/gi, reason: 'Elevated synthetic phrasing' },
  { phrase: 'utilize', regex: /\butiliz(?:e|es|ing|ed)\b/gi, reason: 'Stiff AI synonym for "use"' },
  { phrase: 'leverage / streamline', regex: /\b(?:leverage|leveraging|streamline|streamlining|elevate|elevating)\b/gi, reason: 'Corporate LLM buzzword' },
  { phrase: 'comprehensive / robust', regex: /\b(?:comprehensive|robust|paramount|transformative)\b/gi, reason: 'High-frequency AI adjective' },
  { phrase: 'not only ... but also', regex: /\bnot\s+only\b[^.!?]{3,60}\bbut\s+also\b/gi, reason: 'Symmetrical LLM parallel structure' },
  { phrase: 'when it comes to', regex: /\bwhen\s+it\s+comes\s+to\b/gi, reason: 'High-frequency LLM transition' },
  { phrase: 'serves as a', regex: /\bserves?\s+as\s+a\b/gi, reason: 'Synthetic expository phrasing' },
  { phrase: 'rest assured', regex: /\brest\s+assured\b/gi, reason: 'RLHF assistant reassurance cliché' },
  { phrase: 'reach out to', regex: /\breach\s+out\s+to\b/gi, reason: 'Overused assistant sign-off phrase' },
  { phrase: 'need a hand', regex: /\bneed\s+a\s+hand\b/gi, reason: 'Scripted assistant help prompt' },
  { phrase: 'moving forward', regex: /\bmoving\s+forward\b/gi, reason: 'Corporate boilerplate transition' },
  { phrase: 'deeply apologize for any inconvenience', regex: /\b(?:deeply|sincerely)\s+apologize\s+for\s+any\s+inconvenience\b/gi, reason: 'Scripted automated apology' },
  { phrase: 'please do not hesitate to', regex: /\bplease\s+do\s+not\s+hesitate\s+to\b/gi, reason: 'Templated customer-service sign-off' },
  { phrase: 'isn\'t just / isn\'t ... anymore', regex: /\b(?:isn't|is\s+not|aren't|are\s+not)\s+(?:just|merely|only)\b|\b(?:isn't|aren't)\s+a\s+\w+\s+anymore\b/gi, reason: 'AI "punchy humanizer" antithesis' },
  { phrase: 'only goes so far', regex: /\bonly\s+goes?\s+so\s+far\b/gi, reason: 'Overused LLM blog transition' },
  { phrase: 'here\'s the thing / truth is', regex: /\b(?:here's\s+the\s+thing|the\s+truth\s+is|at\s+the\s+end\s+of\s+the\s+day)\b/gi, reason: 'Synthetic fake-casual opener' },
  { phrase: 'on the same page', regex: /\bon\s+the\s+same\s+page\b/gi, reason: 'High-probability LLM idiom' },
  { phrase: 'whether you\'re ... or', regex: /\bwhether\s+you(?:'re|\s+are)\b/gi, reason: 'Predictable LLM framing hook' },
  { phrase: 'cabe destacar', regex: /\bcabe\s+destacar\b/gi, reason: 'Formulaic Spanish AI filler' },
  { phrase: 'en el mundo actual', regex: /\ben\s+el\s+mundo\s+actual\b/gi, reason: 'Generic Spanish AI opening' },
  { phrase: 'il est important de noter', regex: /\bil\s+est\s+important\s+de\s+noter\b/gi, reason: 'Formulaic French AI filler' },
  { phrase: 'ever-evolving / rapidly changing', regex: /\b(?:ever-evolving|rapidly\s+(?:evolving|changing))\b/gi, reason: 'Generic AI backdrop adjective' },
  { phrase: 'landscape / ecosystem', regex: /\b(?:digital|modern|evolving|competitive)\s+(?:landscape|ecosystem)\b/gi, reason: 'Abstract LLM framing noun' },
  { phrase: 'holistic / multifaceted', regex: /\b(?:holistic|multifaceted|nuanced)\b/gi, reason: 'High-frequency AI descriptor' },
  { phrase: 'facilitate / empower', regex: /\b(?:facilitat(?:e|es|ing|ed)|empower(?:s|ing|ed)?)\b/gi, reason: 'Corporate LLM verb' },
  { phrase: 'notably / specifically', regex: /(?:^|[.!?]\s+)(?:notably|specifically|interestingly|importantly)\s*,/gi, reason: 'Mechanical AI transition opener' },
  { phrase: 'in addition / as a result', regex: /(?:^|[.!?]\s+)(?:in\s+addition|as\s+a\s+result|that\s+being\s+said|with\s+that\s+in\s+mind|on\s+the\s+other\s+hand)\s*,/gi, reason: 'Formulaic AI paragraph connector' },
  { phrase: 'in essence / at its core', regex: /\b(?:in\s+essence|at\s+its\s+core)\b/gi, reason: 'LLM summary cliché' },
  { phrase: 'pave the way / bridge the gap', regex: /\b(?:pav(?:e|ing|es)\s+the\s+way|bridg(?:e|ing|es)\s+the\s+gap|shed(?:ding)?\s+light\s+on)\b/gi, reason: 'Overused LLM idiom' },
  { phrase: 'myriad / plethora of', regex: /\b(?:a\s+)?(?:myriad|plethora)\s+of\b/gi, reason: 'Elevated synthetic quantifier' },
  { phrase: 'tailored to / designed to', regex: /\b(?:tailored\s+to|specifically\s+designed\s+to)\b/gi, reason: 'Templated AI explanation phrase' },
  { phrase: 'plays a significant role', regex: /\bplays?\s+a\s+(?:significant|key|major|central)\s+role\b/gi, reason: 'Formulaic academic AI phrase' },
  { phrase: 'detail-oriented / analytical', regex: /\b(?:detail-oriented|results-driven|self-motivated|proven\s+track\s+record)\b/gi, reason: 'Generic AI resume buzzword' },
  { phrase: 'technical skills include', regex: /\bmy\s+(?:technical\s+)?skills\s+include\b/gi, reason: 'Templated AI bio opener' },
  { phrase: 'particularly interested in / expertise', regex: /\b(?:particularly\s+interested\s+in|building\s+my\s+expertise\s+in\s+these\s+areas|comfortable\s+working\s+with\s+structured\s+guidelines)\b/gi, reason: 'Formulaic AI profile phrasing' },
];

/**
 * Tokenizes multilingual text into normalized words.
 * Supports Latin, Cyrillic, Arabic, Devanagari, Hangul, and CJK scripts.
 */
export function tokenizeWords(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  // Split CJK characters individually when no spaces separate words, while keeping alphabetic words intact
  const matches = trimmed.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu);
  if (!matches) return [];
  return matches.map((token) => token.toLowerCase());
}

/**
 * Strips common unwanted AI copy-paste artifacts:
 * - Zero-width / invisible watermark characters (\u200B, \u200C, \u200D, \uFEFF)
 * - Leading LLM preambles ("Certainly! Here is...", "Sure, here's...")
 * - Trailing LLM sign-offs ("Let me know if you'd like any adjustments!")
 * - Inline markdown wrappers (**bold**, __italic__, ### headers)
 * - Excessive spaces / repeated blank lines
 */
export function stripAiArtifacts(text: string): { cleanedText: string; removedCount: number; notes: string[] } {
  let result = text;
  let removedCount = 0;
  const notes: string[] = [];

  // 1. Strip invisible zero-width watermark chars
  const zwMatches = result.match(/[\u200B-\u200D\uFEFF\u00AD]/g);
  if (zwMatches && zwMatches.length > 0) {
    result = result.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
    removedCount += zwMatches.length;
    notes.push(`Removed ${zwMatches.length} hidden zero-width characters`);
  }

  // 1b. Strip pasted attachment filenames (e.g. "Resume_Name (1).pdf")
  const fileArtifactRegex = /\b[A-Za-z0-9][A-Za-z0-9_.-]{3,}\s*(?:\(\d+\))?\.(?:pdf|docx?|txt)\b\s*/gi;
  const fileMatches = result.match(fileArtifactRegex);
  if (fileMatches && fileMatches.length > 0) {
    result = result.replace(fileArtifactRegex, '');
    removedCount += fileMatches.length;
    notes.push(`Removed pasted file name (${fileMatches[0].trim()})`);
  }

  // 2. Strip leading AI chatbot preambles
  const preambleRegex =
    /^(?:(?:certainly|sure|of course|absolutely|here(?:'s| is)|below is)[^\n:]*:\s*\n+)/i;
  if (preambleRegex.test(result.trimStart())) {
    result = result.trimStart().replace(preambleRegex, '');
    removedCount += 1;
    notes.push('Removed AI chatbot intro preamble');
  }

  // 3. Strip trailing AI sign-offs
  const outroRegex =
    /\n+(?:(?:let me know if|feel free to|hope this helps|would you like me to)[^\n]*)$/i;
  if (outroRegex.test(result.trimEnd())) {
    result = result.trimEnd().replace(outroRegex, '');
    removedCount += 1;
    notes.push('Removed AI chatbot sign-off line');
  }

  // 4. Strip markdown bold/heading syntax (**text**, ### Heading)
  const mdBoldMatches = result.match(/\*\*([^*\n]+)\*\*/g);
  if (mdBoldMatches && mdBoldMatches.length > 0) {
    result = result.replace(/\*\*([^*\n]+)\*\*/g, '$1');
    removedCount += mdBoldMatches.length;
    notes.push(`Stripped ${mdBoldMatches.length} markdown bold wrappers`);
  }

  const mdHeadingMatches = result.match(/^#{1,6}\s+/gm);
  if (mdHeadingMatches && mdHeadingMatches.length > 0) {
    result = result.replace(/^#{1,6}\s+/gm, '');
    removedCount += mdHeadingMatches.length;
    notes.push('Cleaned markdown heading prefixes');
  }

  // 5. Normalize excessive whitespace
  const normalized = result
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (normalized !== result.trim()) {
    removedCount += 1;
  }

  return {
    cleanedText: normalized,
    removedCount,
    notes,
  };
}

/**
 * Replaces high-signal AI typographic habits (em-dashes, smart quotes, semicolons in casual prose)
 * with plain keyboard punctuation that matches ordinary human typing.
 */
export function normalizeHumanPunctuation(text: string): string {
  return text
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s+–\s+/g, ', ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/,\s*,/g, ',')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

const SAFE_WORDY_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, 'to'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bat this point in time\b/gi, 'right now'],
  [/\ba wide range of\b/gi, 'many different'],
  [/\ba large number of\b/gi, 'many'],
  [/\butilize\b/gi, 'use'],
  [/\butilizing\b/gi, 'using'],
  [/\butilized\b/gi, 'used'],
  [/\bcommence\b/gi, 'start'],
  [/\bterminate\b/gi, 'end'],
  [/\bsubsequently\b/gi, 'then'],
  [/\bprior to\b/gi, 'before'],
];

/**
 * Deterministic, meaning-preserving non-LLM cleanup pass that strips residual
 * AI copy-paste formatting, typographic tells, and overly wordy boilerplate phrases.
 */
export function applyDeterministicDeAiCleanup(text: string): string {
  let out = normalizeHumanPunctuation(stripAiArtifacts(text).cleanedText);
  for (const [pattern, replacement] of SAFE_WORDY_REPLACEMENTS) {
    out = out.replace(pattern, (match) => {
      // Preserve leading capitalization if phrase began a sentence
      if (match[0] && match[0] === match[0].toUpperCase() && match[0] !== match[0].toLowerCase()) {
        return replacement[0].toUpperCase() + replacement.slice(1);
      }
      return replacement;
    });
  }
  return out.replace(/[ \t]{2,}/g, ' ').trim();
}

const PARTICIPIAL_TAIL_REGEX =
  /,\s+(?:making|ensuring|allowing|highlighting|underscoring|leading\s+to|creating|fostering|enabling|demonstrating|reflecting)\b/gi;

const UNCONTRACTED_PAIR_REGEX =
  /\b(?:do\s+not|does\s+not|did\s+not|is\s+not|are\s+not|was\s+not|were\s+not|cannot|will\s+not|would\s+not|could\s+not|should\s+not|it\s+is|we\s+are|you\s+are|they\s+are|that\s+is)\b/gi;

const CONTRACTION_REGEX =
  /\b(?:don't|doesn't|didn't|isn't|aren't|wasn't|weren't|can't|won't|wouldn't|couldn't|shouldn't|it's|we're|you're|they're|that's|i'm|i've|i'll|we've|we'll)\b/gi;

/**
 * Pinpoints AI-detector risk per individual sentence so users can see
 * exactly which sentences carry LLM tells and swap them one by one.
 */
export function analyzeSentenceRisks(
  text: string,
  referenceSource?: string
): SentenceRiskReport[] {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return [];

  const lengths = sentences.map((s) => tokenizeWords(s).length);
  const avgLen = lengths.reduce((sum, n) => sum + n, 0) / lengths.length;

  return sentences.map((sentence, idx) => {
    const wordCount = lengths[idx];
    const reasons: string[] = [];

    const cliches = detectAiCliches(sentence);
    if (cliches.length > 0) {
      reasons.push(`AI phrase: "${cliches[0].phrase}" (${cliches[0].reason})`);
    }

    if (/[—;]/.test(sentence)) {
      reasons.push('Contains em-dash or semicolon break');
    }

    if (
      /^(?:Moreover|Furthermore|Additionally|However|Therefore|Consequently|Ultimately|In conclusion|Overall|In summary|In addition|As a result|That being said|On the other hand|Notably|Specifically)\b/i.test(
        sentence
      )
    ) {
      reasons.push('Formulaic AI transition opener');
    }

    if (PARTICIPIAL_TAIL_REGEX.test(sentence)) {
      PARTICIPIAL_TAIL_REGEX.lastIndex = 0;
      reasons.push('Trailing participial clause (", making/ensuring...")');
    }
    PARTICIPIAL_TAIL_REGEX.lastIndex = 0;

    if (/\b(?:not\s+just|not\s+merely|not\s+only)\b[^.!?]{2,50}\b(?:but\s+also|it's|they're)\b/i.test(sentence)) {
      reasons.push('Symmetrical AI contrast template');
    }

    if (
      idx >= 2 &&
      Math.abs(wordCount - lengths[idx - 1]) <= 2 &&
      Math.abs(lengths[idx - 1] - lengths[idx - 2]) <= 2 &&
      Math.abs(wordCount - avgLen) <= 3
    ) {
      reasons.push('Uniform sentence length with prior lines');
    }

    if (referenceSource && referenceSource.trim().length > 0) {
      const overlap = computeNgramOverlap(referenceSource, sentence, 3);
      if (overlap.overlapPercent >= 25) {
        reasons.push(`Shares ${overlap.overlapPercent.toFixed(0)}% phrasing with source`);
      }
    }

    let risk: 'low' | 'medium' | 'high' = 'low';
    if (reasons.length >= 2 || cliches.length > 0) {
      risk = 'high';
    } else if (reasons.length === 1) {
      risk = 'medium';
    }

    return {
      index: idx,
      text: sentence,
      wordCount,
      risk,
      reasons,
    };
  });
}

/**
 * Splits multilingual prose into meaningful sentences.
 */
export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const parts = cleaned
    .split(/(?<=[.!?。！？।؟])\s+|(?<=[。！？])/u)
    .map((s) => s.trim())
    .filter((s) => tokenizeWords(s).length > 0);

  return parts.length > 0 ? parts : [cleaned];
}

/**
 * Detects common AI / robotic writing tropes and counts occurrences.
 */
export function detectAiCliches(text: string): ClicheMatch[] {
  if (!text.trim()) return [];
  const found: ClicheMatch[] = [];

  for (const pattern of AI_CLICHE_PATTERNS) {
    const matches = text.match(pattern.regex);
    if (matches && matches.length > 0) {
      found.push({
        phrase: pattern.phrase,
        reason: pattern.reason,
        count: matches.length,
      });
    }
  }

  return found.sort((a, b) => b.count - a.count);
}

/**
 * Builds normalized n-gram sets for structural overlap / plagiarism comparison.
 */
export function buildNgrams(tokens: string[], n: number): Set<string> {
  const set = new Set<string>();
  if (tokens.length < n) {
    if (tokens.length > 0) {
      set.add(tokens.join(' '));
    }
    return set;
  }
  for (let i = 0; i <= tokens.length - n; i++) {
    set.add(tokens.slice(i, i + n).join(' '));
  }
  return set;
}

/**
 * Computes exact n-gram overlap and originality score between a reference source text and candidate text.
 * Uses 3-gram containment combined with longest shared phrasing extraction.
 */
export function computeNgramOverlap(
  sourceText: string,
  candidateText: string,
  ngramSize = 3
): {
  overlapPercent: number;
  originalityScore: number;
  sharedPhrases: string[];
} {
  const sourceTokens = tokenizeWords(sourceText);
  const candidateTokens = tokenizeWords(candidateText);

  if (candidateTokens.length === 0) {
    return { overlapPercent: 0, originalityScore: 0, sharedPhrases: [] };
  }

  if (sourceTokens.length === 0) {
    return { overlapPercent: 0, originalityScore: 100, sharedPhrases: [] };
  }

  const effectiveN = Math.min(ngramSize, Math.max(1, Math.min(sourceTokens.length, candidateTokens.length)));
  const sourceSet = buildNgrams(sourceTokens, effectiveN);
  const candidateList: string[] = [];

  if (candidateTokens.length < effectiveN) {
    candidateList.push(candidateTokens.join(' '));
  } else {
    for (let i = 0; i <= candidateTokens.length - effectiveN; i++) {
      candidateList.push(candidateTokens.slice(i, i + effectiveN).join(' '));
    }
  }

  let matchedCount = 0;
  const matchedIndices = new Set<number>();

  candidateList.forEach((gram, idx) => {
    if (sourceSet.has(gram)) {
      matchedCount += 1;
      for (let offset = 0; offset < effectiveN; offset++) {
        matchedIndices.add(idx + offset);
      }
    }
  });

  // Merge contiguous matched token indices into clean human-readable shared phrases
  const sortedIdx = Array.from(matchedIndices).sort((a, b) => a - b);
  const sharedPhrases: string[] = [];
  if (sortedIdx.length > 0) {
    let start = sortedIdx[0];
    let prev = sortedIdx[0];
    for (let i = 1; i < sortedIdx.length; i++) {
      if (sortedIdx[i] === prev + 1) {
        prev = sortedIdx[i];
      } else {
        const phrase = candidateTokens.slice(start, prev + 1).join(' ');
        if (phrase.split(' ').length >= effectiveN) {
          sharedPhrases.push(phrase);
        }
        start = sortedIdx[i];
        prev = sortedIdx[i];
      }
    }
    const lastPhrase = candidateTokens.slice(start, prev + 1).join(' ');
    if (lastPhrase.split(' ').length >= effectiveN) {
      sharedPhrases.push(lastPhrase);
    }
  }

  const rawOverlap = candidateList.length > 0 ? (matchedCount / candidateList.length) * 100 : 0;
  const overlapPercent = Math.round(rawOverlap * 100) / 100;
  const originalityScore = Math.max(0, Math.min(100, Math.round((100 - overlapPercent) * 100) / 100));

  return {
    overlapPercent,
    originalityScore,
    sharedPhrases: Array.from(new Set(sharedPhrases)).slice(0, 12),
  };
}

/**
 * Computes sentence rhythm burstiness (coefficient of variation of sentence lengths).
 * Human writing naturally alternates short punchy sentences with longer reflective ones.
 */
export function computeBurstiness(text: string): {
  sentenceLengths: number[];
  burstinessScore: number;
  burstinessLabel: 'Natural rhythm' | 'Moderate variation' | 'Uniform cadence';
} {
  const sentences = splitSentences(text);
  const sentenceLengths = sentences.map((s) => tokenizeWords(s).length);

  if (sentenceLengths.length === 0) {
    return { sentenceLengths: [], burstinessScore: 0, burstinessLabel: 'Uniform cadence' };
  }

  if (sentenceLengths.length === 1) {
    const base = sentenceLengths[0] >= 5 && sentenceLengths[0] <= 24 ? 72 : 58;
    return { sentenceLengths, burstinessScore: base, burstinessLabel: 'Moderate variation' };
  }

  const mean = sentenceLengths.reduce((acc, n) => acc + n, 0) / sentenceLengths.length;
  const variance =
    sentenceLengths.reduce((acc, n) => acc + (n - mean) ** 2, 0) / sentenceLengths.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 0;

  // Human prose typically exhibits a CV between 0.35 and 0.75
  const normalized = Math.max(0, Math.min(100, Math.round(Math.min(cv / 0.58, 1) * 92 + (stdDev > 2 ? 8 : 0))));

  let burstinessLabel: 'Natural rhythm' | 'Moderate variation' | 'Uniform cadence' = 'Uniform cadence';
  if (normalized >= 70) {
    burstinessLabel = 'Natural rhythm';
  } else if (normalized >= 45) {
    burstinessLabel = 'Moderate variation';
  }

  return {
    sentenceLengths,
    burstinessScore: normalized,
    burstinessLabel,
  };
}

/**
 * Computes length-adjusted lexical diversity (Carroll's Corrected TTR scaled 0-100).
 */
export function computeLexicalDiversity(text: string): number {
  const tokens = tokenizeWords(text);
  if (tokens.length === 0) return 0;
  const unique = new Set(tokens).size;
  if (tokens.length <= 12) {
    return Math.round((unique / tokens.length) * 100);
  }
  const cttr = unique / Math.sqrt(2 * tokens.length);
  // Typical natural prose CTTR ranges 3.5 to 7.5; normalize cleanly into 0..100
  const scaled = Math.min(100, Math.max(20, Math.round((cttr / 6.2) * 100)));
  return scaled;
}

/**
 * Generates a full deterministic linguistic report for a text,
 * optionally compared against a source draft for exact originality & overlap measurement.
 */
export function analyzeTextProfile(text: string, referenceSource?: string): LinguisticReport {
  const tokens = tokenizeWords(text);
  const wordCount = tokens.length;
  const charCount = text.length;
  const { sentenceLengths, burstinessScore, burstinessLabel } = computeBurstiness(text);
  const sentenceCount = sentenceLengths.length;
  const sentenceSpread =
    sentenceLengths.length >= 2
      ? Math.max(...sentenceLengths) - Math.min(...sentenceLengths)
      : 0;
  const emDashCount = (text.match(/[—;]/g) || []).length;
  const readingTimeSec = Math.max(1, Math.round((wordCount / 210) * 60));
  const lexicalDiversity = computeLexicalDiversity(text);
  const cliches = detectAiCliches(text);
  const clicheTotalCount = cliches.reduce((sum, item) => sum + item.count, 0);

  const structuralTells: string[] = [];
  if (emDashCount > 0) {
    structuralTells.push(
      `${emDashCount} em-dash or semicolon ${emDashCount === 1 ? 'break' : 'breaks'} (strong AI tell)`
    );
  }
  if (sentenceCount >= 3 && (sentenceSpread < 7 || burstinessScore < 50)) {
    structuralTells.push('Uniform sentence lengths (low burstiness)');
  }
  if (clicheTotalCount > 0) {
    structuralTells.push(
      `${clicheTotalCount} high-frequency LLM ${clicheTotalCount === 1 ? 'phrase' : 'phrases'}`
    );
  }

  const participialMatches = text.match(PARTICIPIAL_TAIL_REGEX) || [];
  const participialTailCount = participialMatches.length;
  if (participialTailCount >= 2 || (sentenceCount <= 4 && participialTailCount >= 1)) {
    structuralTells.push(
      `${participialTailCount} trailing participial ${participialTailCount === 1 ? 'clause' : 'clauses'} (", making/ensuring...")`
    );
  }

  const contractionMatches = text.match(CONTRACTION_REGEX) || [];
  const contractionCount = contractionMatches.length;
  const uncontractedMatches = text.match(UNCONTRACTED_PAIR_REGEX) || [];
  if (wordCount >= 35 && uncontractedMatches.length >= 3 && contractionCount === 0) {
    structuralTells.push('Zero contractions across formal verb pairs (stiff AI register)');
  }

  const sentences = splitSentences(text);
  const openers = sentences
    .map((s) => tokenizeWords(s)[0] ?? '')
    .filter(Boolean);
  if (openers.length >= 4) {
    const openerCounts = new Map<string, number>();
    for (const op of openers) {
      openerCounts.set(op, (openerCounts.get(op) ?? 0) + 1);
    }
    const maxOpener = Math.max(...openerCounts.values());
    if (maxOpener >= 3 && maxOpener / openers.length >= 0.45) {
      structuralTells.push('Repetitive sentence openers');
    }
  }

  let overlapPercent = 0;
  let originalityScore = wordCount > 0 ? 100 : 0;
  let sharedPhrases: string[] = [];

  if (referenceSource && referenceSource.trim().length > 0 && wordCount > 0) {
    const overlap = computeNgramOverlap(referenceSource, text, 3);
    overlapPercent = overlap.overlapPercent;
    originalityScore = overlap.originalityScore;
    sharedPhrases = overlap.sharedPhrases;
  }

  // Composite human cadence score: weighted blend of burstiness, lexical richness, low AI cliché density, and clean punctuation
  const clichePenalty = Math.min(35, clicheTotalCount * 11) + Math.min(18, emDashCount * 9);
  const rawCadence =
    wordCount === 0
      ? 0
      : Math.round(burstinessScore * 0.48 + lexicalDiversity * 0.30 + (100 - clichePenalty) * 0.22);

  const humanCadenceScore = Math.max(0, Math.min(100, rawCadence));

  // Calibrated AI-detector risk estimate (0-100%, higher = more likely to trigger QuillBot/Grammarly)
  let rawAiRisk = 8;
  rawAiRisk += Math.min(36, clicheTotalCount * 14);
  rawAiRisk += Math.min(16, emDashCount * 8);
  rawAiRisk += Math.min(18, participialTailCount * 9);
  if (sentenceCount >= 3 && burstinessScore < 60) {
    rawAiRisk += Math.round((60 - burstinessScore) * 0.45);
  }
  if (wordCount >= 35 && uncontractedMatches.length >= 3 && contractionCount === 0) {
    rawAiRisk += 14;
  }
  if (structuralTells.some((t) => t.includes('Repetitive'))) {
    rawAiRisk += 10;
  }
  if (overlapPercent > 20) {
    rawAiRisk += Math.min(20, Math.round((overlapPercent - 20) * 0.4));
  }
  const aiLikelihoodScore = wordCount === 0 ? 0 : Math.max(4, Math.min(99, rawAiRisk));
  const aiRiskLevel: 'low' | 'moderate' | 'high' =
    aiLikelihoodScore >= 55 ? 'high' : aiLikelihoodScore >= 28 ? 'moderate' : 'low';
  const humanWrittenScore = wordCount === 0 ? 0 : Math.max(1, 100 - aiLikelihoodScore);
  const resemblesAiScore =
    wordCount === 0
      ? 0
      : Math.min(
          99,
          Math.max(
            4,
            Math.round(clicheTotalCount * 16 + participialTailCount * 12 + emDashCount * 10 + (structuralTells.length * 8))
          )
        );
  const plagiarismRiskScore = wordCount === 0 ? 0 : Math.round(overlapPercent);

  return {
    wordCount,
    charCount,
    sentenceCount,
    readingTimeSec,
    sentenceLengths,
    sentenceSpread,
    emDashCount,
    burstinessScore,
    burstinessLabel,
    lexicalDiversity,
    cliches,
    clicheTotalCount,
    structuralTells,
    originalityScore,
    overlapPercent,
    sharedPhrases,
    humanCadenceScore,
    aiLikelihoodScore,
    aiRiskLevel,
    humanWrittenScore,
    resemblesAiScore,
    plagiarismRiskScore,
    contractionCount,
    participialTailCount,
  };
}

/**
 * Computes a clean word-level diff between source and humanized prose using LCS.
 */
export function computeWordDiff(source: string, target: string): DiffToken[] {
  const sourceWords = source.trim() ? source.trim().split(/\s+/) : [];
  const targetWords = target.trim() ? target.trim().split(/\s+/) : [];

  if (sourceWords.length === 0 && targetWords.length === 0) return [];
  if (sourceWords.length === 0) {
    return [{ type: 'added', value: targetWords.join(' ') }];
  }
  if (targetWords.length === 0) {
    return [{ type: 'removed', value: sourceWords.join(' ') }];
  }

  // Guard for very large documents (> 420 words per side) by falling back to sentence-level diff
  if (sourceWords.length * targetWords.length > 180000) {
    return [
      { type: 'removed', value: source.trim() },
      { type: 'added', value: target.trim() },
    ];
  }

  const m = sourceWords.length;
  const n = targetWords.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (sourceWords[i].toLowerCase() === targetWords[j].toLowerCase()) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (sourceWords[i].toLowerCase() === targetWords[j].toLowerCase()) {
      rawTokens.push({ type: 'equal', value: targetWords[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawTokens.push({ type: 'removed', value: sourceWords[i] });
      i++;
    } else {
      rawTokens.push({ type: 'added', value: targetWords[j] });
      j++;
    }
  }

  while (i < m) {
    rawTokens.push({ type: 'removed', value: sourceWords[i++] });
  }
  while (j < n) {
    rawTokens.push({ type: 'added', value: targetWords[j++] });
  }

  // Coalesce adjacent tokens of the same type for clean rendering
  const merged: DiffToken[] = [];
  for (const token of rawTokens) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === token.type) {
      prev.value = `${prev.value} ${token.value}`;
    } else {
      merged.push({ ...token });
    }
  }

  return merged;
}

/**
 * Filters saved history items by search query and target language.
 */
export function filterHistoryEntries(
  entries: HumanizeResult[],
  query: string,
  languageFilter: string
): HumanizeResult[] {
  const q = query.trim().toLowerCase();
  return entries.filter((entry) => {
    const matchesLang =
      languageFilter === 'all' || entry.targetLanguage.toLowerCase() === languageFilter.toLowerCase();
    if (!matchesLang) return false;
    if (!q) return true;
    return (
      entry.sourceText.toLowerCase().includes(q) ||
      entry.humanizedText.toLowerCase().includes(q) ||
      entry.contextBrief.toLowerCase().includes(q) ||
      entry.targetLanguage.toLowerCase().includes(q)
    );
  });
}

/**
 * Formats a humanization session into clean Markdown for download/export.
 */
export function formatSessionMarkdown(entry: HumanizeResult): string {
  const notesBlock = entry.culturalNotes.map((n) => `- ${n}`).join('\n');
  return [
    `# VerbaHuman Export`,
    ``,
    `- **Date:** ${new Date(entry.timestamp).toLocaleString()}`,
    `- **Target Language:** ${entry.targetLanguage}`,
    `- **Tone Profile:** ${entry.tone}`,
    `- **Originality (vs. Source):** ${entry.outputReport.originalityScore.toFixed(2)}%`,
    `- **Human Cadence Score:** ${entry.outputReport.humanCadenceScore}/100`,
    entry.contextBrief ? `- **Context:** ${entry.contextBrief}` : '',
    ``,
    `## Humanized Text`,
    ``,
    entry.humanizedText,
    ``,
    `## Cultural & Empathy Notes`,
    ``,
    notesBlock || '- Adapted for natural human cadence.',
    ``,
    `## Original Draft`,
    ``,
    entry.sourceText,
    ``,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

const OFFLINE_PHRASE_REWRITES: Array<{ pattern: RegExp; replacement: string; alt?: string; reason: string }> = [
  { pattern: /\bin today['’]s fast-paced (?:world|landscape|environment),?\s*/gi, replacement: '', alt: 'Right now, ', reason: 'Removed generic AI opener' },
  { pattern: /\bas an ai language model\b(?:,?\s*|[.!?]\s*)/gi, replacement: '', alt: 'From experience, ', reason: 'Removed AI self-identification' },
  { pattern: /\bi(?:'m|\s+am) (?:an?\s+)?(?:ai\b|artificial intelligence\b)[^.!?]*[.!?]\s*/gi, replacement: '', alt: 'I can help with this: ', reason: 'Removed AI identity boilerplate' },
  { pattern: /\bplease (?:feel free to|let me know if you (?:have|need)[^.!?]*)\b[.!?]?\s*/gi, replacement: 'Tell me what you want to work through next.', alt: 'What would you like to tackle next?', reason: 'Replaced assistant sign-off' },
  { pattern: /\bat the end of the day,?\s*/gi, replacement: 'In the end, ', alt: 'Ultimately, ', reason: 'Removed overused wrap-up cliché' },
  { pattern: /\b(?:it is worth|it['’]s worth)\s+(?:noting|mentioning)\s+(?:that\s*)?/gi, replacement: '', alt: 'Worth noting: ', reason: 'Removed stiff acknowledgment phrase' },
  { pattern: /\bi(?:'m|\s+am) designed to\b/gi, replacement: 'I’m here to', alt: 'I aim to', reason: 'Replaced assistant boilerplate' },
  { pattern: /\baccurate and (?:comprehensive|robust|thorough)\b/gi, replacement: 'clear and useful', alt: 'correct and practical', reason: 'Replaced stacked AI adjectives' },
  { pattern: /\b(?:pivotal|crucial|paramount)\b/gi, replacement: 'key', alt: 'important', reason: 'Replaced high-signal AI adjective' },
  { pattern: /\b(?:transformative|paradigm-shifting)\b/gi, replacement: 'practical', alt: 'meaningful', reason: 'Replaced inflated AI adjective' },
  { pattern: /\bserv(?:e|es|ing)\s+as\s+a\b/gi, replacement: 'works as', alt: 'is', reason: 'Replaced synthetic expository phrase' },
  { pattern: /\b(?:can help you|helps you)\b/gi, replacement: 'lets you', alt: 'gives you a way to', reason: 'Replaced assistant sales phrasing' },
  { pattern: /\bit(?:\s+is|'s) (?:important|crucial|worth|essential) (?:to note|noting) that\s+/gi, replacement: '', alt: 'Keep in mind that ', reason: 'Removed filler preamble' },
  { pattern: /\b(?:deeply|sincerely) apologize for any inconvenience(?: caused)?\b/gi, replacement: 'are really sorry for the trouble', alt: 'are really sorry for the mix-up', reason: 'Softened robotic apology' },
  { pattern: /\bplease do not hesitate to\b/gi, replacement: 'just', alt: 'feel free to', reason: 'Replaced stiff sign-off' },
  { pattern: /\b(?:moreover|furthermore|additionally),?\s+/gi, replacement: 'Also, ', alt: 'On top of that, ', reason: 'Swapped formal LLM transition' },
  { pattern: /\b(?:consequently|therefore),?\s+/gi, replacement: 'So ', alt: 'Because of that, ', reason: 'Swapped formal transition' },
  { pattern: /\b(?:however|nevertheless|nonetheless),?\s+/gi, replacement: 'Still, ', alt: 'Even so, ', reason: 'Swapped formal transition' },
  { pattern: /\b(?:in addition|as a result|that being said|with that in mind),?\s+/gi, replacement: 'Also, ', alt: 'Even with that, ', reason: 'Swapped AI paragraph connector' },
  { pattern: /\b(?:notably|specifically|interestingly|importantly),?\s+/gi, replacement: '', alt: 'In particular, ', reason: 'Removed mechanical AI opener' },
  { pattern: /\bin conclusion,?\s*/gi, replacement: '', alt: 'To wrap up, ', reason: 'Removed essay conclusion tag' },
  { pattern: /\bultimately,?\s*/gi, replacement: '', alt: 'In the end, ', reason: 'Removed AI wrap-up marker' },
  { pattern: /\bin essence,?\s*|\bat its core,?\s*/gi, replacement: 'basically, ', alt: 'at heart, ', reason: 'Replaced AI summary cliché' },
  { pattern: /\bdelv(?:e|es|ing|ed) into\b/gi, replacement: 'look closely at', alt: 'dig into', reason: 'Replaced AI cliché' },
  { pattern: /\bnavigat(?:e|ing) the complexit(?:y|ies) of\b/gi, replacement: 'handle', alt: 'work through', reason: 'Simplified corporate boilerplate' },
  { pattern: /\bfoster(?:ing|s)? a sense of\b/gi, replacement: 'build', alt: 'create real', reason: 'Simplified abstract filler' },
  { pattern: /\bunderscor(?:e|es|ing) the importance of\b/gi, replacement: 'show why', alt: 'point out why', reason: 'Simplified academic filler' },
  { pattern: /\bplays? a (?:pivotal|crucial|vital|significant|key|major|central) role in\b/gi, replacement: 'matters a lot for', alt: 'shapes', reason: 'Replaced formulaic AI phrase' },
  { pattern: /\bserv(?:e|es|ing) as a testament to\b/gi, replacement: 'shows', alt: 'proves', reason: 'Replaced elevated cliché' },
  { pattern: /\bunlock(?:ing)? the (?:power|potential) of\b/gi, replacement: 'get more out of', alt: 'tap into', reason: 'Replaced promotional cliché' },
  { pattern: /\bpav(?:e|ing|es) the way for\b/gi, replacement: 'make room for', alt: 'open the door for', reason: 'Replaced overused AI idiom' },
  { pattern: /\bbridg(?:e|ing|es) the gap between\b/gi, replacement: 'connect', alt: 'link', reason: 'Replaced overused AI idiom' },
  { pattern: /\bshed(?:ding)? light on\b/gi, replacement: 'explain', alt: 'clear up', reason: 'Replaced overused AI idiom' },
  { pattern: /\bseamless(?:ly)?\b/gi, replacement: 'smooth', alt: 'easily', reason: 'Replaced overused AI adjective' },
  { pattern: /\bcomprehensive\b/gi, replacement: 'thorough', alt: 'full', reason: 'Replaced AI adjective' },
  { pattern: /\brobust\b/gi, replacement: 'solid', alt: 'dependable', reason: 'Replaced AI adjective' },
  { pattern: /\bholistic\b/gi, replacement: 'well-rounded', alt: 'complete', reason: 'Replaced AI buzzword' },
  { pattern: /\bmultifaceted\b/gi, replacement: 'layered', alt: 'complex', reason: 'Replaced AI buzzword' },
  { pattern: /\b(?:ever-evolving|rapidly (?:evolving|changing))\b/gi, replacement: 'fast-changing', alt: 'shifting', reason: 'Replaced generic AI backdrop' },
  { pattern: /\b(?:digital|modern|competitive) (?:landscape|ecosystem)\b/gi, replacement: 'space', alt: 'world', reason: 'Replaced abstract LLM framing' },
  { pattern: /\b(?:a )?(?:myriad|plethora) of\b/gi, replacement: 'plenty of', alt: 'lots of', reason: 'Replaced synthetic quantifier' },
  { pattern: /\btailored to\b/gi, replacement: 'built for', alt: 'made for', reason: 'Replaced templated phrase' },
  { pattern: /\bleverag(?:e|es|ing|ed)\b/gi, replacement: 'use', alt: 'rely on', reason: 'Replaced corporate buzzword' },
  { pattern: /\bstreamlin(?:e|es|ing|ed)\b/gi, replacement: 'simplify', alt: 'speed up', reason: 'Replaced corporate buzzword' },
  { pattern: /\bfacilitat(?:e|es|ing|ed)\b/gi, replacement: 'help', alt: 'support', reason: 'Replaced stiff verb' },
  { pattern: /\bempower(?:s|ing|ed)?\b/gi, replacement: 'help', alt: 'give people room to', reason: 'Replaced corporate verb' },
  { pattern: /\breach out to\b/gi, replacement: 'contact', alt: 'message', reason: 'Replaced assistant cliché' },
  { pattern: /\brest assured,?\s*/gi, replacement: '', alt: 'You can count on this: ', reason: 'Removed scripted reassurance' },
  { pattern: /\bmoving forward,?\s*/gi, replacement: 'from here on, ', alt: 'next, ', reason: 'Replaced corporate boilerplate' },
  { pattern: /\bwhen it comes to\b/gi, replacement: 'for', alt: 'with', reason: 'Trimmed filler transition' },
  { pattern: /\bgame[- ]changer\b/gi, replacement: 'big shift', alt: 'major help', reason: 'Replaced marketing cliché' },
  { pattern: /\b(?:rich )?tapestry\b/gi, replacement: 'mix', alt: 'blend', reason: 'Replaced metaphorical cliché' },
];

const CONTRACTION_REWRITES: Array<[RegExp, string]> = [
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bdid not\b/gi, "didn't"],
  [/\bcannot\b/gi, "can't"],
  [/\bwill not\b/gi, "won't"],
  [/\bwould not\b/gi, "wouldn't"],
  [/\bcould not\b/gi, "couldn't"],
  [/\bshould not\b/gi, "shouldn't"],
  [/\bis not\b/gi, "isn't"],
  [/\bare not\b/gi, "aren't"],
  [/\bhas not\b/gi, "hasn't"],
  [/\bhave not\b/gi, "haven't"],
  [/\bit is\b/gi, "it's"],
  [/\bwe are\b/gi, "we're"],
  [/\byou are\b/gi, "you're"],
  [/\bthey are\b/gi, "they're"],
  [/\bthat is\b/gi, "that's"],
  [/\bwe have\b/gi, "we've"],
  [/\byou will\b/gi, "you'll"],
  [/\bwe will\b/gi, "we'll"],
];

const GENERAL_HUMAN_REWRITES: Array<{ pattern: RegExp; replacement: string; alt?: string; reason: string }> = [
  // LLM evaluation / comparison & dramatic openers
  { pattern: /\btakes this easily\b/gi, replacement: 'clearly wins here', alt: 'is easily the better pick', reason: 'Rewrote stock comparison phrase' },
  { pattern: /\binvents\b/gi, replacement: 'makes up', alt: 'fabricates', reason: 'Swapped formal verb' },
  { pattern: /\binvented\b/gi, replacement: 'made up', alt: 'dreamed up', reason: 'Swapped formal verb' },
  { pattern: /\bfrom scratch\b/gi, replacement: 'out of thin air', alt: 'from nothing', reason: 'Swapped AI idiom' },
  { pattern: /\bhas never possessed\b/gi, replacement: 'has never had', alt: 'never even had', reason: 'Simplified stiff verb phrase' },
  { pattern: /\bnever possessed\b/gi, replacement: 'never had', alt: 'didn\'t have', reason: 'Simplified stiff verb' },
  { pattern: /\bpossess(?:es)?\b/gi, replacement: 'have', alt: 'hold', reason: 'Simplified formal verb' },
  { pattern: /\ban impossible feat\b/gi, replacement: 'something that cannot happen', alt: 'a physical impossibility', reason: 'Plainspoken phrasing' },
  { pattern: /\bactive plate tectonics\b/gi, replacement: 'moving tectonic plates', alt: 'shifting crust plates', reason: 'Natural phrasing' },
  { pattern: /\btectonic plates collided\b/gi, replacement: 'crust plates crashed together', alt: 'land plates slammed into each other', reason: 'Varied phrasing' },
  { pattern: /\bis actually\b/gi, replacement: 'is really', alt: 'happens to be', reason: 'Natural adverb swap' },
  { pattern: /\bbuilt much like\b/gi, replacement: 'shaped a lot like', alt: 'similar in form to', reason: 'Varied comparison' },
  { pattern: /\bmuch like\b/gi, replacement: 'a lot like', alt: 'similar to', reason: 'Plainspoken comparison' },
  { pattern: /\bstationary\b/gi, replacement: 'fixed', alt: 'unmoving', reason: 'Everyday word choice' },
  { pattern: /\beven worse is the ([^.!?]+)\.\s*It claims\b/gi, replacement: 'Its $1 makes even less sense, saying', alt: 'On top of that, the $1 is way off because it says', reason: 'Merged uniform sentences' },
  { pattern: /\bPure fiction\.\s*/gi, replacement: 'None of that actually happened. ', alt: 'That part is completely made up. ', reason: 'Softened dramatic AI fragment' },
  { pattern: /\bSimple as that\.\s*/gi, replacement: 'It really is that straightforward. ', alt: 'That is pretty much all there is to it. ', reason: 'Softened dramatic AI fragment' },
  { pattern: /\bNo surprise there\.\s*/gi, replacement: 'That is not really surprising. ', alt: 'You can see why that happens. ', reason: 'Softened dramatic AI fragment' },
  { pattern: /\bThink about it\.\s*/gi, replacement: 'When you look closer, ', alt: 'If you picture that, ', reason: 'Softened AI hook' },
  { pattern: /\bclocked\b/gi, replacement: 'recorded', alt: 'logged', reason: 'Natural verb swap' },
  { pattern: /\bseparate\b/gi, replacement: 'different', alt: 'distinct', reason: 'Everyday word choice' },
  { pattern: /\bover the past century\b/gi, replacement: 'in the last 100 years', alt: 'during the past hundred years', reason: 'Natural timeframe' },
  { pattern: /\bcatastrophic blasts\b/gi, replacement: 'violent eruptions', alt: 'huge explosions', reason: 'Broke LLM collocation' },
  { pattern: /\bcatastrophic\b/gi, replacement: 'massive', alt: 'destructive', reason: 'Everyday adjective' },
  { pattern: /\bsimply oozed\b/gi, replacement: 'just flowed slowly', alt: 'slowly crept out', reason: 'Broke LLM collocation' },
  { pattern: /\bacross quiet millennia\b/gi, replacement: 'over thousands of quiet years', alt: 'for thousands of calm years', reason: 'Broke literary AI phrasing' },
  { pattern: /\bquiet millennia\b/gi, replacement: 'thousands of quiet years', alt: 'long, quiet stretches', reason: 'Plainspoken timeframe' },
  { pattern: /\bmassive\b/gi, replacement: 'huge', alt: 'giant', reason: 'Everyday adjective' },
  { pattern: /\btens of millions of years ago\b/gi, replacement: 'millions of years back', alt: 'many millions of years ago', reason: 'Varied phrasing' },
  { pattern: /\bwell before humans existed to observe it\b/gi, replacement: 'long before people were even around to see it', alt: 'way before any humans were here to watch', reason: 'Plainspoken human phrasing' },
  { pattern: /\bexisted to observe\b/gi, replacement: 'were around to see', alt: 'lived to watch', reason: 'Simplified stiff infinitive' },
  { pattern: /\bobserve\b/gi, replacement: 'see', alt: 'watch', reason: 'Everyday verb' },
  { pattern: /\bclaims\b/gi, replacement: 'says', alt: 'argues', reason: 'Everyday verb' },
  { pattern: /\bclaimed\b/gi, replacement: 'said', alt: 'argued', reason: 'Everyday verb' },
  { pattern: /\bpiled ([0-9]+)\b/gi, replacement: 'stacked $1', alt: 'built $1', reason: 'Everyday verb' },
  { pattern: /\bdied\b/gi, replacement: 'went quiet', alt: 'stopped', reason: 'Natural verb swap' },
  // Broad general-domain idioms & formal words
  { pattern: /\bdespite the fact that\b/gi, replacement: 'even though', alt: 'although', reason: 'Trimmed wordy connector' },
  { pattern: /\bin the event that\b/gi, replacement: 'if', alt: 'whenever', reason: 'Trimmed formal connector' },
  { pattern: /\bfor the purpose of\b/gi, replacement: 'to', alt: 'for', reason: 'Trimmed formal phrase' },
  { pattern: /\bwith regard to\b|\bregarding\b/gi, replacement: 'about', alt: 'on', reason: 'Everyday preposition' },
  { pattern: /\bon a daily basis\b/gi, replacement: 'every day', alt: 'each day', reason: 'Trimmed wordy phrase' },
  { pattern: /\bat the present time\b/gi, replacement: 'right now', alt: 'today', reason: 'Trimmed wordy phrase' },
  { pattern: /\bit is evident that\b|\bit becomes clear that\b/gi, replacement: 'clearly,', alt: 'you can see that', reason: 'Removed stiff framing' },
  { pattern: /\bis characterized by\b/gi, replacement: 'has', alt: 'shows', reason: 'Simplified passive template' },
  { pattern: /\bis associated with\b/gi, replacement: 'is tied to', alt: 'links to', reason: 'Simplified passive template' },
  { pattern: /\bcontributes to\b/gi, replacement: 'adds to', alt: 'helps drive', reason: 'Everyday verb phrase' },
  { pattern: /\bsuch as\b/gi, replacement: 'like', alt: 'including', reason: 'Everyday phrasing' },
  { pattern: /\bfor instance\b/gi, replacement: 'for example', alt: 'say', reason: 'Everyday phrasing' },
  { pattern: /\bas well as\b/gi, replacement: 'and', alt: 'along with', reason: 'Simplified connector' },
  { pattern: /\bin addition\b/gi, replacement: 'also', alt: 'on top of that', reason: 'Everyday connector' },
  { pattern: /\bimplement(?:s|ed|ing)?\b/gi, replacement: 'use', alt: 'put in place', reason: 'Everyday verb' },
  { pattern: /\bobtain(?:s|ed|ing)?\b/gi, replacement: 'get', alt: 'pick up', reason: 'Everyday verb' },
  { pattern: /\bassist(?:s|ed|ing)?\b/gi, replacement: 'help', alt: 'back up', reason: 'Everyday verb' },
  { pattern: /\bpurchase(?:s|d|ing)?\b/gi, replacement: 'buy', alt: 'pick up', reason: 'Everyday verb' },
  { pattern: /\bsufficient\b/gi, replacement: 'enough', alt: 'plenty of', reason: 'Everyday adjective' },
  { pattern: /\binaccurate\b/gi, replacement: 'wrong', alt: 'off base', reason: 'Everyday adjective' },
  { pattern: /\bmethodology\b/gi, replacement: 'method', alt: 'way of working', reason: 'Everyday noun' },
  { pattern: /\bcomponent\b/gi, replacement: 'part', alt: 'piece', reason: 'Everyday noun' },
  { pattern: /\bcomponents\b/gi, replacement: 'parts', alt: 'pieces', reason: 'Everyday noun' },
  { pattern: /\bobjective\b/gi, replacement: 'goal', alt: 'aim', reason: 'Everyday noun' },
  { pattern: /\billustrates\b/gi, replacement: 'shows', alt: 'points to', reason: 'Everyday verb' },
  { pattern: /\bexplores\b/gi, replacement: 'looks into', alt: 'checks out', reason: 'Everyday verb' },
  { pattern: /\benhances\b/gi, replacement: 'improves', alt: 'boosts', reason: 'Everyday verb' },
  { pattern: /\benhance\b/gi, replacement: 'improve', alt: 'boost', reason: 'Everyday verb' },
  { pattern: /\bminimizes\b/gi, replacement: 'cuts down', alt: 'lowers', reason: 'Everyday verb' },
  { pattern: /\bmaximizes\b/gi, replacement: 'gets the most out of', alt: 'pushes up', reason: 'Everyday verb' },
  { pattern: /\binfluences\b/gi, replacement: 'shapes', alt: 'affects', reason: 'Everyday verb' },
  // Broad general-domain English LLM vocabulary -> natural human words
  { pattern: /\bdemonstrates\b/gi, replacement: 'shows', alt: 'proves', reason: 'Everyday verb' },
  { pattern: /\bdemonstrate\b/gi, replacement: 'show', alt: 'prove', reason: 'Everyday verb' },
  { pattern: /\bdemonstrated\b/gi, replacement: 'showed', alt: 'proved', reason: 'Everyday verb' },
  { pattern: /\bindicates\b/gi, replacement: 'points to', alt: 'shows', reason: 'Everyday verb' },
  { pattern: /\bindicate\b/gi, replacement: 'point to', alt: 'show', reason: 'Everyday verb' },
  { pattern: /\brequires\b/gi, replacement: 'needs', alt: 'calls for', reason: 'Everyday verb' },
  { pattern: /\brequire\b/gi, replacement: 'need', alt: 'call for', reason: 'Everyday verb' },
  { pattern: /\brequired\b/gi, replacement: 'needed', alt: 'took', reason: 'Everyday verb' },
  { pattern: /\bprovides\b/gi, replacement: 'gives', alt: 'offers', reason: 'Everyday verb' },
  { pattern: /\bprovide\b/gi, replacement: 'give', alt: 'offer', reason: 'Everyday verb' },
  { pattern: /\bprovided\b/gi, replacement: 'gave', alt: 'offered', reason: 'Everyday verb' },
  { pattern: /\bensures\b/gi, replacement: 'makes sure', alt: 'guarantees', reason: 'Everyday verb' },
  { pattern: /\bensure\b/gi, replacement: 'make sure', alt: 'check that', reason: 'Everyday verb' },
  { pattern: /\bhighlights\b/gi, replacement: 'points out', alt: 'shows', reason: 'Everyday verb' },
  { pattern: /\bhighlight\b/gi, replacement: 'point out', alt: 'show', reason: 'Everyday verb' },
  { pattern: /\bemphasizes\b/gi, replacement: 'stresses', alt: 'points out', reason: 'Everyday verb' },
  { pattern: /\bcontains\b/gi, replacement: 'has', alt: 'holds', reason: 'Everyday verb' },
  { pattern: /\bcontain\b/gi, replacement: 'have', alt: 'hold', reason: 'Everyday verb' },
  { pattern: /\bremains\b/gi, replacement: 'stays', alt: 'is still', reason: 'Everyday verb' },
  { pattern: /\bremain\b/gi, replacement: 'stay', alt: 'keep', reason: 'Everyday verb' },
  { pattern: /\bappears\b/gi, replacement: 'looks', alt: 'seems', reason: 'Everyday verb' },
  { pattern: /\bprevent\b/gi, replacement: 'stop', alt: 'keep from', reason: 'Everyday verb' },
  { pattern: /\bprevents\b/gi, replacement: 'stops', alt: 'blocks', reason: 'Everyday verb' },
  { pattern: /\ballows\b/gi, replacement: 'lets', alt: 'makes it possible for', reason: 'Everyday verb' },
  { pattern: /\ballow\b/gi, replacement: 'let', alt: 'help', reason: 'Everyday verb' },
  { pattern: /\bcreates\b/gi, replacement: 'makes', alt: 'builds', reason: 'Everyday verb' },
  { pattern: /\bcreated\b/gi, replacement: 'made', alt: 'built', reason: 'Everyday verb' },
  { pattern: /\bproduces\b/gi, replacement: 'makes', alt: 'turns out', reason: 'Everyday verb' },
  { pattern: /\bproduced\b/gi, replacement: 'made', alt: 'turned out', reason: 'Everyday verb' },
  { pattern: /\breduces\b/gi, replacement: 'cuts down', alt: 'lowers', reason: 'Everyday verb' },
  { pattern: /\bincreases\b/gi, replacement: 'pushes up', alt: 'raises', reason: 'Everyday verb' },
  { pattern: /\bmaintains\b/gi, replacement: 'keeps', alt: 'holds onto', reason: 'Everyday verb' },
  { pattern: /\bmaintain\b/gi, replacement: 'keep', alt: 'hold', reason: 'Everyday verb' },
  { pattern: /\brepresents\b/gi, replacement: 'stands for', alt: 'is', reason: 'Everyday verb' },
  { pattern: /\binvolves\b/gi, replacement: 'takes', alt: 'includes', reason: 'Everyday verb' },
  { pattern: /\baddresses\b/gi, replacement: 'deals with', alt: 'handles', reason: 'Everyday verb' },
  { pattern: /\bestablishes\b/gi, replacement: 'sets up', alt: 'creates', reason: 'Everyday verb' },
  { pattern: /\bdetermines\b/gi, replacement: 'figures out', alt: 'decides', reason: 'Everyday verb' },
  { pattern: /\bidentifies\b/gi, replacement: 'spots', alt: 'finds', reason: 'Everyday verb' },
  { pattern: /\bdiscusses\b/gi, replacement: 'talks about', alt: 'covers', reason: 'Everyday verb' },
  { pattern: /\bexamines\b/gi, replacement: 'looks at', alt: 'checks', reason: 'Everyday verb' },
  { pattern: /\banalyzes\b/gi, replacement: 'breaks down', alt: 'studies', reason: 'Everyday verb' },
  { pattern: /\bnumerous\b/gi, replacement: 'many', alt: 'a lot of', reason: 'Everyday quantifier' },
  { pattern: /\bvarious\b/gi, replacement: 'different', alt: 'all sorts of', reason: 'Everyday adjective' },
  { pattern: /\bseveral\b/gi, replacement: 'a few', alt: 'a handful of', reason: 'Everyday quantifier' },
  { pattern: /\badditional\b/gi, replacement: 'extra', alt: 'more', reason: 'Everyday adjective' },
  { pattern: /\bsignificant\b/gi, replacement: 'big', alt: 'major', reason: 'Everyday adjective' },
  { pattern: /\bsubstantial\b/gi, replacement: 'large', alt: 'heavy', reason: 'Everyday adjective' },
  { pattern: /\bessential\b/gi, replacement: 'key', alt: 'needed', reason: 'Everyday adjective' },
  { pattern: /\bcrucial\b/gi, replacement: 'important', alt: 'big', reason: 'Everyday adjective' },
  { pattern: /\bvital\b/gi, replacement: 'critical', alt: 'key', reason: 'Everyday adjective' },
  { pattern: /\bprimarily\b/gi, replacement: 'mostly', alt: 'mainly', reason: 'Everyday adverb' },
  { pattern: /\btypically\b/gi, replacement: 'usually', alt: 'normally', reason: 'Everyday adverb' },
  { pattern: /\bfrequently\b/gi, replacement: 'often', alt: 'a lot', reason: 'Everyday adverb' },
  { pattern: /\bcurrently\b/gi, replacement: 'right now', alt: 'at the moment', reason: 'Everyday adverb' },
  { pattern: /\bpreviously\b/gi, replacement: 'earlier', alt: 'before', reason: 'Everyday adverb' },
  { pattern: /\beffectively\b/gi, replacement: 'well', alt: 'cleanly', reason: 'Everyday adverb' },
  { pattern: /\bsignificantly\b/gi, replacement: 'a lot', alt: 'by a wide margin', reason: 'Everyday adverb' },
  { pattern: /\bapproximately\b/gi, replacement: 'about', alt: 'roughly', reason: 'Everyday adverb' },
  { pattern: /\bentirely\b/gi, replacement: 'completely', alt: 'totally', reason: 'Everyday adverb' },
  { pattern: /\bextremely\b/gi, replacement: 'very', alt: 'really', reason: 'Everyday adverb' },
  { pattern: /\brapidly\b/gi, replacement: 'quickly', alt: 'fast', reason: 'Everyday adverb' },
  { pattern: /\bgradually\b/gi, replacement: 'slowly', alt: 'bit by bit', reason: 'Everyday adverb' },
  { pattern: /\bsimply\b/gi, replacement: 'just', alt: 'only', reason: 'Everyday adverb' },
  { pattern: /\bmerely\b/gi, replacement: 'just', alt: 'only', reason: 'Everyday adverb' },
  { pattern: /\btherefore\b/gi, replacement: 'so', alt: 'because of that', reason: 'Plainspoken connector' },
  // Resume, bio, LinkedIn & profile AI boilerplate rewrites
  { pattern: /\bparticularly in ([^.!?]+?)\s+domains\b/gi, replacement: 'mostly around $1', alt: 'especially in $1 work', reason: 'Simplified AI domain phrasing' },
  { pattern: /\bMy technical skills include\b/gi, replacement: 'Tools I use day to day include', alt: 'On the technical side, I rely on', reason: 'Rewrote stock CV skill opener' },
  { pattern: /\bI(?:'m| am) detail-oriented,\s*analytical\.\s*/gi, replacement: 'Small mistakes rarely slip past me, and I like digging into messy data. ', alt: 'I pay close attention to small errors and enjoy breaking down tricky problems. ', reason: 'Replaced generic resume buzzwords' },
  { pattern: /\bdetail-oriented\b/gi, replacement: 'careful with small details', alt: 'attentive to fine details', reason: 'Replaced CV cliché' },
  { pattern: /\banalytical\b/gi, replacement: 'good at breaking down problems', alt: 'methodical when checking data', reason: 'Replaced CV cliché' },
  { pattern: /\bComfortable working with structured guidelines and quality standards\b/gi, replacement: 'Following strict rubrics and QA checklists comes naturally to me', alt: "I'm already used to clear workflows and tight quality rules", reason: 'Naturalized AI bio sentence' },
  { pattern: /\bstructured guidelines\b/gi, replacement: 'clear rubrics', alt: 'step-by-step workflows', reason: 'Everyday phrasing' },
  { pattern: /\bquality standards\b/gi, replacement: 'QA checks', alt: 'quality bars', reason: 'Everyday phrasing' },
  { pattern: /\bI(?:'m| am) particularly interested in\b/gi, replacement: 'Right now, most of my curiosity goes toward', alt: "Lately, I've been spending time on", reason: 'Rewrote formulaic bio line' },
  { pattern: /\band I(?:'m| am) looking to continue building my expertise in these areas\b/gi, replacement: 'and I want to keep growing there', alt: 'with the goal of getting stronger in those areas', reason: 'Rewrote AI career objective' },
  { pattern: /\bbuilding my expertise in\b/gi, replacement: 'growing my skills in', alt: 'getting better at', reason: 'Plainspoken phrasing' },
  { pattern: /\bexpertise\b/gi, replacement: 'hands-on experience', alt: 'real skill', reason: 'Everyday word choice' },
  { pattern: /\bpassionate about\b/gi, replacement: 'really into', alt: 'excited about', reason: 'Replaced CV cliché' },
  { pattern: /\bresults-driven\b|\bresults oriented\b/gi, replacement: 'focused on real outcomes', alt: 'practical and goal-focused', reason: 'Replaced CV cliché' },
  { pattern: /\bproficient in\b/gi, replacement: 'solid with', alt: 'comfortable using', reason: 'Plainspoken phrasing' },
  { pattern: /\binformation verification\b/gi, replacement: 'fact-checking', alt: 'verifying sources', reason: 'Plainspoken skill name' },
  { pattern: /\bweb research\b/gi, replacement: 'online research', alt: 'digging up sources online', reason: 'Natural skill phrasing' },
  { pattern: /\bdomains\b/gi, replacement: 'fields', alt: 'areas', reason: 'Everyday noun' },
];

function matchCase(source: string, replacement: string): string {
  if (!replacement) return '';
  if (source[0] && source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function breakParticipialAndTemplatePatterns(text: string): string {
  let out = text
    // Unpack long parenthetical asides (> 3 words) while keeping short acronyms like (VEI) or (2025)
    .replace(/\s*\(([^()]{18,})\)/g, (_m, inner: string) => {
      const cleaned = inner.trim();
      if (/^(?:an?|the)\s+/i.test(cleaned)) {
        return `, which is ${cleaned}`;
      }
      return `. That is ${cleaned[0]?.toLowerCase() ?? ''}${cleaned.slice(1)}`;
    })
    // Break semicolons into natural sentences or clauses
    .replace(/;\s*([a-z])/gi, (_m, ch: string) => `. Instead, ${ch.toLowerCase()}`)
    // Break common LLM participial "-ing" trailing clauses
    .replace(/,\s+claiming\s+/gi, '. It says ')
    .replace(/,\s+feeding off\s+/gi, '. It grew over ')
    .replace(/,\s+leaving\s+/gi, ', which leaves ')
    .replace(/,\s+showing\s+/gi, ', which shows ')
    .replace(/,\s+proving\s+/gi, ', which proves ')
    .replace(/,\s+suggesting\s+/gi, ', which hints ')
    .replace(/,\s+indicating\s+/gi, ', which points to ')
    .replace(/,\s+creating\s+/gi, ' and makes ')
    .replace(/,\s+forming\s+/gi, ' and forms ')
    .replace(/,\s+causing\s+/gi, ', which causes ')
    .replace(/,\s+forcing\s+/gi, ', which forces ')
    .replace(/,\s+turning\s+/gi, ' and turns ')
    .replace(/,\s+giving\s+/gi, ' and gives ')
    .replace(/,\s+offering\s+/gi, ' and offers ')
    .replace(/,\s+providing\s+/gi, ' and gives ')
    .replace(/,\s+using\s+/gi, ' by using ')
    .replace(/,\s+meaning\s+/gi, ', which means ')
    .replace(/\bIt (?:is|'s) (?:essential|important|crucial|vital|necessary) to\b/gi, 'We need to')
    .replace(/\bThere is a need to\b/gi, 'We should')
    .replace(/\bis capable of ([a-z]+ing)\b/gi, (_m, verb: string) => `can ${verb.replace(/ing$/, '')}`)
    .replace(/\bhas the ability to\b/gi, 'can')
    .replace(/,\s+making it\b/gi, '. That makes it')
    .replace(/,\s+ensuring (?:that )?\b/gi, ' so ')
    .replace(/,\s+allowing ([a-z0-9\s]{2,24}) to\b/gi, (_m, who: string) => ` so ${who.trim()} can`)
    .replace(/,\s+highlighting\b/gi, '. That shows')
    .replace(/,\s+underscoring\b/gi, '. That points to')
    .replace(/,\s+leading to\b/gi, ', which leads to')
    .replace(/\bnot only ([^.!?,]{3,55}) but also\b/gi, '$1 as well as');

  // Fix awkward ", Instead, " or ". Instead, " repetitions
  let insteadCount = 0;
  out = out.replace(/\. Instead, /g, () => {
    insteadCount += 1;
    return insteadCount === 1 ? '. Instead, ' : '. Rather, ';
  });
  return out;
}

function restructureLongListsAndFragments(text: string): string {
  // 1. Repair dangling leading adverbial fragments like "Mostly around Biology..."
  let out = text.replace(
    /^(Mostly around|Especially around|Particularly in)\s+([^.!?]+)\./i,
    (_m, _lead: string, body: string) => `My main background is in ${body.trim()}.`
  );

  // 2. Break flat 5+ item Oxford comma lists into two natural conversational groups
  out = out.replace(
    /\b([A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2}(?:,\s+[A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2}){3,}),\s+and\s+([A-Za-z0-9+/.-]+(?:\s+[A-Za-z0-9+/.-]+){0,2})(?=[.,;!?]|$)/g,
    (_m, head: string, tail: string) => {
      if (/^(?:I|we|you|they|he|she|it|there|this|that|my|our)\b/i.test(tail.trim())) {
        return _m;
      }
      const items = head.split(/,\s+/).map((x) => x.trim()).filter(Boolean);
      items.push(tail.trim());
      if (items.length < 5) return _m;
      const mid = Math.ceil(items.length / 2);
      const firstHalf =
        mid >= 3
          ? `${items.slice(0, mid - 1).join(', ')}, and ${items[mid - 1]}`
          : items.slice(0, mid).join(' and ');
      const rest = items.slice(mid);
      const secondHalf =
        rest.length >= 2
          ? `${rest.slice(0, -1).join(', ')}, and ${rest[rest.length - 1]}`
          : rest[0];
      return `${firstHalf}, plus ${secondHalf}`;
    }
  );

  return out;
}

function applyStarterDrift(text: string): string {
  const sentences = splitSentences(text);
  if (sentences.length < 2) return text;

  const drifted: string[] = [];
  for (let i = 0; i < sentences.length; i++) {
    let s = sentences[i];
    const prev = drifted[drifted.length - 1] ?? '';
    const currFirst = (tokenizeWords(s)[0] ?? '').toLowerCase();
    const prevFirst = (tokenizeWords(prev)[0] ?? '').toLowerCase();

    if (i > 0 && currFirst && currFirst === prevFirst) {
      if (/^I(?:'m|'ve|'d)?\s+/i.test(s) && i % 2 === 1) {
        s = s
          .replace(/^I want to\s+/i, 'My next step is to ')
          .replace(/^I catch\s+/i, 'In practice, I catch ')
          .replace(/^I work\s+/i, 'Day to day, I work ')
          .replace(/^I'm used to\s+/i, 'On most projects, I am used to ')
          .replace(/^I\s+/i, 'Outside of that, I ');
      } else if (/^It\s+/i.test(s)) {
        s = s.replace(/^It\s+/i, 'In practice, it ');
      } else if (/^The\s+/i.test(s)) {
        s = s.replace(/^The\s+/i, 'That ');
      }
    }

    drifted.push(s);
  }
  return drifted.join(' ');
}

function invertClausesAndPerturbVoice(text: string, variantSeed: number): string {
  const sentences = splitSentences(text);
  if (sentences.length === 0) return text;

  const rewritten = sentences.map((s, idx) => {
    let out = s;
    const pick = (idx + variantSeed) % 3;

    // 1. Invert "A because B" -> "Since B, A" periodically to break predictable clause order
    if (pick === 1 && /^([^,]{12,70})\s+because\s+([^.!?]{10,80})([.!?])$/i.test(out)) {
      out = out.replace(
        /^([^,]{12,70})\s+because\s+([^.!?]{10,80})([.!?])$/i,
        (_m, main: string, reason: string, end: string) => {
          const lowerMain = /^[A-Z][a-z]/.test(main) && !/^I(?:\s|'|$)/.test(main)
            ? `${main[0].toLowerCase()}${main.slice(1)}`
            : main;
          return `Since ${reason.trim()}, ${lowerMain.trim()}${end}`;
        }
      );
    }

    // 2. Invert "Although/Even though X, Y" -> "Y, though X"
    if (pick === 2 && /^(?:Although|Even though)\s+([^,]{10,70}),\s+([^.!?]{10,80})([.!?])$/i.test(out)) {
      out = out.replace(
        /^(?:Although|Even though)\s+([^,]{10,70}),\s+([^.!?]{10,80})([.!?])$/i,
        (_m, cond: string, main: string, end: string) =>
          `${main[0].toUpperCase()}${main.slice(1).trim()}, though ${cond.trim()}${end}`
      );
    }

    // 3. Break uniform "Small mistakes rarely slip past me, and I like digging into messy data." style double clauses
    if (/^Small mistakes rarely slip past me,\s+and I like digging into messy data\./i.test(out)) {
      out =
        pick === 0
          ? 'Digging into messy data is what I enjoy most, mostly because spotting tiny errors early comes naturally to me.'
          : pick === 1
            ? 'I enjoy untangling messy data. Catching tiny mistakes early usually comes with that.'
            : 'Because I like working through messy datasets, small errors rarely get past me.';
    }

    // 4. Vary "Following strict rubrics and QA checklists comes naturally to me."
    if (/^Following strict rubrics and QA checklists comes naturally to me\./i.test(out)) {
      out =
        pick === 0
          ? "I'm used to working inside tight rubrics and QA checklists."
          : pick === 1
            ? 'Clear rubrics and QA checks are already part of how I work.'
            : 'Working off strict QA guidelines is normal for me.';
    }

    // 5. Vary "Tools I use day to day include..."
    if (/^Tools I use day to day include\s+/i.test(out)) {
      out = out.replace(
        /^Tools I use day to day include\s+/i,
        pick === 0
          ? 'In my regular work, I lean mostly on '
          : pick === 1
            ? 'Most days, my workflow runs on '
            : 'On the technical side, I spend most of my time with '
      );
    }

    // 6. Vary "My main background is in..."
    if (/^My main background is in\s+/i.test(out)) {
      out = out.replace(
        /^My main background is in\s+/i,
        pick === 0
          ? 'Most of my work so far sits in '
          : pick === 1
            ? "I've mostly worked across "
            : 'My experience leans toward '
      );
    }

    // 7. Vary "Right now, most of my curiosity goes toward..."
    if (/^Right now, most of my curiosity goes toward\s+/i.test(out)) {
      out = out.replace(
        /^Right now, most of my curiosity goes toward\s+/i,
        pick === 0
          ? 'Lately, I have been spending more time on '
          : pick === 1
            ? 'These days, a lot of my focus is on '
            : 'Outside of that, my main interest right now is '
      );
    }

    return out;
  });

  return rewritten.join(' ');
}

function applyLexicalPerturbation(
  text: string,
  variantSeed: number,
  removedItems: Array<{ original: string; replacement: string; reason: string }>
): string {
  let out = text;
  let hitIdx = 0;
  for (const rule of LEXICAL_PERTURBATION_RULES) {
    out = out.replace(rule.pattern, (matched) => {
      const choice = rule.variants[(variantSeed + hitIdx) % rule.variants.length];
      hitIdx += 1;
      if (removedItems.length < 8 && matched.trim().toLowerCase() !== choice.trim().toLowerCase()) {
        removedItems.push({
          original: matched.trim(),
          replacement: choice.trim(),
          reason: rule.reason,
        });
      }
      return matchCase(matched.trimStart(), choice);
    });
  }
  return out;
}

function diversifySentenceBurstiness(text: string): string {
  const sentences = splitSentences(text);
  if (sentences.length < 2) return text;

  const adjusted: string[] = [];
  for (let i = 0; i < sentences.length; i++) {
    let s = sentences[i];
    const words = tokenizeWords(s).length;

    // Split overly long uniform multi-clause sentences only at independent clause boundaries (never inside comma lists)
    const clauseSplitRegex = /,\s+(?:while|and\s+(?:I|we|you|they|he|she|it|there|this|that|most|many|the))\s+/i;
    if (words >= 20 && clauseSplitRegex.test(s)) {
      const splitIdx = s.search(clauseSplitRegex);
      if (splitIdx > 24 && splitIdx < s.length - 18) {
        const first = `${s.slice(0, splitIdx).trim()}.`;
        const rest = s
          .slice(splitIdx)
          .replace(/^,\s+(?:and|while)\s+/i, '')
          .trim();
        if (rest.length > 0) {
          adjusted.push(first);
          adjusted.push(rest[0].toUpperCase() + rest.slice(1));
          continue;
        }
      }
    }

    // Merge two consecutive mid-length uniform sentences occasionally to create natural spread
    const prev = adjusted[adjusted.length - 1];
    const safeToLowercaseStarter =
      /^(?:The|This|That|It|They|We|You|He|She|There|Here|Most|Many|Some|Also|Still|Even|In|On|At|For|By|When|If|While|Although|Because|Since|None|All)\b/.test(
        s
      );
    if (
      prev &&
      i % 2 === 1 &&
      Math.abs(words - tokenizeWords(prev).length) <= 2 &&
      words >= 7 &&
      words <= 13 &&
      prev.endsWith('.') &&
      !/[?!]$/.test(prev)
    ) {
      const joinedSecond = safeToLowercaseStarter ? `${s[0].toLowerCase()}${s.slice(1)}` : s;
      adjusted[adjusted.length - 1] = `${prev.slice(0, -1)}, and ${joinedSecond}`;
      continue;
    }

    adjusted.push(s);
  }

  return adjusted.join(' ');
}

/**
 * Deterministic offline / zero-API-key humanizer engine.
 * Strips AI clichés, formal transitions, participial tails, em-dashes, semicolons, and stiff collocations locally.
 */
export function localDeterministicHumanize(
  rawText: string,
  options?: {
    useContractions?: boolean;
    stripAiCliches?: boolean;
    stripFormatting?: boolean;
    deepRestructure?: boolean;
    useAlternatePhrasing?: boolean;
    conciseMode?: boolean;
    variantSeed?: number;
  }
): {
  humanizedText: string;
  removedItems: Array<{ original: string; replacement: string; reason: string }>;
} {
  const stripFormatting = options?.stripFormatting ?? true;
  const stripAiCliches = options?.stripAiCliches ?? true;
  const useContractions = options?.useContractions ?? true;
  const deepRestructure = options?.deepRestructure ?? true;
  const useAlt = options?.useAlternatePhrasing ?? false;
  const variantSeed = options?.variantSeed ?? (useAlt ? 1 : 0);

  const artifactPass = stripFormatting
    ? stripAiArtifacts(rawText)
    : { cleanedText: rawText.trim(), removedCount: 0, notes: [] as string[] };

  let text = applyDeterministicDeAiCleanup(artifactPass.cleanedText);
  const removedItems: Array<{ original: string; replacement: string; reason: string }> =
    artifactPass.notes.map((note) => ({
      original: note,
      replacement: '(removed)',
      reason: 'Copy-paste artifact',
    }));

  if (stripAiCliches) {
    for (const rule of OFFLINE_PHRASE_REWRITES) {
      const chosen = useAlt && rule.alt !== undefined ? rule.alt : rule.replacement;
      text = text.replace(rule.pattern, (matched) => {
        if (removedItems.length < 8) {
          removedItems.push({
            original: matched.trim(),
            replacement: chosen.trim() || '(removed)',
            reason: rule.reason,
          });
        }
        return matchCase(matched.trimStart(), chosen);
      });
    }
  }

  if (deepRestructure) {
    text = breakParticipialAndTemplatePatterns(text);
    for (const rule of GENERAL_HUMAN_REWRITES) {
      const chosen = useAlt && rule.alt !== undefined ? rule.alt : rule.replacement;
      text = text.replace(rule.pattern, (...args) => {
        const matched = args[0] as string;
        let out = chosen;
        for (let g = 1; g < args.length - 2; g++) {
          if (typeof args[g] === 'string') {
            out = out.replace(`$${g}`, args[g]);
          }
        }
        if (removedItems.length < 8 && matched.trim().toLowerCase() !== out.trim().toLowerCase()) {
          removedItems.push({
            original: matched.trim(),
            replacement: out.trim() || '(removed)',
            reason: rule.reason,
          });
        }
        return matchCase(matched.trimStart(), out);
      });
    }
    text = applyLexicalPerturbation(text, variantSeed, removedItems);
  }

  if (useContractions) {
    for (const [pattern, replacement] of CONTRACTION_REWRITES) {
      text = text.replace(pattern, (matched) => matchCase(matched, replacement));
    }
  }

  if (options?.conciseMode) {
    text = text
      .replace(/\b(?:really|very|quite|basically|actually|literally)\s+/gi, '')
      .replace(/\bin order to\b/gi, 'to');
  }

  text = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([.!?])\s*,+/g, '$1')
    .replace(/(^|[.!?]\s+)([a-z])/g, (_m, prefix: string, ch: string) => `${prefix}${ch.toUpperCase()}`)
    .trim();

  if (deepRestructure) {
    text = restructureLongListsAndFragments(text);
    text = invertClausesAndPerturbVoice(text, variantSeed);
    text = applyStarterDrift(text);
    text = diversifySentenceBurstiness(text);
  }

  return {
    humanizedText: text,
    removedItems: removedItems.slice(0, 8),
  };
}

/**
 * 5-pass Stealth humanization loop: evaluates multiple structural & lexical perturbations
 * against our 12-metric AI detector and returns the highest-scoring natural candidate.
 */
export function stealthMultiPassHumanize(
  rawText: string,
  options?: {
    useContractions?: boolean;
    stripAiCliches?: boolean;
    stripFormatting?: boolean;
    deepRestructure?: boolean;
    useAlternatePhrasing?: boolean;
    conciseMode?: boolean;
    maxPasses?: number;
  }
): {
  humanizedText: string;
  removedItems: Array<{ original: string; replacement: string; reason: string }>;
  passesRun: number;
} {
  const maxPasses = Math.max(1, Math.min(5, options?.maxPasses ?? 5));
  const baseSeed = options?.useAlternatePhrasing ? 2 : 0;

  let bestText = '';
  let bestRemoved: Array<{ original: string; replacement: string; reason: string }> = [];
  let bestScore = -9999;

  for (let pass = 0; pass < maxPasses; pass++) {
    const candidate = localDeterministicHumanize(rawText, {
      ...options,
      variantSeed: baseSeed + pass,
    });
    const report = analyzeTextProfile(candidate.humanizedText, rawText);
    const score =
      (report.humanWrittenScore ?? 50) * 1.2 +
      report.originalityScore * 0.7 +
      report.humanCadenceScore * 0.6 +
      Math.min(18, report.sentenceSpread) * 0.8 -
      report.clicheTotalCount * 15;

    if (score > bestScore) {
      bestScore = score;
      bestText = candidate.humanizedText;
      bestRemoved = candidate.removedItems;
    }
  }

  return {
    humanizedText: bestText,
    removedItems: bestRemoved,
    passesRun: maxPasses,
  };
}

/**
 * Generates a full HumanizeResult locally using the built-in zero-key engine.
 */
export function buildFreeHumanizeResult(params: {
  text: string;
  sourceLanguage?: string;
  targetLanguage?: string;
  tone?: string;
  intensity?: 'light' | 'balanced' | 'deep';
  contextBrief?: string;
  stripAiCliches?: boolean;
  stripFormatting?: boolean;
  rephraseVariation?: boolean;
}): HumanizeResult {
  const tone = (params.tone || 'natural') as HumanizeResult['tone'];
  const intensity = params.intensity || 'deep';
  const casualTone = tone !== 'diplomatic' && tone !== 'academic-authentic';
  const localRes = stealthMultiPassHumanize(params.text, {
    useContractions: casualTone,
    stripAiCliches: params.stripAiCliches ?? true,
    stripFormatting: params.stripFormatting ?? true,
    deepRestructure: intensity !== 'light',
    useAlternatePhrasing: params.rephraseVariation ?? false,
    conciseMode: tone === 'concise',
    maxPasses: intensity === 'deep' ? 5 : intensity === 'balanced' ? 3 : 1,
  });

  const sentences = splitSentences(localRes.humanizedText);
  const firstSentence = sentences[0] || localRes.humanizedText;
  const altOpenings: string[] = [];
  if (firstSentence) {
    const plainOpener = firstSentence.replace(/^(?:Look|Honestly|Quick note|In short),\s*/i, '');
    altOpenings.push(
      tone === 'diplomatic' || tone === 'academic-authentic'
        ? `To put this plainly, ${plainOpener[0]?.toLowerCase() ?? ''}${plainOpener.slice(1)}`
        : `Honestly, ${plainOpener[0]?.toLowerCase() ?? ''}${plainOpener.slice(1)}`
    );
    if (sentences.length > 1) {
      altOpenings.push(sentences[1]);
    }
  }

  return {
    id: `vh_free_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    sourceText: params.text,
    humanizedText: localRes.humanizedText,
    sourceLanguage: params.sourceLanguage || 'Auto-detect',
    detectedLanguage: params.sourceLanguage && params.sourceLanguage !== 'Auto-detect' ? params.sourceLanguage : 'English',
    targetLanguage: params.targetLanguage || 'English',
    tone,
    intensity,
    contextBrief: params.contextBrief || '',
    passesUsed: localRes.passesRun,
    modeUsed: 'local-fallback',
    modelUsed: 'stealth-5pass-zero-key',
    removedUnwanted: localRes.removedItems,
    culturalNotes: [
      'Processed with the built-in zero-key Humanizer Engine (zero API keys, zero usage limits).',
      'Stripped LLM transitions, participial clauses, and uniform sentence pacing.',
    ],
    toneAlignment: `${tone.replace('-', ' ')} · zero-key free engine`,
    alternativeOpenings: altOpenings.slice(0, 2),
    sourceReport: analyzeTextProfile(params.text),
    outputReport: analyzeTextProfile(localRes.humanizedText, params.text),
  };
}

/**
 * Generates 3 free sentence alternatives locally for Pinpoint AI without any API key.
 */
export function generateFreeSentenceAlternatives(
  sentence: string
): Array<{ style: string; text: string }> {
  const plain = localDeterministicHumanize(sentence, {
    useContractions: true,
    deepRestructure: true,
    useAlternatePhrasing: false,
  }).humanizedText;

  const alt = localDeterministicHumanize(sentence, {
    useContractions: true,
    deepRestructure: true,
    useAlternatePhrasing: true,
  }).humanizedText;

  const concise = localDeterministicHumanize(sentence, {
    useContractions: true,
    deepRestructure: true,
    conciseMode: true,
  }).humanizedText;

  const candidates = [
    { style: 'Plain & direct', text: plain },
    { style: 'Conversational', text: alt !== plain ? alt : `Simply put, ${plain[0]?.toLowerCase() ?? ''}${plain.slice(1)}` },
    {
      style: 'Short & punchy',
      text:
        concise !== plain
          ? concise
          : plain.replace(/,\s+(?:which|and|while)\s+[^.!?]+([.!?]?)$/i, '$1'),
    },
  ];

  const seen = new Set<string>();
  return candidates.filter((item) => {
    const clean = item.text.trim();
    if (!clean || seen.has(clean.toLowerCase())) return false;
    seen.add(clean.toLowerCase());
    return true;
  });
}

/**
 * Free zero-key local phrase re-humanizer for the Originality Inspector tab.
 */
export function rehumanizeFlaggedFree(text: string, referenceSource?: string): {
  refinedText: string;
  summary: string;
  report: LinguisticReport;
} {
  const pass1 = localDeterministicHumanize(text, {
    useContractions: true,
    deepRestructure: true,
    useAlternatePhrasing: true,
    conciseMode: false,
  });

  // Break any remaining 3-gram overlap by swapping common phrasing anchors
  let refined = pass1.humanizedText
    .replace(/\bimportant to note\b/gi, 'worth keeping in mind')
    .replace(/\bfor any inconvenience\b/gi, 'for the hassle')
    .replace(/\bcan help you\b/gi, 'lets you')
    .replace(/\bmake sure that\b/gi, 'check that')
    .replace(/\bas soon as possible\b/gi, 'right away');

  refined = diversifySentenceBurstiness(refined);

  return {
    refinedText: refined,
    summary: 'Rewrote flagged phrases and varied sentence structure using the free built-in engine.',
    report: analyzeTextProfile(refined, referenceSource || undefined),
  };
}

/**
 * Free zero-key Reply Coach & Conversation assistant fallback.
 */
export function generateFreeChatTurn(params: {
  lastUserMessage: string;
  mode: 'converse' | 'reply-coach';
  targetLanguage: string;
  tone: string;
}): {
  id: string;
  role: 'assistant';
  content: string;
  timestamp: string;
  culturalInsight: string;
  empathyCue: string;
  suggestedFollowUps: string[];
  report: LinguisticReport;
} {
  const cleaned = localDeterministicHumanize(params.lastUserMessage, {
    useContractions: params.tone !== 'diplomatic' && params.tone !== 'academic-authentic',
    deepRestructure: true,
    useAlternatePhrasing: true,
  }).humanizedText;

  const content =
    params.mode === 'reply-coach'
      ? `Here is a cleaner, more natural version:\n\n${cleaned}`
      : `Got it. Here is a natural way to put that:\n\n${cleaned}`;

  return {
    id: `turn_free_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    role: 'assistant',
    content,
    timestamp: new Date().toISOString(),
    culturalInsight: `Cleaned and softened with the built-in free engine (${params.targetLanguage}). Add an optional Gemini key or local Ollama only if you want live cross-language translation.`,
    empathyCue: 'Zero-key natural polish',
    suggestedFollowUps: ['Make it shorter', 'Keep it casual', 'Remove filler words'],
    report: analyzeTextProfile(cleaned, params.lastUserMessage),
  };
}
