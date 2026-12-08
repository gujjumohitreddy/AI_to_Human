import { Settings } from 'lucide-react';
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
  { id: 'studio', label: 'Humanizer' },
  { id: 'conversation', label: 'Conversation' },
  { id: 'originality', label: 'Originality' },
  { id: 'history', label: 'History' },
];

export function TopBar({ activeTab, onSelectTab, onNewDraft, onOpenSettings, serverHealth }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E2E8F0]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('studio');
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] rounded-sm"
        >
          VerbaHuman
        </a>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  isActive
                    ? 'text-[#0F172A] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#1D4ED8]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Settings + Install App + Primary action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Free setup and multi-platform downloads"
            title="Apps, Downloads & Setup"
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#334155] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                serverHealth?.ok && serverHealth.hasKey ? 'bg-[#16A34A]' : 'bg-[#22C55E]'
              }`}
              aria-hidden="true"
            />
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Apps &amp; Setup</span>
          </button>
          <PWAInstallButton />
          <button
            type="button"
            onClick={onNewDraft}
            className="px-4 py-2 min-h-[38px] text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.99] rounded-lg transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            New Draft
          </button>
        </div>
      </div>

      {/* Mobile inline navigation (non-bloated, keeps sticky bar compact) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-[#E2E8F0] px-4 flex items-center gap-5 overflow-x-auto bg-white"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`relative py-2.5 min-h-[40px] text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F172A] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#1D4ED8]'
                  : 'text-[#475569]'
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
