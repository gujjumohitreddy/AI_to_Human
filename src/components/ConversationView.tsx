import { useState } from 'react';
import { Check, Copy, RotateCcw, Send, ShieldCheck } from 'lucide-react';
import { CONVERSATION_STARTERS, LANGUAGES, TONE_PROFILES } from '../data/presets';
import type { ChatTurn, ConversationMode, ConversationStarter, ToneProfileId } from '../types';
import { getStoredGeminiKey, isStaticClientOnlyHost, postJson } from '../utils/apiClient';
import { generateFreeChatTurn } from '../utils/linguistics';

interface ConversationViewProps {
  turns: ChatTurn[];
  onTurnsChange: (turns: ChatTurn[]) => void;
  targetLanguage: string;
  onTargetLanguageChange: (value: string) => void;
  tone: ToneProfileId;
  onToneChange: (value: ToneProfileId) => void;
  mode: ConversationMode;
  onModeChange: (mode: ConversationMode) => void;
  relationshipContext: string;
  onRelationshipContextChange: (value: string) => void;
  onInspectMessageOriginality: (userMsg: string, assistantMsg: string, lang: string) => void;
}

export function ConversationView({
  turns,
  onTurnsChange,
  targetLanguage,
  onTargetLanguageChange,
  tone,
  onToneChange,
  mode,
  onModeChange,
  relationshipContext,
  onRelationshipContextChange,
  onInspectMessageOriginality,
}: ConversationViewProps) {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function sendMessage(overrideText?: string) {
    const content = (overrideText ?? input).trim();
    if (!content) {
      setValidationMsg('Type a message or pick a starter scenario first.');
      return;
    }

    setValidationMsg(null);
    setErrorMsg(null);

    const userTurn: ChatTurn = {
      id: `user_${Date.now()}`,
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    };

    const nextTurns = [...turns, userTurn];
    onTurnsChange(nextTurns);
    if (!overrideText) {
      setInput('');
    }
    setIsSending(true);

    try {
      if (isStaticClientOnlyHost() && !getStoredGeminiKey()) {
        const freeTurn = generateFreeChatTurn({
          lastUserMessage: content,
          mode,
          targetLanguage,
          tone,
        });
        onTurnsChange([...nextTurns, freeTurn]);
        return;
      }

      const data = await postJson<ChatTurn>('/api/chat', {
        messages: nextTurns.map((t) => ({ role: t.role, content: t.content })),
        targetLanguage,
        tone,
        relationshipContext,
        mode,
      });

      onTurnsChange([...nextTurns, data]);
    } catch {
      const freeTurn = generateFreeChatTurn({
        lastUserMessage: content,
        mode,
        targetLanguage,
        tone,
      });
      onTurnsChange([...nextTurns, freeTurn]);
    } finally {
      setIsSending(false);
    }
  }

  function handleStarterClick(starter: ConversationStarter) {
    onModeChange(starter.mode);
    onTargetLanguageChange(starter.targetLanguage);
    onToneChange(starter.tone);
    onRelationshipContextChange(starter.relationshipContext);
    setInput(starter.prompt);
    setValidationMsg(null);
    setErrorMsg(null);
  }

  async function handleCopyTurn(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  }

  const toneLabel = TONE_PROFILES.find((t) => t.id === tone)?.label ?? 'Warm & Empathetic';

  return (
    <section className="space-y-6">
      <div className="space-y-1.5 max-w-2xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
          Empathetic multilingual conversation
        </h1>
        <p className="text-sm sm:text-[15px] text-[#475569] leading-relaxed">
          Hold context-aware dialogue or co-write natural, culturally sensitive replies in 15+ languages with live cadence and nuance feedback.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-6 items-start">
        {/* Left Settings & Scenarios Rail */}
        <aside className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#475569]">Conversation mode</span>
            <div
              role="group"
              aria-label="Conversation mode"
              className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
            >
              <button
                type="button"
                aria-pressed={mode === 'reply-coach'}
                onClick={() => onModeChange('reply-coach')}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'reply-coach'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Reply Coach
              </button>
              <button
                type="button"
                aria-pressed={mode === 'converse'}
                onClick={() => onModeChange('converse')}
                className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'converse'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Live Dialogue
              </button>
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed">
              {mode === 'reply-coach'
                ? 'Paste an incoming message or goal to draft a ready-to-send human reply.'
                : 'Practice natural back-and-forth dialogue directly in your target language.'}
            </p>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#F1F5F9]">
            <div className="space-y-1.5">
              <label htmlFor="chat-lang-select" className="block text-xs font-medium text-[#475569]">
                Reply language
              </label>
              <select
                id="chat-lang-select"
                value={targetLanguage}
                onChange={(e) => onTargetLanguageChange(e.target.value)}
                className="w-full h-10 px-3 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.name}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="chat-tone-select" className="block text-xs font-medium text-[#475569]">
                Empathy style
              </label>
              <select
                id="chat-tone-select"
                value={tone}
                onChange={(e) => onToneChange(e.target.value as ToneProfileId)}
                className="w-full h-10 px-3 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
              >
                {TONE_PROFILES.map((profile) => (
                  <option key={profile.id} value={profile.id}>
                    {profile.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="chat-context-input" className="block text-xs font-medium text-[#475569]">
                Relationship context
              </label>
              <textarea
                id="chat-context-input"
                rows={3}
                value={relationshipContext}
                onChange={(e) => onRelationshipContextChange(e.target.value)}
                placeholder="e.g., Colleague in Tokyo, anxious customer, close friend..."
                className="w-full p-2.5 text-sm leading-snug text-[#0F172A] placeholder:text-[#94A3B8] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg resize-none focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#F1F5F9]">
            <h2 className="text-xs font-semibold text-[#0F172A] font-sans">Starter scenarios</h2>
            <div className="space-y-2">
              {CONVERSATION_STARTERS.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  aria-label={`${starter.title} (${starter.targetLanguage})`}
                  onClick={() => handleStarterClick(starter)}
                  className="w-full text-left p-3 rounded-lg border border-[#E2E8F0] hover:border-[#94A3B8] bg-[#FAFBFD] hover:bg-white transition-colors cursor-pointer space-y-1"
                >
                  <span className="block text-xs font-medium text-[#0F172A]">{starter.title}</span>
                  <span className="block text-[11px] text-[#64748B]">
                    {starter.targetLanguage}
                    <span aria-hidden="true"> · </span>
                    {starter.mode === 'reply-coach' ? 'Reply Coach' : 'Live Dialogue'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Conversation Canvas */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl flex flex-col min-h-[560px] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#FAFBFD] flex items-center justify-between gap-4">
            <div className="text-xs sm:text-sm text-[#475569] truncate">
              <span className="font-semibold text-[#0F172A]">
                {mode === 'reply-coach' ? 'Reply Coach' : 'Live Dialogue'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{targetLanguage}</span>
              <span aria-hidden="true"> · </span>
              <span>{toneLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onTurnsChange([]);
                setErrorMsg(null);
              }}
              disabled={turns.length === 0}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Thread
            </button>
          </div>

          <div
            data-testid="conversation-thread"
            className="flex-1 p-5 space-y-5 overflow-y-auto max-h-[520px]"
          >
            {turns.length === 0 ? (
              <div className="py-12 max-w-lg mx-auto text-center space-y-3">
                <p className="text-base font-semibold text-[#0F172A]">
                  Start a context-aware multilingual exchange
                </p>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  Choose a starter scenario on the left or describe a message you need to answer. Every reply adapts cultural etiquette, emotional empathy, and natural human cadence.
                </p>
              </div>
            ) : (
              turns.map((turn, index) => {
                const prevUserTurn =
                  turn.role === 'assistant'
                    ? [...turns.slice(0, index)].reverse().find((t) => t.role === 'user')
                    : undefined;

                if (turn.role === 'user') {
                  return (
                    <div key={turn.id} className="flex justify-end">
                      <div className="max-w-[85%] sm:max-w-[75%] bg-[#F1F5F9] text-[#0F172A] px-4 py-3 rounded-xl text-sm leading-relaxed whitespace-pre-wrap">
                        {turn.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <article
                    key={turn.id}
                    className="space-y-3 pb-5 border-b border-[#F1F5F9] last:border-b-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#0F172A]">Humanized Response</span>
                        {turn.empathyCue && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{turn.empathyCue}</span>
                          </>
                        )}
                        {turn.report && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#15803D]">
                              {turn.report.originalityScore.toFixed(2)}% original
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Cadence {turn.report.humanCadenceScore}/100
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyTurn(turn.id, turn.content)}
                          className="inline-flex items-center gap-1 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                        >
                          {copiedId === turn.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              Copy
                            </>
                          )}
                        </button>
                        {prevUserTurn && (
                          <button
                            type="button"
                            onClick={() =>
                              onInspectMessageOriginality(
                                prevUserTurn.content,
                                turn.content,
                                targetLanguage
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Audit
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-[15px] leading-[1.7] text-[#0F172A] whitespace-pre-wrap">
                      {turn.content}
                    </div>

                    {turn.culturalInsight && (
                      <p className="text-xs text-[#475569] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg px-3.5 py-2.5 leading-relaxed">
                        <span className="font-semibold text-[#0F172A]">Cultural nuance: </span>
                        {turn.culturalInsight}
                      </p>
                    )}

                    {index === turns.length - 1 &&
                      turn.suggestedFollowUps &&
                      turn.suggestedFollowUps.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-xs text-[#64748B]">Steer tone:</span>
                          {turn.suggestedFollowUps.map((chip, chipIdx) => (
                            <button
                              key={chipIdx}
                              type="button"
                              disabled={isSending}
                              onClick={() =>
                                sendMessage(
                                  `Revise the previous response: ${chip}. Keep the same core meaning in ${targetLanguage}.`
                                )
                              }
                              className="px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#E2E8F0] hover:border-[#1D4ED8] hover:text-[#1D4ED8] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}
                  </article>
                );
              })
            )}

            {isSending && (
              <div className="space-y-2 py-2" aria-busy="true" aria-label="Composing response">
                <div className="h-3.5 bg-[#F1F5F9] rounded w-3/4" />
                <div className="h-3.5 bg-[#F1F5F9] rounded w-11/12" />
                <div className="h-3.5 bg-[#F1F5F9] rounded w-2/3" />
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-sm text-[#991B1B]"
              >
                {errorMsg}
              </div>
            )}
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-4 border-t border-[#E2E8F0] bg-[#FAFBFD] space-y-2"
          >
            <label htmlFor="chat-composer-input" className="sr-only">
              Message to send
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <textarea
                id="chat-composer-input"
                rows={2}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (validationMsg) setValidationMsg(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={
                  mode === 'reply-coach'
                    ? 'Paste what they wrote and tell me what you want to convey...'
                    : `Write a message to converse naturally in ${targetLanguage}...`
                }
                className="flex-1 p-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] bg-white border border-[#E2E8F0] rounded-lg resize-none focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              <button
                type="submit"
                disabled={isSending}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {isSending ? 'Sending…' : 'Send'}
              </button>
            </div>
            {validationMsg && (
              <p role="alert" className="text-xs text-[#B91C1C] font-medium">
                {validationMsg}
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
