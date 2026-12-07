import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { LANGUAGES, TONE_PROFILES } from '../data/presets';
import type { HumanizeResult } from '../types';
import { filterHistoryEntries, formatSessionMarkdown } from '../utils/linguistics';

interface HistoryViewProps {
  entries: HumanizeResult[];
  onLoadIntoStudio: (entry: HumanizeResult) => void;
  onAuditEntry: (entry: HumanizeResult) => void;
  onDeleteEntry: (id: string) => void;
  onStartNewDraft: () => void;
}

export function HistoryView({
  entries,
  onLoadIntoStudio,
  onAuditEntry,
  onDeleteEntry,
  onStartNewDraft,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [languageFilter, setLanguageFilter] = useState('all');

  const filtered = useMemo(
    () => filterHistoryEntries(entries, query, languageFilter),
    [entries, query, languageFilter]
  );

  function handleExport(entry: HumanizeResult) {
    const md = formatSessionMarkdown(entry);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `verbahuman-${entry.targetLanguage.toLowerCase().replace(/\s+/g, '-')}-${entry.id.slice(-4)}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]">
            Saved humanization archive
          </h1>
          <p className="text-sm sm:text-[15px] text-[#475569]">
            Every rewrite is stored locally in your browser so you can reopen, audit originality, or export Markdown anytime.
          </p>
        </div>

        <p className="text-xs font-mono tabular-nums text-[#64748B]">
          {filtered.length} of {entries.length} {entries.length === 1 ? 'session' : 'sessions'}
        </p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="history-search-input" className="sr-only">
            Search saved drafts
          </label>
          <input
            id="history-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by text, context, or language..."
            className="w-full h-10 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="history-lang-filter" className="text-xs font-medium text-[#475569] whitespace-nowrap">
            Language
          </label>
          <select
            id="history-lang-filter"
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="h-10 px-3 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="all">All languages</option>
            {LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.name}>
                {lang.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Archive List */}
      {entries.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#0F172A]">No saved sessions yet</p>
          <p className="text-sm text-[#64748B] max-w-md mx-auto">
            Run your first humanization in the Studio and it will automatically appear here for comparison and export.
          </p>
          <button
            type="button"
            onClick={onStartNewDraft}
            className="mt-2 px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Open Studio
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-medium text-[#0F172A]">No matching sessions found</p>
          <p className="text-xs text-[#64748B]">
            Try broadening your search keyword or switching the language filter back to All languages.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setLanguageFilter('all');
            }}
            className="px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-xl divide-y divide-[#E2E8F0] overflow-hidden">
          {filtered.map((entry) => {
            const toneLabel = TONE_PROFILES.find((t) => t.id === entry.tone)?.label ?? entry.tone;
            const dateStr = new Date(entry.timestamp).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <article
                key={entry.id}
                className="p-5 hover:bg-[#FAFBFD] transition-colors flex flex-col lg:flex-row lg:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#0F172A]">{entry.targetLanguage}</span>
                    <span aria-hidden="true">·</span>
                    <span>{toneLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#15803D]">
                      {entry.outputReport.originalityScore.toFixed(2)}% original
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Cadence {entry.outputReport.humanCadenceScore}/100
                    </span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={entry.timestamp}>{dateStr}</time>
                  </div>

                  <p className="text-sm text-[#0F172A] leading-relaxed line-clamp-2">
                    {entry.humanizedText}
                  </p>

                  {entry.contextBrief && (
                    <p className="text-xs text-[#64748B] truncate">
                      Context: {entry.contextBrief}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadIntoStudio(entry)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#94A3B8] rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    Open in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => onAuditEntry(entry)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:border-[#94A3B8] hover:text-[#0F172A] rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Audit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(entry)}
                    aria-label={`Export ${entry.targetLanguage} session as Markdown`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#475569] bg-white border border-[#E2E8F0] hover:border-[#94A3B8] hover:text-[#0F172A] rounded-md cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteEntry(entry.id)}
                    aria-label={`Delete ${entry.targetLanguage} session from ${dateStr}`}
                    className="inline-flex items-center justify-center p-2 min-h-[36px] min-w-[36px] text-[#64748B] hover:text-[#B91C1C] bg-white border border-[#E2E8F0] hover:border-[#FECACA] rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
