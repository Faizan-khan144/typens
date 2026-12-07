/**
 * TypeLens — background service worker
 *
 * Keeps the toolbar badge in sync and handles the keyboard shortcut.
 * All state lives in chrome.storage.local so content scripts can react to it.
 */
const STORAGE_KEY = 'typensEnabled';

async function syncBadge(enabled: boolean): Promise<void> {
  try {
    await chrome.action.setBadgeBackgroundColor({ color: '#4F46E5' });
    await chrome.action.setBadgeText({ text: enabled ? 'ON' : '' });
    await chrome.action.setTitle({
      title: enabled
        ? 'TypeLens — inspector ON (Alt+Shift+T to stop)'
        : 'TypeLens — typography inspector',
    });
  } catch {
    /* badge APIs can fail momentarily; ignore */
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void (async () => {
    const data = await chrome.storage.local.get(STORAGE_KEY);
    await syncBadge(Boolean(data[STORAGE_KEY]));
  })();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[STORAGE_KEY]) return;
  void syncBadge(Boolean(changes[STORAGE_KEY].newValue));
});

chrome.commands.onCommand.addListener((command) => {
  void (async () => {
    if (command !== 'toggle-typens') return;
    const data = await chrome.storage.local.get(STORAGE_KEY);
    await chrome.storage.local.set({ [STORAGE_KEY]: !data[STORAGE_KEY] });
  })();
});
