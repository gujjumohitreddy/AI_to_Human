const DEFAULT_APP_URL = 'https://gujjumohitreddy.github.io/AI_to_Human';
const MENU_ID = 'verbahuman-humanize-selection';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Humanize with VerbaHuman',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId !== MENU_ID) return;
  const selected = (info.selectionText || '').trim();
  if (!selected) return;

  chrome.storage.local.set({ pendingSelectionText: selected });
  chrome.storage.sync.get(['verbaHumanUrl'], (res) => {
    const baseUrl = (res.verbaHumanUrl || DEFAULT_APP_URL).replace(/\/+$/, '');
    const targetUrl = `${baseUrl}/#text=${encodeURIComponent(selected)}`;
    chrome.tabs.create({ url: targetUrl });
  });
});
