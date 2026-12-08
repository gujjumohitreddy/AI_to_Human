import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardPaste,
  Copy,
  Crosshair,
  Download,
  Eraser,
  GitCompareArrows,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { LANGUAGES, QUICK_REWRITE_MODES, SAMPLE_DRAFTS } from '../data/presets';
import { AiScoreGauge } from './AiScoreGauge';
import type {
  CleanupOptions,
  HumanizeIntensity,
  HumanizeResult,
  SampleDraft,
  SentenceRiskReport,
  ToneProfileId,
} from '../types';
import {
  analyzeSentenceRisks,
  analyzeTextProfile,
  buildFreeHumanizeResult,
  computeWordDiff,
  formatSessionMarkdown,
  generateFreeSentenceAlternatives,
  stripAiArtifacts,
} from '../utils/linguistics';
import { runBrowserNeuralHumanize } from '../utils/browserAi';
import { ApiClientError, getStoredGeminiKey, isStaticClientOnlyHost, postJson } from '../utils/apiClient';

interface StudioViewProps {
  sourceText: string;
  onSourceTextChange: (value: string) => void;
  sourceLanguage: string;
  onSourceLanguageChange: (value: string) => void;
  targetLanguage: string;
  onTargetLanguageChange: (value: string) => void;
  tone: ToneProfileId;
  onToneChange: (value: ToneProfileId) => void;
  intensity: HumanizeIntensity;
  onIntensityChange: (value: HumanizeIntensity) => void;
  contextBrief: string;
  onContextBriefChange: (value: string) => void;
  activeResult: HumanizeResult | null;
  onResultChange: (result: HumanizeResult | null) => void;
  onSaveToHistory: (result: HumanizeResult) => void;
  onOpenInOriginality: (source: string, output: string, lang: string) => void;
  onRefineInChat: (text: string, lang: string, tone: ToneProfileId, context: string) => void;
  onOpenSettings?: () => void;
}

const INTENSITIES: Array<{ id: HumanizeIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'deep', label: 'Deep' },
];

