import { useEffect, useState } from 'react';
import { Download, History, MessageSquare, ShieldCheck, Wand2 } from 'lucide-react';
import { ConversationView } from './components/ConversationView';
import { HistoryView } from './components/HistoryView';
import { OriginalityView } from './components/OriginalityView';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { StudioView } from './components/StudioView';
import { TopBar } from './components/TopBar';
import { INITIAL_SEED_HISTORY } from './data/presets';
import { checkServerHealth, type ServerHealthStatus } from './utils/apiClient';
import type {
  AppTab,
  ChatTurn,
  ConversationMode,
  HumanizeIntensity,
  HumanizeResult,
  ToneProfileId,
} from './types';

const HISTORY_STORAGE_KEY = 'verbahuman_history_v1';

function loadStoredHistory(): HumanizeResult[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return INITIAL_SEED_HISTORY;
    const parsed = JSON.parse(raw) as HumanizeResult[];
    if (Array.isArray(parsed)) return parsed;
    return INITIAL_SEED_HISTORY;
  } catch {
    return INITIAL_SEED_HISTORY;
  }
}

const SIDEBAR_ITEMS: Array<{
  id: AppTab;
  label: string;
  sublabel: string;
  Icon: typeof Wand2;
}> = [
  { id: 'studio', label: 'AI Humanizer', sublabel: 'Rewrite & bypass', Icon: Wand2 },
  { id: 'originality', label: 'AI & Plagiarism', sublabel: 'Scan & compare', Icon: ShieldCheck },
  { id: 'conversation', label: 'Reply Coach', sublabel: 'Natural replies', Icon: MessageSquare },
  { id: 'history', label: 'Saved History', sublabel: 'Local archive', Icon: History },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');

  // Studio state seeded with an immediately inspectable demo comparison
  const initialEntry = INITIAL_SEED_HISTORY[0];
  const [sourceText, setSourceText] = useState(initialEntry.sourceText);
  const [sourceLanguage, setSourceLanguage] = useState(initialEntry.sourceLanguage);
  const [targetLanguage, setTargetLanguage] = useState(initialEntry.targetLanguage);
  const [tone, setTone] = useState<ToneProfileId>(initialEntry.tone);
  const [intensity, setIntensity] = useState<HumanizeIntensity>(initialEntry.intensity);
  const [contextBrief, setContextBrief] = useState(initialEntry.contextBrief);
  const [activeResult, setActiveResult] = useState<HumanizeResult | null>(initialEntry);

  // Conversation state
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [chatLanguage, setChatLanguage] = useState('Spanish');
  const [chatTone, setChatTone] = useState<ToneProfileId>('warm-empathetic');
  const [chatMode, setChatMode] = useState<ConversationMode>('reply-coach');
  const [chatContext, setChatContext] = useState('');

  // Originality Inspector state
  const [auditReference, setAuditReference] = useState(initialEntry.sourceText);
  const [auditCandidate, setAuditCandidate] = useState(initialEntry.humanizedText);
  const [auditLanguage, setAuditLanguage] = useState(initialEntry.targetLanguage);

  // Persisted history archive
  const [history, setHistory] = useState<HumanizeResult[]>(() => loadStoredHistory());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverHealth, setServerHealth] = useState<ServerHealthStatus | null>(null);

  useEffect(() => {
    void checkServerHealth()
      .then((res) => setServerHealth(res))
      .catch(() => setServerHealth(null));
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const hashParams = window.location.hash.startsWith('#')
        ? new URLSearchParams(window.location.hash.slice(1))
        : null;

      const requestedTab = params.get('tab');
      if (
        requestedTab === 'studio' ||
        requestedTab === 'conversation' ||
        requestedTab === 'originality' ||
        requestedTab === 'history'
      ) {
        setActiveTab(requestedTab);
      }

      const incomingDirect = hashParams?.get('text')?.trim() || params.get('text')?.trim() || '';
      const sharedTitle = params.get('title')?.trim() || '';
      const sharedUrl = params.get('url')?.trim() || '';
      const combinedShare =
        incomingDirect || [sharedTitle, sharedUrl].filter(Boolean).join('\n').trim();

      if (combinedShare) {
        setSourceText(combinedShare);
        setActiveResult(null);
        setActiveTab('studio');
      }
    } catch {
      // Ignore URL parsing issues
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 40)));
    } catch {
      // Ignore storage quota issues silently
    }
  }, [history]);

  function handleSaveToHistory(result: HumanizeResult) {
    setHistory((prev) => [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 40));
    setAuditReference(result.sourceText);
    setAuditCandidate(result.humanizedText);
    setAuditLanguage(result.targetLanguage);
  }

  function handleNewDraft() {
    setActiveTab('studio');
    setSourceText('');
    setContextBrief('');
    setActiveResult(null);
  }

  function handleOpenInOriginality(source: string, output: string, lang: string) {
    setAuditReference(source);
    setAuditCandidate(output);
    setAuditLanguage(lang);
    setActiveTab('originality');
  }

  function handleRefineInChat(text: string, lang: string, toneProfile: ToneProfileId, context: string) {
    setChatLanguage(lang);
    setChatTone(toneProfile);
    setChatContext(context);
    setChatMode('reply-coach');
    setChatTurns([
      {
        id: `seed_chat_${Date.now()}`,
        role: 'assistant',
        content: text,
        timestamp: new Date().toISOString(),
        empathyCue: 'Imported from Studio',
        culturalInsight: 'Ask below to soften, shorten, translate, or adjust register for your reader.',
        suggestedFollowUps: ['Make it warmer', 'Shorten by 30%', 'Adjust for senior leadership'],
      },
    ]);
    setActiveTab('conversation');
  }

  function handleLoadHistoryIntoStudio(entry: HumanizeResult) {
    setSourceText(entry.sourceText);
    setSourceLanguage(entry.sourceLanguage);
    setTargetLanguage(entry.targetLanguage);
    setTone(entry.tone);
    setIntensity(entry.intensity);
    setContextBrief(entry.contextBrief);
    setActiveResult(entry);
    setActiveTab('studio');
  }

  function handleDeleteHistoryEntry(id: string) {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onNewDraft={handleNewDraft}
        onOpenSettings={() => setSettingsOpen(true)}
        serverHealth={serverHealth}
      />

      <div className="flex-1 w-full max-w-[1600px] mx-auto flex">
        {/* QuillBot-style Left Tool Rail on Desktop */}
        <aside
          aria-label="Workspace tools"
          className="hidden lg:flex flex-col justify-between w-[212px] shrink-0 border-r border-[#E2E8F0] bg-white px-3 py-5"
        >
          <nav className="space-y-1.5">
            {SIDEBAR_ITEMS.map(({ id, label, sublabel, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0]'
                      : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] border border-transparent'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      active ? 'bg-[#059669] text-white' : 'bg-[#F1F5F9] text-[#475569]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold truncate">{label}</span>
                    <span className="block text-[11px] text-[#64748B] truncate">{sublabel}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="pt-4 border-t border-[#F1F5F9] space-y-2">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#BFDBFE] transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F172A] truncate">Get Apps &amp; Extension</p>
                <p className="text-[11px] text-[#64748B] truncate">Win · Mac · Linux · Android</p>
              </div>
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
          {activeTab === 'studio' && (
            <StudioView
              sourceText={sourceText}
              onSourceTextChange={setSourceText}
              sourceLanguage={sourceLanguage}
              onSourceLanguageChange={setSourceLanguage}
              targetLanguage={targetLanguage}
              onTargetLanguageChange={setTargetLanguage}
              tone={tone}
              onToneChange={setTone}
              intensity={intensity}
              onIntensityChange={setIntensity}
              contextBrief={contextBrief}
              onContextBriefChange={setContextBrief}
              activeResult={activeResult}
              onResultChange={setActiveResult}
              onSaveToHistory={handleSaveToHistory}
              onOpenInOriginality={handleOpenInOriginality}
              onRefineInChat={handleRefineInChat}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeTab === 'conversation' && (
            <ConversationView
              turns={chatTurns}
              onTurnsChange={setChatTurns}
              targetLanguage={chatLanguage}
              onTargetLanguageChange={setChatLanguage}
              tone={chatTone}
              onToneChange={setChatTone}
              mode={chatMode}
              onModeChange={setChatMode}
              relationshipContext={chatContext}
              onRelationshipContextChange={setChatContext}
              onInspectMessageOriginality={handleOpenInOriginality}
            />
          )}

          {activeTab === 'originality' && (
            <OriginalityView
              referenceText={auditReference}
              onReferenceTextChange={setAuditReference}
              candidateText={auditCandidate}
              onCandidateTextChange={setAuditCandidate}
              targetLanguage={auditLanguage}
              onTargetLanguageChange={setAuditLanguage}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              entries={history}
              onLoadIntoStudio={handleLoadHistoryIntoStudio}
              onAuditEntry={(entry) =>
                handleOpenInOriginality(entry.sourceText, entry.humanizedText, entry.targetLanguage)
              }
              onDeleteEntry={handleDeleteHistoryEntry}
              onStartNewDraft={handleNewDraft}
            />
          )}
        </main>
      </div>

      <footer className="border-t border-[#E2E8F0] bg-white mt-auto">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>VerbaHuman — Free Zero-Key AI Humanizer &amp; AI Detection Studio</span>
          <span>Browser Neural AI · Burstiness &amp; 3-gram Plagiarism Verification</span>
        </div>
      </footer>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onHealthChange={setServerHealth}
      />

      <OfflineIndicator />
    </div>
  );
}
