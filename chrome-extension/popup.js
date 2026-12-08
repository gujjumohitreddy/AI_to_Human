const DEFAULT_APP_URL = 'https://gujjumohitreddy.github.io/AI_to_Human';
const LOCAL_SERVER_URL = 'http://localhost:3000';

const appUrlInput = document.getElementById('appUrl');
const apiKeyInput = document.getElementById('apiKeyInput');
const toggleSetupBtn = document.getElementById('toggleSetupBtn');
const setupPanel = document.getElementById('setupPanel');
const useWebBtn = document.getElementById('useWebBtn');
const useLocalBtn = document.getElementById('useLocalBtn');
const healthPill = document.getElementById('healthPill');

const toneSelect = document.getElementById('toneSelect');
const intensitySelect = document.getElementById('intensitySelect');
const langSelect = document.getElementById('langSelect');
const draftTextInput = document.getElementById('draftText');
const grabBtn = document.getElementById('grabBtn');
const humanizeBtn = document.getElementById('humanizeBtn');

const outputPanel = document.getElementById('outputPanel');
const outputText = document.getElementById('outputText');
const metricsLeft = document.getElementById('metricsLeft');
const metricsRight = document.getElementById('metricsRight');
const copyBtn = document.getElementById('copyBtn');
const replaceBtn = document.getElementById('replaceBtn');
const openBtn = document.getElementById('openBtn');
const statusEl = document.getElementById('status');

function setStatus(msg, type = '') {
  statusEl.textContent = msg;
  statusEl.className = type;
}

function getCleanBaseUrl() {
  return (appUrlInput.value.trim() || DEFAULT_APP_URL).replace(/\/+$/, '');
}

function setHealthBadge(state, label) {
  healthPill.className = `pill ${state}`;
  healthPill.innerHTML = `<span class="dot"></span>${label}`;
}

function isStaticUrl(url) {
  return url.includes('github.io');
}

async function checkConnection() {
  const baseUrl = getCleanBaseUrl();
  if (isStaticUrl(baseUrl)) {
    setHealthBadge('ok', 'Free Ready');
    return;
  }
  const key = apiKeyInput.value.trim();
  try {
    const headers = { Accept: 'application/json' };
    if (key) headers['X-Gemini-Api-Key'] = key;
    const res = await fetch(`${baseUrl}/api/health`, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.ok && data.hasKey) {
      setHealthBadge('ok', 'AI + Free');
    } else {
      setHealthBadge('ok', 'Free Ready');
    }
  } catch {
    setHealthBadge('ok', 'Offline Free');
  }
}

chrome.storage.sync.get(['verbaHumanUrl', 'tone', 'intensity', 'targetLanguage'], (syncRes) => {
  appUrlInput.value = syncRes.verbaHumanUrl || DEFAULT_APP_URL;
  if (syncRes.tone) toneSelect.value = syncRes.tone;
  if (syncRes.intensity) intensitySelect.value = syncRes.intensity;
  if (syncRes.targetLanguage) langSelect.value = syncRes.targetLanguage;

  chrome.storage.local.get(['geminiApiKey', 'pendingSelectionText'], (localRes) => {
    if (localRes.geminiApiKey) apiKeyInput.value = localRes.geminiApiKey;
    if (localRes.pendingSelectionText && !draftTextInput.value.trim()) {
      draftTextInput.value = localRes.pendingSelectionText;
      chrome.storage.local.remove(['pendingSelectionText']);
    }
    void checkConnection();
  });
});

toggleSetupBtn.addEventListener('click', () => {
  setupPanel.classList.toggle('hidden');
});

useWebBtn.addEventListener('click', () => {
  appUrlInput.value = DEFAULT_APP_URL;
  chrome.storage.sync.set({ verbaHumanUrl: DEFAULT_APP_URL });
  setStatus('Using live GitHub Pages Web URL.', 'ok');
  void checkConnection();
});

useLocalBtn.addEventListener('click', () => {
  appUrlInput.value = LOCAL_SERVER_URL;
  chrome.storage.sync.set({ verbaHumanUrl: LOCAL_SERVER_URL });
  setStatus('Switched to local server (http://localhost:3000).', 'ok');
  void checkConnection();
});

appUrlInput.addEventListener('change', () => {
  const cleanUrl = getCleanBaseUrl();
  appUrlInput.value = cleanUrl;
  chrome.storage.sync.set({ verbaHumanUrl: cleanUrl });
  setStatus('Saved Web App URL.', 'ok');
  void checkConnection();
});

apiKeyInput.addEventListener('change', () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    chrome.storage.local.set({ geminiApiKey: key });
    setStatus('Saved optional API key.', 'ok');
  } else {
    chrome.storage.local.remove(['geminiApiKey']);
    setStatus('Cleared API key — Free Mode active.');
  }
  void checkConnection();
});

for (const [el, key] of [
  [toneSelect, 'tone'],
  [intensitySelect, 'intensity'],
  [langSelect, 'targetLanguage'],
]) {
  el.addEventListener('change', () => {
    chrome.storage.sync.set({ [key]: el.value });
  });
}