export function StudioView({
  sourceText,
  onSourceTextChange,
  sourceLanguage,
  onSourceLanguageChange,
  targetLanguage,
  onTargetLanguageChange,
  tone,
  onToneChange,
  intensity,
  onIntensityChange,
  contextBrief,
  onContextBriefChange,
  activeResult,
  onResultChange,
  onSaveToHistory,
  onOpenInOriginality,
  onRefineInChat,
  onOpenSettings,
}: StudioViewProps) {
  const [cleanup, setCleanup] = useState<CleanupOptions>({
    stripAiCliches: true,
    removeFiller: true,
    fixGrammar: true,
    stripFormatting: true,
  });
  const [showContextInput, setShowContextInput] = useState(Boolean(contextBrief));
  const [isLoading, setIsLoading] = useState(false);
  const [neuralProgress, setNeuralProgress] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [quickCleanFeedback, setQuickCleanFeedback] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [showPinpoint, setShowPinpoint] = useState(false);
  const [selectedSentence, setSelectedSentence] = useState<SentenceRiskReport | null>(null);
  const [sentenceAlts, setSentenceAlts] = useState<Array<{ style: string; text: string }>>([]);
  const [altsLoading, setAltsLoading] = useState(false);
  const [altsError, setAltsError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content.trim()) {
        onSourceTextChange(content.trim());
        onResultChange(null);
        setValidationMsg(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  const liveSourceReport = useMemo(() => analyzeTextProfile(sourceText), [sourceText]);
  const liveArtifacts = useMemo(() => stripAiArtifacts(sourceText), [sourceText]);

  const sentenceRisks = useMemo(() => {
    if (!activeResult) return [];
    return analyzeSentenceRisks(activeResult.humanizedText, activeResult.sourceText);
  }, [activeResult]);

  const flaggedSentenceCount = useMemo(
    () => sentenceRisks.filter((s) => s.risk !== 'low').length,
    [sentenceRisks]
  );

  const diffTokens = useMemo(() => {
    if (!showDiff || !activeResult) return [];
    const cleanedSrc = stripAiArtifacts(activeResult.sourceText).cleanedText;
    return computeWordDiff(cleanedSrc, activeResult.humanizedText);
  }, [showDiff, activeResult]);

  async function runHumanize(options?: {
    rephraseVariation?: boolean;
    overrideText?: string;
    allowLocalFallback?: boolean;
    useBrowserNeural?: boolean;
  }) {
    const trimmed = (options?.overrideText ?? sourceText).trim();
    if (!trimmed) {
      setValidationMsg('Paste or type your AI text on the left first.');
      textareaRef.current?.focus();
      return;
    }

    setValidationMsg(null);
    setErrorMsg(null);
    setErrorCode(null);
    setQuickCleanFeedback(null);
    setSelectedSentence(null);
    setSentenceAlts([]);
    setAltsError(null);
    setNeuralProgress(null);
    setIsLoading(true);

    const runFreeBrowserHumanize = () => {
      const freeResult = buildFreeHumanizeResult({
        text: trimmed,
        sourceLanguage,
        targetLanguage,
        tone,
        intensity,
        contextBrief: showContextInput ? contextBrief : '',
        stripAiCliches: cleanup.stripAiCliches,
        stripFormatting: cleanup.stripFormatting,
        rephraseVariation: options?.rephraseVariation ?? false,
      });
      onResultChange(freeResult);
      onSaveToHistory(freeResult);
    };

    try {
      if (options?.useBrowserNeural) {
        const neuralRes = await runBrowserNeuralHumanize({
          text: trimmed,
          sourceLanguage,
          targetLanguage,
          tone,
          intensity,
          contextBrief: showContextInput ? contextBrief : '',
          rephraseVariation: options?.rephraseVariation ?? false,
          onProgress: (label) => setNeuralProgress(label),
        });
        onResultChange(neuralRes);
        onSaveToHistory(neuralRes);
        return;
      }

      if (isStaticClientOnlyHost() && !getStoredGeminiKey()) {
        runFreeBrowserHumanize();
        return;
      }

      const data = await postJson<HumanizeResult>('/api/humanize', {
        text: trimmed,
        sourceLanguage,
        targetLanguage,
        tone,
        intensity,
        contextBrief: showContextInput ? contextBrief : '',
        cleanup,
        rephraseVariation: options?.rephraseVariation ?? false,
        allowLocalFallback: options?.allowLocalFallback ?? false,
      });

      onResultChange(data);
      onSaveToHistory(data);
    } catch (err: unknown) {
      // Seamlessly use the free built-in browser engine whenever backend is absent or key is unset
      if (
        options?.useBrowserNeural ||
        options?.allowLocalFallback ||
        !getStoredGeminiKey() ||
        (err instanceof ApiClientError && (err.status === 404 || err.status === 405))
      ) {
        runFreeBrowserHumanize();
        return;
      }

      if (err instanceof ApiClientError) {
        setErrorCode(err.code ?? null);
        setErrorMsg(err.message);
      } else {
        runFreeBrowserHumanize();
      }
    } finally {
      setIsLoading(false);
      setNeuralProgress(null);
    }
  }

  async function handlePasteFromClipboard() {
    setValidationMsg(null);
    setErrorMsg(null);
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const pasted = await navigator.clipboard.readText();
        if (pasted.trim()) {
          onSourceTextChange(pasted);
          return;
        }
      }
      textareaRef.current?.focus();
      setValidationMsg('Press Ctrl+V / Cmd+V inside the box to paste your AI text.');
    } catch {
      textareaRef.current?.focus();
      setValidationMsg('Press Ctrl+V / Cmd+V inside the box to paste your AI text.');
    }
  }

  function handleQuickCleanFormatting() {
    if (!sourceText.trim()) return;
    const { cleanedText, removedCount } = stripAiArtifacts(sourceText);
    if (removedCount > 0) {
      onSourceTextChange(cleanedText);
      setQuickCleanFeedback(`Removed ${removedCount} formatting/chatbot artifacts.`);
      setTimeout(() => setQuickCleanFeedback(null), 2600);
    } else {
      setQuickCleanFeedback('Text is already free of chatbot preambles and markdown clutter.');
      setTimeout(() => setQuickCleanFeedback(null), 2200);
    }
  }

  function handleLoadSample(sample: SampleDraft) {
    setValidationMsg(null);
    setErrorMsg(null);
    setQuickCleanFeedback(null);
    onSourceTextChange(sample.sourceText);
    onSourceLanguageChange(sample.sourceLanguage);
    onTargetLanguageChange(sample.targetLanguage);
    onToneChange(sample.tone);
    onIntensityChange(sample.intensity);
    onContextBriefChange(sample.contextBrief);
    if (sample.contextBrief) {
      setShowContextInput(true);
    }
  }

  async function handleCopyOutput() {
    if (!activeResult?.humanizedText) return;
    try {
      await navigator.clipboard.writeText(activeResult.humanizedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function handleExportMarkdown() {
    if (!activeResult) return;
    const md = formatSessionMarkdown(activeResult);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verbahuman-${activeResult.targetLanguage.toLowerCase().replace(/\s+/g, '-')}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDirectEditOutput(newText: string) {
    if (!activeResult) return;
    const updatedReport = analyzeTextProfile(newText, activeResult.sourceText);
    onResultChange({
      ...activeResult,
      humanizedText: newText,
      outputReport: updatedReport,
    });
  }

  function handleApplyAlternativeOpening(opening: string) {
    if (!activeResult) return;
    const sentences = activeResult.humanizedText.split(/(?<=[.!?。！？।؟])\s+/u);
    const updatedText =
      sentences.length > 1 ? `${opening.trim()} ${sentences.slice(1).join(' ')}` : opening.trim();
    handleDirectEditOutput(updatedText);
  }

  async function handleInspectSentence(item: SentenceRiskReport) {
    if (!activeResult) return;
    setSelectedSentence(item);
    setSentenceAlts([]);
    setAltsError(null);
    setAltsLoading(true);

    try {
      if (isStaticClientOnlyHost() && !getStoredGeminiKey()) {
        setSentenceAlts(generateFreeSentenceAlternatives(item.text));
        return;
      }

      const data = await postJson<{
        alternatives?: Array<{ style: string; text: string }>;
      }>('/api/sentence-alternatives', {
        sentence: item.text,
        fullText: activeResult.humanizedText,
        targetLanguage: activeResult.targetLanguage,
        tone: activeResult.tone,
      });
      setSentenceAlts(Array.isArray(data.alternatives) ? data.alternatives : []);
    } catch {
      setSentenceAlts(generateFreeSentenceAlternatives(item.text));
    } finally {
      setAltsLoading(false);
    }
  }

  function handleReplaceSentence(originalSentence: string, replacement: string) {
    if (!activeResult) return;
    const current = activeResult.humanizedText;
    const idx = current.indexOf(originalSentence);
    const updated =
      idx >= 0
        ? current.slice(0, idx) + replacement.trim() + current.slice(idx + originalSentence.length)
        : current;
    handleDirectEditOutput(updated);
    setSelectedSentence(null);
    setSentenceAlts([]);
    setAltsError(null);
  }

  function toggleCleanup(key: keyof CleanupOptions) {
    setCleanup((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const sameLanguageDiffAvailable =
    activeResult &&
    activeResult.detectedLanguage.toLowerCase() === activeResult.targetLanguage.toLowerCase();

  const wordDelta = activeResult
    ? activeResult.outputReport.wordCount - activeResult.sourceReport.wordCount
    : 0;

  return (
    <section className="space-y-5">
      {/* Compact Editorial Header + Sample Strip on Separate Clean Line (Zero Clipping) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
              Paste AI text, get clean human writing
            </h1>
            <p className="text-sm text-[#475569]">
              Automatically strips AI clichés, filler fluff, chatbot preambles, and robotic cadence—ready to copy in one click.
            </p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-xs font-medium text-[#64748B] whitespace-nowrap shrink-0">
              Samples:
            </span>
            {SAMPLE_DRAFTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample)}
                className="px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-[#334155] bg-white border border-[#E2E8F0] hover:border-[#94A3B8] hover:text-[#0F172A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {sample.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Unified QuillBot / Grammarly Editor Shell (Single Elevation) */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-xs overflow-hidden">
        {/* Top Mode Bar (QuillBot-style horizontal emerald modes + language + creativity slider) */}
        <div className="px-4 sm:px-5 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FAFBFD]">
          <div
            role="tablist"
            aria-label="Humanize modes"
            className="flex items-center gap-1 overflow-x-auto -mb-px"
          >
            <span className="text-xs font-medium text-[#64748B] mr-2 whitespace-nowrap shrink-0">
              Modes:
            </span>
            {QUICK_REWRITE_MODES.map((mode) => {
              const active = tone === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onToneChange(mode.id)}
                  className={`relative px-3 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#059669] ${
                    active
                      ? 'text-[#059669] font-semibold after:absolute after:bottom-0 after:left-2 after:right-2 after:h-[2.5px] after:bg-[#059669]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {mode.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 py-2 lg:py-0 shrink-0">
            <div className="flex items-center gap-2">
              <label htmlFor="target-lang-select" className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                Language:
              </label>
              <select
                id="target-lang-select"
                value={targetLanguage}
                onChange={(e) => onTargetLanguageChange(e.target.value)}
                className="h-8 px-2.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#059669]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.name}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="strength-slider" className="text-xs font-medium text-[#64748B] whitespace-nowrap">
                Rewrite depth:
              </label>
              <input
                id="strength-slider"
                type="range"
                min={0}
                max={2}
                step={1}
                value={INTENSITIES.findIndex((i) => i.id === intensity)}
                onChange={(e) => {
                  const next = INTENSITIES[Number(e.target.value)]?.id ?? 'deep';
                  onIntensityChange(next);
                }}
                aria-label="Rewrite depth slider"
                className="w-20 accent-[#059669] cursor-pointer"
              />
              <span className="text-xs font-semibold text-[#059669] min-w-[54px]">
                {intensity === 'deep' ? 'Bypass+' : intensity === 'balanced' ? 'Balanced' : 'Light'}
              </span>
            </div>
          </div>
        </div>

        {/* Grammarly-style Remove Unwanted Toolbar */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-[#E2E8F0] bg-white flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-medium text-[#64748B]">Auto-remove:</span>
            <label className="inline-flex items-center gap-1.5 text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cleanup.stripAiCliches}
                onChange={() => toggleCleanup('stripAiCliches')}
                className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              AI clichés
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cleanup.removeFiller}
                onChange={() => toggleCleanup('removeFiller')}
                className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              Filler &amp; repetition
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cleanup.fixGrammar}
                onChange={() => toggleCleanup('fixGrammar')}
                className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              Grammar &amp; flow
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#334155] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cleanup.stripFormatting}
                onChange={() => toggleCleanup('stripFormatting')}
                className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              Chatbot intros &amp; markdown
            </label>
          </div>

          <button
            type="button"
            aria-expanded={showContextInput}
            onClick={() => setShowContextInput((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            {showContextInput ? 'Hide context' : 'Add context (optional)'}
          </button>
        </div>

        {/* Collapsible Optional Context Row */}
        {showContextInput && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label
              htmlFor="context-brief-input"
              className="text-xs font-medium text-[#475569] whitespace-nowrap shrink-0"
            >
              Audience / context:
            </label>
            <input
              id="context-brief-input"
              type="text"
              value={contextBrief}
              onChange={(e) => onContextBriefChange(e.target.value)}
              placeholder="Optional — add a real detail (names, dates, your real reason) to lower AI detection further"
              className="flex-1 h-8 px-3 text-xs sm:text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-white border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        )}

        {/* Dual-Pane Workspace (Paste Left -> Copy Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:divide-x divide-y lg:divide-y-0 divide-[#E2E8F0]">
          {/* Left Pane: Existing AI Text */}
          <div className="flex flex-col min-h-[340px]">
            <div className="px-5 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <label htmlFor="source-draft-input" className="text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                  Your AI Text
                </label>
                <span className="text-xs font-mono tabular-nums text-[#64748B] truncate">
                  {liveSourceReport.wordCount} words
                  {liveSourceReport.clicheTotalCount > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span className="text-[#B45309]">
                        {liveSourceReport.clicheTotalCount} unwanted AI{' '}
                        {liveSourceReport.clicheTotalCount === 1 ? 'pattern' : 'patterns'}
                      </span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {liveArtifacts.removedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleQuickCleanFormatting}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    Clean Artifacts ({liveArtifacts.removedCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePasteFromClipboard}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                  Paste
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSourceTextChange('');
                    onResultChange(null);
                    setValidationMsg(null);
                    setErrorMsg(null);
                  }}
                  disabled={!sourceText}
                  aria-label="Clear source draft"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#B91C1C] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
            </div>

            <div className="relative flex-1 px-5 py-4 flex flex-col">
              <textarea
                ref={textareaRef}
                id="source-draft-input"
                value={sourceText}
                onChange={(e) => {
                  onSourceTextChange(e.target.value);
                  if (validationMsg) setValidationMsg(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    runHumanize();
                  }
                }}
                placeholder="Paste your ChatGPT / AI text here — or press Paste above..."
                className="w-full flex-1 min-h-[210px] resize-none text-[15px] leading-[1.7] text-[#0F172A] placeholder:text-[#94A3B8] bg-transparent focus:outline-none"
              />

              {/* Empty state QuillBot-style instant Paste / Upload / Try Sample helpers */}
              {!sourceText.trim() && (
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#059669] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] rounded-lg transition-colors cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4" aria-hidden="true" />
                    Paste Text
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#334155] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    Upload file (.txt/.md)
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => handleLoadSample(SAMPLE_DRAFTS[0])}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#334155] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer"
                  >
                    Try Sample AI Text
                  </button>
                </div>
              )}

              {quickCleanFeedback && (
                <p className="mt-2 text-xs font-medium text-[#15803D]">{quickCleanFeedback}</p>
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#64748B] min-w-0">
                {validationMsg ? (
                  <span role="alert" className="text-[#B91C1C] font-medium">
                    {validationMsg}
                  </span>
                ) : (
                  <span>Tip: Press Ctrl+Enter to humanize instantly</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => runHumanize({ useBrowserNeural: true })}
                  disabled={isLoading}
                  title="Run a real neural language model directly inside your browser (100% free, zero API keys; downloads compact model once)"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] text-xs font-semibold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#A7F3D0] disabled:opacity-50 rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Neural AI (Free)
                </button>
                <button
                  type="button"
                  onClick={() => runHumanize()}
                  disabled={isLoading}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] disabled:bg-[#94A3B8] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669]"
                >
                  {isLoading ? 'Humanizing…' : 'Humanize'}
                  {!isLoading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>

          {/* Right Pane: Direct Copy-Ready Humanized Output */}
          <div className="flex flex-col min-h-[340px] bg-[#FCFDFE]">
            <div className="px-5 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-xs font-semibold text-[#0F172A] whitespace-nowrap font-sans">
                  Humanized Text
                </h2>
                {activeResult && (
                  <span className="text-xs text-[#64748B] truncate">
                    {activeResult.targetLanguage}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums text-[#15803D]">
                      {activeResult.outputReport.originalityScore.toFixed(2)}% original
                    </span>
                  </span>
                )}
              </div>

              {activeResult && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-pressed={showPinpoint}
                    onClick={() => {
                      setShowPinpoint((prev) => {
                        const next = !prev;
                        if (next) setShowDiff(false);
                        if (!next) {
                          setSelectedSentence(null);
                          setSentenceAlts([]);
                          setAltsError(null);
                        }
                        return next;
                      });
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      showPinpoint
                        ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                        : 'bg-white border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                    {flaggedSentenceCount > 0 ? `Pinpoint AI (${flaggedSentenceCount})` : 'Pinpoint AI'}
                  </button>

                  {sameLanguageDiffAvailable && (
                    <button
                      type="button"
                      aria-pressed={showDiff}
                      onClick={() => {
                        setShowDiff((prev) => {
                          const next = !prev;
                          if (next) {
                            setShowPinpoint(false);
                            setSelectedSentence(null);
                            setSentenceAlts([]);
                            setAltsError(null);
                          }
                          return next;
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        showDiff
                          ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                          : 'bg-white border-[#E2E8F0] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
                      {showDiff ? 'Hide Diff' : 'Show Changes'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => runHumanize({ rephraseVariation: true })}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[32px] text-xs font-medium bg-white border border-[#E2E8F0] text-[#475569] hover:text-[#0F172A] rounded-md transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Rephrase
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 px-5 py-4 flex flex-col">
              {isLoading ? (
                <div className="space-y-3 py-2" aria-busy="true" aria-label="Generating humanized prose">
                  {neuralProgress && (
                    <p className="text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md px-3 py-2">
                      {neuralProgress}
                    </p>
                  )}
                  <div className="h-4 bg-[#F1F5F9] rounded w-11/12" />
                  <div className="h-4 bg-[#F1F5F9] rounded w-full" />
                  <div className="h-4 bg-[#F1F5F9] rounded w-5/6" />
                  <div className="h-4 bg-[#F1F5F9] rounded w-4/5 mt-3" />
                </div>
              ) : errorMsg ? (
                <div
                  role="alert"
                  className="p-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-sm text-[#991B1B] space-y-3"
                >
                  <div className="space-y-1">
                    <p className="font-medium">Unable to run AI humanization right now</p>
                    <p className="text-[#7F1D1D] text-xs sm:text-sm leading-relaxed">{errorMsg}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => runHumanize()}
                      className="px-3 py-1.5 text-xs font-medium text-[#991B1B] bg-white border border-[#FCA5A5] rounded-md hover:bg-[#FEE2E2] cursor-pointer"
                    >
                      Try Again
                    </button>
                    {onOpenSettings && (
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md cursor-pointer"
                      >
                        {errorCode === 'API_KEY_MISSING' ? 'Add Gemini API Key' : 'Connection Setup'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => runHumanize({ allowLocalFallback: true })}
                      className="px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-md cursor-pointer"
                    >
                      Clean Locally (No Key)
                    </button>
                  </div>
                </div>
              ) : activeResult ? (
                showPinpoint ? (
                  <div className="flex-1 flex flex-col justify-between gap-4" data-testid="pinpoint-ai-panel">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                        <span>Click any sentence to get 3 plain-human fixes.</span>
                        <span className="font-mono tabular-nums">
                          <span className="underline decoration-[#DC2626] decoration-wavy underline-offset-2 text-[#991B1B]">
                            High
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="underline decoration-[#D97706] underline-offset-2 text-[#92400E]">
                            Medium
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#15803D]">Clean</span>
                        </span>
                      </div>

                      <div className="text-[15.5px] leading-[1.85] text-[#0F172A]">
                        {sentenceRisks.map((item) => {
                          const isSelected = selectedSentence?.index === item.index;
                          const riskClasses =
                            item.risk === 'high'
                              ? 'bg-[#FEF2F2] underline decoration-[#DC2626] decoration-wavy underline-offset-4 hover:bg-[#FEE2E2]'
                              : item.risk === 'medium'
                                ? 'bg-[#FFFBEB] underline decoration-[#D97706] underline-offset-4 hover:bg-[#FEF3C7]'
                                : 'hover:bg-[#F1F5F9] hover:underline decoration-[#94A3B8] underline-offset-4';
                          return (
                            <span key={`${item.index}-${item.text.slice(0, 12)}`}>
                              <button
                                type="button"
                                onClick={() => handleInspectSentence(item)}
                                aria-label={`Inspect sentence ${item.index + 1} (${item.risk} AI risk)`}
                                className={`inline text-left rounded-xs px-0.5 py-0.5 transition-colors cursor-pointer ${riskClasses} ${
                                  isSelected ? 'ring-1 ring-[#1D4ED8] bg-[#EFF6FF]' : ''
                                }`}
                              >
                                {item.text}
                              </button>{' '}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {selectedSentence && (
                      <div
                        data-testid="sentence-fixes-drawer"
                        className="pt-3 border-t border-[#E2E8F0] space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs font-semibold text-[#0F172A]">
                              Sentence {selectedSentence.index + 1} fixes
                              <span aria-hidden="true" className="text-[#94A3B8]"> · </span>
                              <span
                                className={
                                  selectedSentence.risk === 'high'
                                    ? 'text-[#B91C1C]'
                                    : selectedSentence.risk === 'medium'
                                      ? 'text-[#B45309]'
                                      : 'text-[#15803D]'
                                }
                              >
                                {selectedSentence.risk === 'high'
                                  ? 'High AI pattern risk'
                                  : selectedSentence.risk === 'medium'
                                    ? 'Moderate AI pattern risk'
                                    : 'Low risk (clean)'}
                              </span>
                            </p>
                            {selectedSentence.reasons.length > 0 && (
                              <p className="text-xs text-[#64748B]">
                                {selectedSentence.reasons.join(' · ')}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSentence(null);
                              setSentenceAlts([]);
                              setAltsError(null);
                            }}
                            aria-label="Close sentence fixes"
                            className="p-1 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        {altsLoading ? (
                          <div className="space-y-2" aria-busy="true" aria-label="Loading sentence alternatives">
                            <div className="h-10 bg-[#F1F5F9] rounded-lg" />
                            <div className="h-10 bg-[#F1F5F9] rounded-lg" />
                            <div className="h-10 bg-[#F1F5F9] rounded-lg" />
                          </div>
                        ) : altsError ? (
                          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                            <span>{altsError}</span>
                            <button
                              type="button"
                              onClick={() => handleInspectSentence(selectedSentence)}
                              className="px-2.5 py-1 bg-white border border-[#FCA5A5] rounded-md font-medium hover:bg-[#FEE2E2] cursor-pointer shrink-0"
                            >
                              Retry
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {sentenceAlts.map((alt, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => handleReplaceSentence(selectedSentence.text, alt.text)}
                                className="w-full text-left px-3 py-2.5 bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#93C5FD] rounded-lg transition-colors cursor-pointer space-y-0.5"
                              >
                                <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#475569]">
                                  {alt.style} · Click to replace
                                </span>
                                <span className="block text-xs sm:text-sm text-[#0F172A] leading-relaxed">
                                  {alt.text}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : showDiff && sameLanguageDiffAvailable ? (
                  <div
                    data-testid="word-diff-output"
                    className="flex-1 min-h-[210px] text-[15.5px] leading-[1.75] text-[#0F172A] whitespace-pre-wrap"
                  >
                    {diffTokens.map((tok, i) => {
                      if (tok.type === 'removed') {
                        return (
                          <del
                            key={i}
                            className="bg-[#FEE2E2] text-[#991B1B] px-1 rounded-xs mr-1 decoration-[#DC2626]"
                          >
                            {tok.value}
                          </del>
                        );
                      }
                      if (tok.type === 'added') {
                        return (
                          <ins
                            key={i}
                            className="bg-[#DCFCE7] text-[#14532D] px-1 rounded-xs mr-1 no-underline font-medium"
                          >
                            {tok.value}
                          </ins>
                        );
                      }
                      return (
                        <span key={i} className="mr-1">
                          {tok.value}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    aria-label="Humanized text output"
                    data-testid="humanized-text-output"
                    value={activeResult.humanizedText}
                    onChange={(e) => handleDirectEditOutput(e.target.value)}
                    className="w-full flex-1 min-h-[210px] resize-none text-[15.5px] leading-[1.72] text-[#0F172A] bg-transparent focus:outline-none"
                  />
                )
              ) : (
                <div className="flex-1 flex flex-col justify-center py-6 space-y-2 max-w-sm">
                  <p className="text-sm font-medium text-[#0F172A]">
                    Clean, human-ready text appears here
                  </p>
                  <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                    Paste your AI draft on the left and click Humanize. Unwanted clichés, filler, and chatbot phrasing are stripped automatically.
                  </p>
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#FAFBFD] flex flex-wrap items-center justify-between gap-3">
              {activeResult && !isLoading ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] font-mono tabular-nums">
                    <span>{activeResult.outputReport.wordCount} words</span>
                    {wordDelta !== 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{wordDelta < 0 ? `${Math.abs(wordDelta)} cut` : `+${wordDelta}`}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>Cadence {activeResult.outputReport.humanCadenceScore}/100</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenInOriginality(
                          activeResult.sourceText,
                          activeResult.humanizedText,
                          activeResult.targetLanguage
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      Audit
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRefineInChat(
                          activeResult.humanizedText,
                          activeResult.targetLanguage,
                          activeResult.tone,
                          activeResult.contextBrief
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] text-xs font-medium text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      Chat
                    </button>
                    <button
                      type="button"
                      onClick={handleExportMarkdown}
                      aria-label="Export humanized text as Markdown"
                      className="inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] text-[#475569] hover:text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyOutput}
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] text-sm font-semibold text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-[#4ADE80]" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" aria-hidden="true" />
                          Copy Text
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <span className="text-xs text-[#64748B]">
                  Direct copy-paste output · Zero AI watermarks
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Grammarly-style Cleanup & Unwanted Removals Panel */}
      {activeResult && !isLoading && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-3 lg:divide-x divide-y lg:divide-y-0 divide-[#E2E8F0]">
          {/* Left 2 Columns: Exact Unwanted Items Removed / Replaced */}
          <div className="lg:col-span-2 p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#0F172A] font-sans">
                Unwanted phrases removed &amp; cleaned
              </h3>
              <span className="text-xs font-mono tabular-nums text-[#15803D]">
                {activeResult.sourceReport.clicheTotalCount} → {activeResult.outputReport.clicheTotalCount} AI clichés
                <span aria-hidden="true"> · </span>
                {activeResult.outputReport.originalityScore.toFixed(2)}% original
              </span>
            </div>

            {activeResult.removedUnwanted && activeResult.removedUnwanted.length > 0 ? (
              <ul className="divide-y divide-[#F1F5F9]" data-testid="removed-unwanted-list">
                {activeResult.removedUnwanted.map((item, idx) => (
                  <li
                    key={idx}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-xs sm:text-sm"
                  >
                    <div className="space-x-2 leading-relaxed">
                      <del className="text-[#991B1B] bg-[#FEF2F2] px-1.5 py-0.5 rounded-xs decoration-[#DC2626]">
                        {item.original}
                      </del>
                      <span aria-hidden="true" className="text-[#94A3B8]">
                        →
                      </span>
                      <span className="text-[#14532D] font-medium">
                        {item.replacement}
                      </span>
                    </div>
                    <span className="text-xs text-[#64748B] whitespace-nowrap shrink-0">
                      {item.reason}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#64748B]">
                Rewrote syntax and rhythm cleanly while preserving all original meaning.
              </p>
            )}
          </div>

          {/* Right Column: Grammarly-style Semicircular AI Gauge + Alternative Openings */}
          <div className="p-5 bg-[#FAFBFD] space-y-4">
            <AiScoreGauge
              humanWrittenScore={
                activeResult.outputReport.humanWrittenScore ??
                Math.max(1, 100 - (activeResult.outputReport.aiLikelihoodScore ?? 12))
              }
              resemblesAiScore={
                activeResult.outputReport.resemblesAiScore ??
                activeResult.outputReport.aiLikelihoodScore ??
                8
              }
              overlapPercent={activeResult.outputReport.overlapPercent}
              cadenceScore={activeResult.outputReport.humanCadenceScore}
              sentenceSpread={activeResult.outputReport.sentenceSpread ?? 0}
              flagCount={activeResult.outputReport.structuralTells?.length ?? 0}
              modeLabel={
                activeResult.modeUsed === 'browser-ai'
                  ? 'Free Browser AI'
                  : activeResult.modeUsed === 'local-fallback'
                    ? 'Free Zero-Key'
                    : `${activeResult.passesUsed ?? 1}-pass AI`
              }
            />

            {/* Keep data-testid="metric-originality" and "ai-tell-audit" for clean compatibility */}
            <div className="space-y-2 pb-3 border-b border-[#E2E8F0] text-xs" data-testid="ai-tell-audit">
              <div className="flex items-center justify-between text-[#475569]">
                <span>Originality vs. source</span>
                <span data-testid="metric-originality" className="font-mono font-semibold text-[#0F172A]">
                  {activeResult.outputReport.originalityScore.toFixed(1)}%
                </span>
              </div>
              {activeResult.outputReport.structuralTells &&
              activeResult.outputReport.structuralTells.length > 0 ? (
                <p className="text-[#B45309]">
                  Remaining tell: {activeResult.outputReport.structuralTells[0]} — click Rephrase or Neural AI (Free).
                </p>
              ) : (
                <p className="text-[#047857] font-medium">
                  Zero em-dashes, AI transitions, or uniform cadence detected.
                </p>
              )}
            </div>

            {activeResult.alternativeOpenings.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Swap opening sentence
                </p>
                <div className="space-y-2">
                  {activeResult.alternativeOpenings.map((opening, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleApplyAlternativeOpening(opening)}
                      className="w-full text-left px-3 py-2 text-xs text-[#334155] bg-white hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors cursor-pointer leading-relaxed"
                    >
                      “{opening}”
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
