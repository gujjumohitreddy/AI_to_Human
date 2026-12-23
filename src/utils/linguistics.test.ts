import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeSentenceRisks,
  analyzeTextProfile,
  applyDeterministicDeAiCleanup,
  buildFreeHumanizeResult,
  computeBurstiness,
  computeLexicalDiversity,
  computeNgramOverlap,
  computeWordDiff,
  detectAiCliches,
  filterHistoryEntries,
  formatSessionMarkdown,
  generateFreeChatTurn,
  generateFreeSentenceAlternatives,
  localDeterministicHumanize,
  normalizeHumanPunctuation,
  rehumanizeFlaggedFree,
  splitSentences,
  stripAiArtifacts,
  tokenizeWords,
} from './linguistics';
import type { HumanizeResult } from '../types';

test('stripAiArtifacts removes AI preambles, sign-offs, markdown bolding, and invisible watermarks', () => {
  const raw =
    "Certainly! Here's a polished version for you:\n\n### Summary\nIn today's **fast-paced** world\u200B, teams work\uFEFF remotely.\n\nLet me know if you'd like any adjustments!";
  const res = stripAiArtifacts(raw);
  assert.equal(res.cleanedText, "Summary\nIn today's fast-paced world, teams work remotely.");
  assert.ok(res.removedCount >= 5);
  assert.ok(res.notes.length >= 3);
});

test('normalizeHumanPunctuation and applyDeterministicDeAiCleanup strip em-dashes and wordy boilerplate', () => {
  const aiPunct = 'We missed the truck—and that’s on us. “Sorry,” he said.';
  assert.equal(normalizeHumanPunctuation(aiPunct), 'We missed the truck, and that\'s on us. "Sorry," he said.');

  const cleaned = applyDeterministicDeAiCleanup(
    'In order to utilize a wide range of tools—due to the fact that teams moved—we started early.'
  );
  assert.equal(cleaned, 'To use many different tools, because teams moved, we started early.');

  const riskyReport = analyzeTextProfile(
    "Remote work isn't a perk anymore. Software only goes so far—please reach out to support."
  );
  assert.equal(riskyReport.emDashCount, 1);
  assert.ok(riskyReport.clicheTotalCount >= 3);

  const sentenceRisks = analyzeSentenceRisks(
    "Remote work isn't a perk anymore. I grabbed coffee before checking my inbox."
  );
  assert.equal(sentenceRisks.length, 2);
  assert.equal(sentenceRisks[0].risk, 'high');
  assert.equal(sentenceRisks[1].risk, 'low');
});

test('tokenizeWords supports multilingual Latin, Spanish accents, Japanese, and Arabic scripts', () => {
  assert.deepEqual(tokenizeWords("Hello, world! Don't stop."), ['hello', 'world', "don't", 'stop']);
  assert.deepEqual(tokenizeWords('¡Hola, corazón!'), ['hola', 'corazón']);
  const jpTokens = tokenizeWords('こんにちは世界');
  assert.equal(jpTokens.length, 7);
  const arTokens = tokenizeWords('مرحبا بالعالم');
  assert.equal(arTokens.length, 2);
});

test('splitSentences handles Western and CJK punctuation cleanly', () => {
  assert.equal(splitSentences('First thought. Second thought! Is this third?').length, 3);
  assert.equal(splitSentences('今日は良い天気です。散歩に行きましょう！').length, 2);
});

test('detectAiCliches identifies synthetic AI phrasing and counts occurrences', () => {
  const robotic =
    "In today's fast-paced world, it is important to note that we must delve into the rich tapestry of communication. Moreover, please do not hesitate to utilize our seamless platform.";
  const matches = detectAiCliches(robotic);
  const phrases = matches.map((m) => m.phrase);

  assert.ok(phrases.includes("in today's fast-paced world"));
  assert.ok(phrases.includes('it is important to note'));
  assert.ok(phrases.includes('delve into'));
  assert.ok(phrases.includes('tapestry'));
  assert.ok(phrases.includes('seamless'));
  assert.ok(matches.length >= 6);
});

