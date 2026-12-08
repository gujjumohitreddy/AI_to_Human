import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, ExternalLink, Globe, KeyRound, RefreshCw, Server, X } from 'lucide-react';
import {
  checkServerHealth,
  getStoredApiBaseUrl,
  getStoredGeminiKey,
  isStaticClientOnlyHost,
  setStoredApiBaseUrl,
  setStoredGeminiKey,
  type ServerHealthStatus,
} from '../utils/apiClient';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onHealthChange?: (health: ServerHealthStatus | null) => void;
}

const RELEASE_BASE = 'https://github.com/gujjumohitreddy/AI_to_Human/releases/latest/download';
const LIVE_WEB_URL = 'https://gujjumohitreddy.github.io/AI_to_Human/';

const DOWNLOAD_LINKS = [
  {
    label: 'Windows',
    detail: 'Desktop Launcher (.zip)',
    href: `${RELEASE_BASE}/VerbaHuman-Windows-v2.0.0.zip`,
  },
  {
    label: 'macOS',
    detail: 'Mac App Launcher (.zip)',
    href: `${RELEASE_BASE}/VerbaHuman-macOS-v2.0.0.zip`,
  },
  {
    label: 'Linux',
    detail: 'Desktop Bundle (.tar.gz)',
    href: `${RELEASE_BASE}/VerbaHuman-Linux-v2.0.0.tar.gz`,
  },
  {
    label: 'Android',
    detail: 'PWA + Offline Bundle (.zip)',
    href: `${RELEASE_BASE}/VerbaHuman-Android-PWA-v2.0.0.zip`,
  },
  {
    label: 'Chrome Extension',
    detail: 'Manifest V3 (.zip)',
    href: `${RELEASE_BASE}/VerbaHuman-Chrome-Extension-v2.0.0.zip`,
  },
];

export function SettingsModal({ isOpen, onClose, onHealthChange }: SettingsModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [health, setHealth] = useState<ServerHealthStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(getStoredGeminiKey());
    setApiBaseUrl(getStoredApiBaseUrl());
    setStatusMessage(null);
    void runHealthCheck();
  }, [isOpen]);

  async function runHealthCheck() {
    if (isStaticClientOnlyHost()) {
      setHealth(null);
      return;
    }
    setChecking(true);
    try {
      const res = await checkServerHealth();
      setHealth(res);
      onHealthChange?.(res);
    } catch {
      setHealth(null);
      onHealthChange?.(null);
    } finally {
      setChecking(false);
    }
  }

  async function handleSave() {
    setStoredGeminiKey(apiKey);
    setStoredApiBaseUrl(apiBaseUrl);
    setStatusMessage('Saved settings. Zero-key Free Mode remains active automatically.');
    await runHealthCheck();
  }

  function handleClear() {
    setApiKey('');
    setApiBaseUrl('');
    setStoredGeminiKey('');
    setStoredApiBaseUrl('');
    setStatusMessage('Reset to default Zero-Key Free Mode.');
    void runHealthCheck();
  }

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-xl bg-white border border-[#E2E8F0] shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-3 bg-[#FAFBFD]">
          <div>
            <h2 id="settings-modal-title" className="font-display text-base font-bold text-[#0F172A]">
              Apps, Downloads &amp; Free Zero-Key Setup
            </h2>
            <p className="text-xs text-[#64748B]">
              100% free with zero API keys required across Web URL, Localhost, Desktop, Android, and Extension.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto text-sm">
          {/* Live Status Banner */}
          <div className="p-3.5 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] flex items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#166534]">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-[#15803D]" aria-hidden="true" />
                <span>
                  {health?.ok && health.hasKey
                    ? 'Free Mode + Gemini AI Connected'
                    : 'Free Zero-Key Mode Active · Ready to Use'}
                </span>
              </div>
              <p className="text-xs text-[#15803D] font-mono truncate">
                Origin: {apiBaseUrl.trim() || currentOrigin}
              </p>
            </div>

            {!isStaticClientOnlyHost() && (
              <button
                type="button"
                onClick={() => void runHealthCheck()}
                disabled={checking}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#166534] bg-white border border-[#BBF7D0] hover:border-[#86EFAC] rounded-md cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
                Check
              </button>
            )}
          </div>

          {/* Direct Web URL & All Platform Downloads */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                Direct Web URL &amp; Platform Downloads
              </h3>
              <a
                href={LIVE_WEB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open Web App
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DOWNLOAD_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#93C5FD] bg-[#FAFBFD] hover:bg-[#EFF6FF] transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#0F172A]">{item.label}</p>
                    <p className="text-[11px] text-[#64748B]">{item.detail}</p>
                  </div>
                  <Download className="w-4 h-4 text-[#1D4ED8] shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Optional Advanced AI Enhancement */}
          <details className="border border-[#E2E8F0] rounded-lg p-3.5 bg-[#FAFBFD]">
            <summary className="text-xs font-semibold text-[#0F172A] cursor-pointer select-none">
              Optional: Add Gemini API Key or Custom Server (Not Required)
            </summary>

            <div className="mt-3 space-y-3">
              <div className="space-y-1">
                <label htmlFor="settings-gemini-key" className="flex items-center gap-1.5 text-xs font-medium text-[#334155]">
                  <KeyRound className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  Optional Gemini API Key
                </label>
                <input
                  id="settings-gemini-key"
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Leave blank to use free zero-key mode"
                  className="w-full h-9 px-3 text-xs font-mono text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="settings-backend-url" className="flex items-center gap-1.5 text-xs font-medium text-[#334155]">
                  <Server className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  Optional Backend Server URL
                </label>
                <input
                  id="settings-backend-url"
                  type="url"
                  value={apiBaseUrl}
                  onChange={(e) => setApiBaseUrl(e.target.value)}
                  placeholder="http://localhost:3000 (leave blank for built-in free engine)"
                  className="w-full h-9 px-3 text-xs font-mono text-[#0F172A] bg-white border border-[#E2E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              {statusMessage && (
                <p className="text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-lg px-3 py-2">
                  {statusMessage}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="flex-1 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white cursor-pointer"
                >
                  Save Optional Settings
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-3.5 py-2 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#94A3B8] text-xs font-medium text-[#475569] cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>,
    document.body
  );
}
