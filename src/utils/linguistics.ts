import type {
  ClicheMatch,
  DiffToken,
  HumanizeResult,
  LinguisticReport,
  SentenceRiskReport,
} from '../types';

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
      /^(?:Moreover|Furthermore|Additionally|However|Therefore|Consequently|Ultimately|In conclusion|Overall|In summary)\b/i.test(
        sentence
      )
    ) {
      reasons.push('Formulaic AI transition opener');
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
  if (sentenceCount >= 3 && sentenceSpread < 7) {
    structuralTells.push('Uniform sentence lengths (low burstiness)');
  }
  if (clicheTotalCount > 0) {
    structuralTells.push(
      `${clicheTotalCount} high-frequency LLM ${clicheTotalCount === 1 ? 'phrase' : 'phrases'}`
    );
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
