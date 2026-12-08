import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#334155] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        Install App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#334155] hover:text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        {isIOS ? 'Install on iOS' : 'Install App'}
      </button>

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-xl bg-white border border-[#E2E8F0] p-5 space-y-4 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 id="pwa-install-title" className="font-display text-base font-bold text-[#0F172A]">
                  {isIOS ? 'Install VerbaHuman on iPhone / iPad' : 'Install VerbaHuman App'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {isIOS ? (
                <ol className="text-sm text-[#475569] space-y-2 list-decimal list-inside leading-relaxed">
                  <li>Open this Web Link URL in Safari.</li>
                  <li>
                    Tap the <strong className="text-[#0F172A]">Share</strong> button in the browser bar.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-[#0F172A]">Add to Home Screen</strong>.
                  </li>
                </ol>
              ) : (
                <div className="space-y-3 text-sm text-[#475569] leading-relaxed">
                  <p>
                    Open the app directly in Chrome (outside an embedded preview frame) to install it as a standalone Android or desktop app:
                  </p>
                  <ol className="space-y-1.5 list-decimal list-inside">
                    <li>
                      <strong className="text-[#0F172A]">Android Chrome:</strong> Tap the browser menu (⋮) and choose <strong className="text-[#0F172A]">Install app</strong> / <strong className="text-[#0F172A]">Add to Home screen</strong>.
                    </li>
                    <li>
                      <strong className="text-[#0F172A]">Desktop Chrome / Edge:</strong> Click the install icon in the address bar or choose <strong className="text-[#0F172A]">Cast, save, and share → Install page as app</strong>.
                    </li>
                  </ol>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2 min-h-[40px] rounded-lg bg-[#0F172A] hover:bg-[#1E293B] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-medium text-white border border-[#334155]"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
      Offline mode · Saved history and local analysis still work
    </div>
  );
}
