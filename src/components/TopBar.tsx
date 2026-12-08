import { Download, FilePlus2, Sparkles } from 'lucide-react';
import type { AppTab } from '../types';
import type { ServerHealthStatus } from '../utils/apiClient';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onNewDraft: () => void;
  onOpenSettings: () => void;
  serverHealth: ServerHealthStatus | null;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string }> = [
  { id: 'studio', label: 'AI Humanizer' },
  { id: 'originality', label: 'AI & Plagiarism Check' },
  { id: 'conversation', label: 'Reply Coach' },
  { id: 'history', label: 'Saved History' },
];

export function TopBar({ activeTab, onSelectTab, onNewDraft, onOpenSettings, serverHealth }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Brand + Free Zero-Key Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('studio');
            }}
            className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 rounded-sm"
          >
            <span className="w-7 h-7 rounded-lg bg-[#059669] text-white inline-flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            VerbaHuman
          </a>

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
            {serverHealth?.ok && serverHealth.hasKey ? 'Free + Cloud AI' : '100% Free · No API Key'}
          </span>
        </div>

        {/* Right Actions: Downloads / App / New Draft */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Apps, Downloads and Setup"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#334155] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
            <span className="hidden sm:inline">Apps &amp; Downloads</span>
            <span className="sm:hidden">Apps</span>
          </button>
          <PWAInstallButton />
          <button
            type="button"
            onClick={onNewDraft}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] text-xs sm:text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] active:scale-[0.99] rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            New Draft
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Compact Tab Bar (Desktop uses Left Tool Rail) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden border-t border-[#E2E8F0] px-4 flex items-center gap-5 overflow-x-auto bg-white"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2.5 min-h-[40px] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#059669] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#059669]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