grabBtn.addEventListener('click', async () => {
  setStatus('');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const active = document.activeElement;
        if (
          active &&
          (active.tagName === 'TEXTAREA' ||
            (active.tagName === 'INPUT' && active.type === 'text'))
        ) {
          const start = active.selectionStart ?? 0;
          const end = active.selectionEnd ?? 0;
          if (end > start) {
            return active.value.slice(start, end);
          }
          if (active.value?.trim()) {
            return active.value;
          }
        }
        return window.getSelection()?.toString() || '';
      },
    });
    const selected = results?.[0]?.result?.trim() || '';
    if (selected) {
      draftTextInput.value = selected;
      setStatus('Captured text from active page.', 'ok');
    } else {
      setStatus('No text selected or focused on the page.');
    }
  } catch {
    setStatus('Paste your text above (this page restricts script access).');
  }
});

function renderResult(data) {
  outputText.value = data.humanizedText || '';
  outputPanel.classList.remove('hidden');
  const orig = data.outputReport?.originalityScore?.toFixed(1) ?? '95.0';
  const aiRisk = data.outputReport?.aiLikelihoodScore ?? 14;
  const modeTag = data.modeUsed === 'gemini' ? `${data.passesUsed || 1}-pass AI` : 'Zero-Key Free';
  metricsLeft.textContent = `${orig}% original · ${modeTag}`;
  metricsRight.textContent = `Est. AI risk: ${aiRisk}%`;
  setStatus('Ready to copy or replace on page.', 'ok');
}

async function runHumanize() {
  const text = draftTextInput.value.trim();
  if (!text) {
    setStatus('Paste or grab text first.', 'err');
    return;
  }

  const baseUrl = getCleanBaseUrl();
  const apiKey = apiKeyInput.value.trim();
  chrome.storage.sync.set({ verbaHumanUrl: baseUrl });

  humanizeBtn.disabled = true;
  humanizeBtn.textContent = 'Humanizing…';

  try {
    if (!isStaticUrl(baseUrl)) {
      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (apiKey) headers['X-Gemini-Api-Key'] = apiKey;

      const response = await fetch(`${baseUrl}/api/humanize`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text,
          targetLanguage: langSelect.value,
          tone: toneSelect.value,
          intensity: intensitySelect.value,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        renderResult(data);
        return;
      }
    }

    // Direct built-in zero-key engine fallback (always works offline & on static hosts)
    const freeData = window.VerbaHumanFree.humanize(text, {
      tone: toneSelect.value,
      intensity: intensitySelect.value,
    });
    renderResult(freeData);
  } catch {
    const freeData = window.VerbaHumanFree.humanize(text, {
      tone: toneSelect.value,
      intensity: intensitySelect.value,
    });
    renderResult(freeData);
  } finally {
    humanizeBtn.disabled = false;
    humanizeBtn.textContent = 'Humanize Free';
  }
}

humanizeBtn.addEventListener('click', () => {
  void runHumanize();
});

copyBtn.addEventListener('click', async () => {
  const val = outputText.value.trim();
  if (!val) return;
  try {
    await navigator.clipboard.writeText(val);
    copyBtn.textContent = 'Copied!';
    setTimeout(() => {
      copyBtn.textContent = 'Copy';
    }, 1500);
  } catch {
    setStatus('Copy failed — select and copy from the box above.', 'err');
  }
});

replaceBtn.addEventListener('click', async () => {
  const val = outputText.value.trim();
  if (!val) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const res = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      args: [val],
      func: (replacementText) => {
        const active = document.activeElement;
        if (
          active &&
          (active.tagName === 'TEXTAREA' ||
            (active.tagName === 'INPUT' && active.type === 'text'))
        ) {
          const start = active.selectionStart ?? 0;
          const end = active.selectionEnd ?? active.value.length;
          if (end > start) {
            active.setRangeText(replacementText, start, end, 'select');
          } else {
            active.value = replacementText;
          }
          active.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        }
        if (active && active.isContentEditable) {
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            sel.deleteFromDocument();
            sel.getRangeAt(0).insertNode(document.createTextNode(replacementText));
            active.dispatchEvent(new Event('input', { bubbles: true }));
            return true;
          }
        }
        return false;
      },
    });
    if (res?.[0]?.result) {
      setStatus('Replaced text on page.', 'ok');
    } else {
      setStatus('Click inside a text box on the page first, or use Copy.');
    }
  } catch {
    setStatus('Page blocked direct edit — click Copy and paste manually.', 'err');
  }
});

openBtn.addEventListener('click', () => {
  const baseUrl = getCleanBaseUrl();
  chrome.storage.sync.set({ verbaHumanUrl: baseUrl });
  const text = (draftTextInput.value || outputText.value).trim();
  const targetUrl = text ? `${baseUrl}/#text=${encodeURIComponent(text)}` : baseUrl;
  chrome.tabs.create({ url: targetUrl });
});
