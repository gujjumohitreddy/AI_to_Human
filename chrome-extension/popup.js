const DEFAULT_APP_URL =
  'https://ais-pre-m6qajj56mwazu2k3pn7pea-1075281013591.asia-southeast1.run.app';

const appUrlInput = document.getElementById('appUrl');
const draftTextInput = document.getElementById('draftText');
const grabBtn = document.getElementById('grabBtn');
const openBtn = document.getElementById('openBtn');
const statusEl = document.getElementById('status');

chrome.storage.sync.get(['verbaHumanUrl'], (res) => {
  appUrlInput.value = res.verbaHumanUrl || DEFAULT_APP_URL;
});

appUrlInput.addEventListener('change', () => {
  const cleanUrl = appUrlInput.value.trim().replace(/\/+$/, '');
  if (cleanUrl) {
    chrome.storage.sync.set({ verbaHumanUrl: cleanUrl });
    statusEl.textContent = 'Saved Web App URL.';
  }
});

grabBtn.addEventListener('click', async () => {
  statusEl.textContent = '';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => window.getSelection()?.toString() || '',
    });
    const selected = results?.[0]?.result?.trim() || '';
    if (selected) {
      draftTextInput.value = selected;
      statusEl.textContent = 'Captured selected text from page.';
    } else {
      statusEl.textContent = 'No text highlighted on the active page.';
    }
  } catch {
    statusEl.textContent = 'Paste your text directly above (page blocked script access).';
  }
});

openBtn.addEventListener('click', () => {
  const baseUrl = (appUrlInput.value.trim() || DEFAULT_APP_URL).replace(/\/+$/, '');
  chrome.storage.sync.set({ verbaHumanUrl: baseUrl });
  const text = draftTextInput.value.trim();
  const targetUrl = text ? `${baseUrl}/?text=${encodeURIComponent(text)}` : baseUrl;
  chrome.tabs.create({ url: targetUrl });
});