test('computeNgramOverlap returns 0% originality on identical text and 100% on fully rewritten prose', () => {
  const source =
    'We deeply apologize for any inconvenience caused by the unexpected delay in delivering your quarterly shipment.';
  const identical = computeNgramOverlap(source, source, 3);
  assert.equal(identical.overlapPercent, 100);
  assert.equal(identical.originalityScore, 0);
  assert.ok(identical.sharedPhrases.length > 0);

  const rewritten =
    "I'm really sorry this shipment didn't reach you on time. I know your team was counting on it this week, and I'm tracking the courier myself to get it to your door by Thursday.";
  const fresh = computeNgramOverlap(source, rewritten, 3);
  assert.equal(fresh.overlapPercent, 0);
  assert.equal(fresh.originalityScore, 100);
  assert.equal(fresh.sharedPhrases.length, 0);
});

test('computeBurstiness rewards varied human sentence cadence over uniform robotic rhythm', () => {
  const uniform =
    'This tool processes language quickly and reliably. Every team needs clear and direct communication. Modern workflows demand steady and consistent results. Good messages always build trust with readers.';
  const varied =
    'Wait—did that sound right? Probably not. When you write to someone who has had a rough week, the worst thing you can send is a stiff wall of corporate filler that reads like it rolled off an assembly line. Keep it real. Say what you actually mean.';

  const uniformRes = computeBurstiness(uniform);
  const variedRes = computeBurstiness(varied);

  assert.ok(
    variedRes.burstinessScore > uniformRes.burstinessScore,
    `Expected varied (${variedRes.burstinessScore}) > uniform (${uniformRes.burstinessScore})`
  );
  assert.equal(variedRes.burstinessLabel, 'Natural rhythm');
});

test('analyzeTextProfile computes realistic improvement between robotic AI draft and human rewrite', () => {
  const aiDraft =
    "In today's fast-paced world, it is important to note that we deeply apologize for any inconvenience. Moreover, we strive to foster a sense of seamless collaboration as we navigate the complexities of your request.";
  const humanRewrite =
    "I'm genuinely sorry we dropped the ball here. You shouldn't have to chase us for an update. I've already looped in our ops lead, and we'll send you a concrete timeline before lunch today.";

  const srcReport = analyzeTextProfile(aiDraft);
  const outReport = analyzeTextProfile(humanRewrite, aiDraft);

  assert.ok(srcReport.clicheTotalCount >= 4);
  assert.equal(outReport.clicheTotalCount, 0);
  assert.equal(outReport.originalityScore, 100);
  assert.ok(outReport.humanCadenceScore > srcReport.humanCadenceScore);
  assert.ok(computeLexicalDiversity(humanRewrite) > 40);
});

test('computeWordDiff highlights removed, added, and preserved segments accurately', () => {
  const diff = computeWordDiff('We deeply apologize for the delay', 'I am sorry for the delay');
  const types = diff.map((d) => d.type);
  assert.ok(types.includes('removed'));
  assert.ok(types.includes('added'));
  assert.ok(types.includes('equal'));
  const equalPart = diff.find((d) => d.type === 'equal');
  assert.equal(equalPart?.value, 'for the delay');
});

