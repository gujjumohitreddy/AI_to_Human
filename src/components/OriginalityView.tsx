import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { LANGUAGES } from '../data/presets';
import { analyzeTextProfile, rehumanizeFlaggedFree } from '../utils/linguistics';
import { getStoredGeminiKey, isStaticClientOnlyHost, postJson } from '../utils/apiClient';
import { AiScoreGauge } from './AiScoreGauge';

interface OriginalityViewProps {
  referenceText: string;
  onReferenceTextChange: (value: string) => void;
  candidateText: string;
  onCandidateTextChange: (value: string) => void;
  targetLanguage: string;
  onTargetLanguageChange: (value: string) => void;
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function OriginalityView({
  referenceText,
  onReferenceTextChange,
  candidateText,
  onCandidateTextChange,
  targetLanguage,
  onTargetLanguageChange,
}: OriginalityViewProps) {
  const [isRefining, setIsRefining] = useState(false);
  const [refineNote, setRefineNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sourceReport = useMemo(() => analyzeTextProfile(referenceText), [referenceText]);
  const candidateReport = useMemo(
    () => analyzeTextProfile(candidateText, referenceText),
    [candidateText, referenceText]
  );

  const flaggedList = useMemo(() => {
    const items = [
      ...candidateReport.sharedPhrases,
      ...candidateReport.cliches.map((c) => c.phrase),
    ];
    return Array.from(new Set(items)).filter((s) => s.trim().length > 0);
  }, [candidateReport]);

  const highlightedSegments = useMemo(() => {
    if (!candidateText.trim() || flaggedList.length === 0) {
      return [{ text: candidateText, highlighted: false }];
    }
    const sorted = [...flaggedList].sort((a, b) => b.length - a.length);
    const regex = new RegExp(`(${sorted.map(escapeRegex).join('|')})`, 'gi');
    const parts = candidateText.split(regex);
    return parts.map((part) => ({
      text: part,
      highlighted: sorted.some((term) => term.toLowerCase() === part.toLowerCase()),
    }));
  }, [candidateText, flaggedList]);

  async function handleRehumanizeFlagged() {
    if (!candidateText.trim()) {
      setErrorMsg('Enter candidate text to refine originality.');
      return;
    }

    setIsRefining(true);
    setErrorMsg(null);
    setRefineNote(null);

    try {
      if (isStaticClientOnlyHost() && !getStoredGeminiKey()) {
        const freeRefined = rehumanizeFlaggedFree(candidateText, referenceText);
        onCandidateTextChange(freeRefined.refinedText);
        setRefineNote(freeRefined.summary);
        return;
      }

      const data = await postJson<{
        refinedText?: string;
        summary?: string;
      }>('/api/rehumanize-phrases', {
        text: candidateText,
        referenceSource: referenceText,
        flaggedPhrases: flaggedList,
        targetLanguage,
      });
      if (!data.refinedText) {
        throw new Error('Could not refine flagged phrases right now.');
      }

      onCandidateTextChange(data.refinedText);
      setRefineNote(data.summary || 'Rewrote overlapping phrases for fresh human cadence.');
    } catch {
      const freeRefined = rehumanizeFlaggedFree(candidateText, referenceText);
      onCandidateTextChange(freeRefined.refinedText);
      setRefineNote(freeRefined.summary);
    } finally {
      setIsRefining(false);
    }
  }

  const maxSentenceWords = Math.max(
    10,
    ...sourceReport.sentenceLengths,
    ...candidateReport.sentenceLengths
  );

  const originalityStatus =
    candidateReport.wordCount === 0
      ? { label: 'Awaiting candidate text', toneClass: 'text-[#64748B]' }
      : candidateReport.originalityScore >= 98
      ? { label: 'Passes strict originality check', toneClass: 'text-[#15803D]' }
      : candidateReport.originalityScore >= 85
      ? { label: 'Minor phrase overlap found', toneClass: 'text-[#B45309]' }
      : { label: 'High overlap — rewrite recommended', toneClass: 'text-[#B91C1C]' };

  return (
    <section className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
            Originality &amp; human-cadence audit
          </h1>
          <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed">
            Inspect exact 3-gram phrase overlap against a source draft, measure sentence-length burstiness, and strip robotic AI markers in one pass.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="audit-lang-select" className="text-xs font-medium text-[#475569]">
            Refinement language
          </label>
          <select
            id="audit-lang-select"
            value={targetLanguage}
            onChange={(e) => onTargetLanguageChange(e.target.value)}
            className="h-10 px-3 text-sm text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.name}>
                {lang.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRehumanizeFlagged}
            disabled={isRefining || !candidateText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${isRefining ? 'animate-spin' : ''}`} aria-hidden="true" />
            {isRefining ? 'Refining…' : 'Re-humanize Flagged Phrases'}
          </button>
        </div>
      </div>

      {/* Live Metrics Band */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[#E2E8F0]">
        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Originality score</p>
          <p
            data-testid="audit-originality-score"
            className="font-mono text-2xl font-semibold tabular-nums text-[#0F172A]"
          >
            {candidateReport.originalityScore.toFixed(2)}%
          </p>
          <p className={`text-xs font-medium ${originalityStatus.toneClass}`}>
            {originalityStatus.label}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">3-gram overlap</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {candidateReport.overlapPercent.toFixed(2)}%
          </p>
          <p className="text-xs text-[#475569]">
            {candidateReport.sharedPhrases.length}{' '}
            {candidateReport.sharedPhrases.length === 1 ? 'shared sequence' : 'shared sequences'}
          </p>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">Sentence burstiness</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {candidateReport.burstinessScore}
            <span className="text-sm font-normal text-[#64748B]">/100</span>
          </p>
          <p className="text-xs text-[#475569]">{candidateReport.burstinessLabel}</p>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <p className="text-xs font-medium text-[#64748B]">AI detection risk</p>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
            {candidateReport.aiLikelihoodScore ?? 0}%
            <span className="text-xs font-normal text-[#64748B]"> AI</span>
          </p>
          <p className="text-xs text-[#475569]">
            {candidateReport.humanWrittenScore ?? 100}% human-written · {candidateReport.clicheTotalCount} flags
          </p>
        </div>
      </div>

      {refineNote && (
        <div className="p-3.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-sm text-[#166534]">
          {refineNote}
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-sm text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      {/* Editable Source vs Candidate Comparison */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-y lg:divide-y-0 divide-[#E2E8F0]">
        <div className="flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#FAFBFD] flex items-center justify-between gap-3">
            <label htmlFor="audit-reference-input" className="text-sm font-semibold text-[#0F172A]">
              Reference Source Text
            </label>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {sourceReport.wordCount} words · {sourceReport.sentenceCount} sentences
            </span>
          </div>
          <textarea
            id="audit-reference-input"
            rows={7}
            value={referenceText}
            onChange={(e) => onReferenceTextChange(e.target.value)}
            placeholder="Paste original AI draft or reference passage to measure verbatim overlap..."
            className="w-full flex-1 p-5 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] resize-none focus:outline-none"
          />
        </div>

        <div className="flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#FAFBFD] flex items-center justify-between gap-3">
            <label htmlFor="audit-candidate-input" className="text-sm font-semibold text-[#0F172A]">
              Candidate Humanized Text
            </label>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {candidateReport.wordCount} words · {candidateReport.sentenceCount} sentences
            </span>
          </div>
          <textarea
            id="audit-candidate-input"
            rows={7}
            value={candidateText}
            onChange={(e) => onCandidateTextChange(e.target.value)}
            placeholder="Paste your humanized prose here to audit originality and human rhythm..."
            className="w-full flex-1 p-5 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] resize-none focus:outline-none"
          />
        </div>
      </div>

      {/* Diagnostic Inspector: Highlighted Text + Sentence Rhythm Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Highlighted Match & Cliché Inspector */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[#0F172A] font-sans">
              Overlap &amp; AI-pattern highlight map
            </h2>
            <span className="text-xs text-[#64748B] font-mono tabular-nums">
              {flaggedList.length} flagged {flaggedList.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {candidateText.trim() ? (
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm leading-[1.75] text-[#0F172A] whitespace-pre-wrap">
              {highlightedSegments.map((seg, idx) =>
                seg.highlighted ? (
                  <mark
                    key={idx}
                    className="bg-[#FEF3C7] text-[#92400E] px-1 rounded-xs underline decoration-[#D97706]"
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )}
            </div>
          ) : (
            <p className="text-sm text-[#64748B]">
              Enter candidate prose above to highlight any overlapping 3-gram phrases or AI clichés.
            </p>
          )}

          {candidateReport.cliches.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[#F1F5F9]">
              <h3 className="text-xs font-semibold text-[#0F172A] font-sans">Detected robotic markers</h3>
              <ul className="space-y-1.5 text-xs text-[#475569]">
                {candidateReport.cliches.map((item) => (
                  <li key={item.phrase} className="flex items-center justify-between gap-2">
                    <span>
                      <span className="font-mono text-[#B45309]">“{item.phrase}”</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.reason}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#64748B]">×{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Sentence Rhythm Burstiness Visualizer + Semicircular AI Gauge */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-5">
          <AiScoreGauge
            humanWrittenScore={
              candidateReport.humanWrittenScore ??
              Math.max(1, 100 - (candidateReport.aiLikelihoodScore ?? 12))
            }
            resemblesAiScore={
              candidateReport.resemblesAiScore ?? candidateReport.aiLikelihoodScore ?? 8
            }
            overlapPercent={candidateReport.overlapPercent}
            cadenceScore={candidateReport.humanCadenceScore}
            sentenceSpread={candidateReport.sentenceSpread ?? 0}
            flagCount={candidateReport.structuralTells?.length ?? 0}
            modeLabel="Live AI & Plagiarism Scan"
          />

          <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#0F172A] font-sans">
                Sentence-length rhythm (burstiness)
              </h2>
              <span className="text-xs text-[#64748B]">
                Natural writing mixes short &amp; long lines
              </span>
            </div>

            {candidateReport.sentenceLengths.length > 0 ? (
              <div className="space-y-2.5" data-testid="sentence-rhythm-bars">
                {candidateReport.sentenceLengths.slice(0, 10).map((wordLen, idx) => {
                  const widthPct = Math.max(8, Math.round((wordLen / maxSentenceWords) * 100));
                  return (
                    <div key={idx} className="grid grid-cols-[56px_1fr_56px] items-center gap-3 text-xs">
                      <span className="font-mono tabular-nums text-[#64748B]">Sent {idx + 1}</span>
                      <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#059669] rounded-full transition-all duration-200"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="font-mono tabular-nums text-right text-[#334155]">
                        {wordLen} w
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-[#64748B]">
                Sentence rhythm bars will populate as soon as candidate prose is entered.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