test('filterHistoryEntries and formatSessionMarkdown handle search, language filtering, and markdown export', () => {
  const sampleReport = analyzeTextProfile('I am really sorry we missed the deadline today.');
  const entries: HumanizeResult[] = [
    {
      id: '1',
      timestamp: '2026-12-06T12:00:00.000Z',
      sourceText: 'We apologize for the delay.',
      humanizedText: 'Lo siento mucho por el retraso.',
      sourceLanguage: 'Auto-detect',
      detectedLanguage: 'English',
      targetLanguage: 'Spanish',
      tone: 'warm-empathetic',
      intensity: 'deep',
      contextBrief: 'Client follow-up in Madrid',
      culturalNotes: ['Used direct personal phrasing instead of stiff passive voice.'],
      toneAlignment: 'Warm and accountable',
      alternativeOpenings: ['Siento de verdad la espera.'],
      sourceReport: sampleReport,
      outputReport: sampleReport,
    },
    {
      id: '2',
      timestamp: '2026-12-06T13:00:00.000Z',
      sourceText: 'Thank you for your feedback.',
      humanizedText: 'Merci beaucoup pour votre retour.',
      sourceLanguage: 'Auto-detect',
      detectedLanguage: 'English',
      targetLanguage: 'French',
      tone: 'diplomatic',
      intensity: 'balanced',
      contextBrief: 'Partner review in Lyon',
      culturalNotes: ['Maintained respectful vous register.'],
      toneAlignment: 'Polite and appreciative',
      alternativeOpenings: ['Je vous remercie sincèrement.'],
      sourceReport: sampleReport,
      outputReport: sampleReport,
    },
  ];

  assert.equal(filterHistoryEntries(entries, '', 'all').length, 2);
  assert.equal(filterHistoryEntries(entries, '', 'Spanish').length, 1);
  assert.equal(filterHistoryEntries(entries, 'lyon', 'all').length, 1);
  assert.equal(filterHistoryEntries(entries, 'nonexistent', 'all').length, 0);

  const md = formatSessionMarkdown(entries[0]);
  assert.ok(md.includes('# VerbaHuman Export'));
  assert.ok(md.includes('Lo siento mucho por el retraso.'));
  assert.ok(md.includes('Client follow-up in Madrid'));
});

test('analyzeTextProfile flags participial tails and uncontracted stiffness, and localDeterministicHumanize cleans them', () => {
  const stiffAi =
    "In today's fast-paced world, teams do not share updates clearly, making it harder to ship. Moreover, it is important to note that we cannot ignore feedback, ensuring better trust.";
  const report = analyzeTextProfile(stiffAi);
  assert.ok((report.participialTailCount ?? 0) >= 2);
  assert.ok((report.aiLikelihoodScore ?? 0) >= 55);
  assert.equal(report.aiRiskLevel, 'high');

  const cleaned = localDeterministicHumanize(stiffAi, { useContractions: true });
  assert.ok(!cleaned.humanizedText.toLowerCase().includes("fast-paced world"));
  assert.ok(!cleaned.humanizedText.toLowerCase().includes("moreover"));
  assert.ok(cleaned.humanizedText.includes("don't") || cleaned.humanizedText.includes("can't"));
  assert.ok(cleaned.removedItems.length >= 2);
});

test('obvious AI copy is materially rewritten instead of being paraphrased in place', () => {
  const aiText =
    'In conclusion, it is important to note that artificial intelligence offers a comprehensive and transformative solution. Moreover, it serves as a pivotal tool that can unlock the power of innovation, ensuring robust outcomes.';

  const result = buildFreeHumanizeResult({
    text: aiText,
    tone: 'natural',
    intensity: 'deep',
  });

  assert.ok(result.humanizedText.length > 10);
  assert.ok(!/in conclusion|it is important to note|moreover|comprehensive|pivotal|unlock the power|robust/i.test(result.humanizedText));
  assert.ok(result.outputReport.clicheTotalCount <= 1);
  assert.ok(result.outputReport.originalityScore >= 55);

  const assistantBoilerplate =
    'As an AI language model, I can help you understand this topic. I am designed to provide accurate and comprehensive information. Please let me know if you have any questions.';

  const assistantResult = buildFreeHumanizeResult({
    text: assistantBoilerplate,
    tone: 'natural',
    intensity: 'deep',
  });

  assert.ok(!/as an ai language model|i am designed to|please let me know|comprehensive/i.test(assistantResult.humanizedText));
  assert.ok(assistantResult.humanizedText.length > 30);
});

test('zero-key free engine supports Studio, Pinpoint alternatives, Originality, and Chat without API keys', () => {
  const aiText =
    "In today's fast-paced world, it is important to note that teams utilize digital tools, making collaboration easier. Moreover, we cannot ignore trust.";
  const studio = buildFreeHumanizeResult({ text: aiText, tone: 'natural', intensity: 'deep' });
  assert.equal(studio.modeUsed, 'local-fallback');
  assert.ok(studio.humanizedText.length > 10);
  assert.equal(studio.outputReport.clicheTotalCount, 0);

  const alts = generateFreeSentenceAlternatives(
    'Moreover, it is essential to utilize clear communication, ensuring better alignment.'
  );
  assert.ok(alts.length >= 2);

  const refined = rehumanizeFlaggedFree(aiText, aiText);
  assert.ok(refined.refinedText.length > 10);

  const chat = generateFreeChatTurn({
    lastUserMessage: 'In conclusion, we deeply apologize for any inconvenience.',
    mode: 'reply-coach',
    targetLanguage: 'English',
    tone: 'warm-empathetic',
  });
  assert.equal(chat.role, 'assistant');
  assert.ok(chat.content.toLowerCase().includes('sorry'));
});

test('zero-key free engine deeply paraphrases general non-cliche AI prose while preserving proper nouns', () => {
  const sample =
    'Response A takes this easily. Response B invents its geology from scratch, claiming Olympus Mons rose where two massive tectonic plates collided (an impossible feat on a world that has never possessed active plate tectonics). The giant is actually a shield volcano built much like the Hawaiian chain, feeding off a stationary mantle hotspot until basalt piled 21 kilometers high. Even worse is the eruption history. It claims researchers clocked five separate Volcanic Explosivity Index (VEI) 8 super-eruptions over the past century. Pure fiction. Olympus Mons never exploded in catastrophic blasts; runny basaltic lava simply oozed across quiet millennia until the volcanic engine died tens of millions of years ago, well before humans existed to observe it.';

  const res = buildFreeHumanizeResult({ text: sample, tone: 'natural', intensity: 'deep' });
  assert.ok(res.outputReport.originalityScore >= 70, `Expected originality >= 70, got ${res.outputReport.originalityScore}`);
  assert.ok(res.humanizedText.includes('Olympus Mons'), 'Proper noun capitalization should remain intact');
  assert.ok(!res.humanizedText.includes(';'), 'Semicolons should be broken into natural sentences');
  assert.ok(!res.humanizedText.includes('Pure fiction.'), 'Dramatic fragment should be softened');
  assert.ok(res.humanizedText.includes('21 kilometers'), 'Factual numbers should remain intact');
});

test('zero-key free engine strips pasted PDF filenames and rewrites AI resume/bio boilerplate', () => {
  const cvSample =
    "particularly in Biology, Basic Medical Science, and Diagnostics and Laboratory domains. My technical skills include Python, NLP, Excel, Google Sheets, web research, information verification, and QA/QC. Mohit_Reddy_RSI_Dataset_Expert_CV (1).pdf I'm detail-oriented, analytical. Comfortable working with structured guidelines and quality standards. I'm particularly interested in AI, machine learning, generative AI, AI evaluation, and I'm looking to continue building my expertise in these areas.";

  const res = buildFreeHumanizeResult({ text: cvSample, tone: 'natural', intensity: 'deep' });
  assert.ok(!res.humanizedText.includes('.pdf'), 'Pasted PDF filename should be removed');
  assert.ok(!res.humanizedText.includes('detail-oriented'), 'CV buzzword should be replaced');
  assert.ok(!res.humanizedText.toLowerCase().includes('my technical skills include'), 'CV template opener should be rewritten');
  assert.ok(!res.humanizedText.includes('as well as I '), 'List breaker must not rewrite clause conjunctions');
  assert.ok(!res.humanizedText.includes('Excel. Google'), 'Sentence splitter must not split inside comma lists');
  assert.ok(res.outputReport.originalityScore >= 55, `Expected originality >= 55, got ${res.outputReport.originalityScore}`);
  assert.ok((res.outputReport.humanWrittenScore ?? 0) >= 70);
});
