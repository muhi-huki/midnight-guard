import { assessUrl } from '../shared/detector';
import { getSettings } from '../shared/storage';
import type { DomainAssessment, TrustStatus } from '../shared/types';

function badgeStyleForStatus(status: TrustStatus): { text: string; color: string; textColor: string } {
  switch (status) {
    case 'verified':
      return { text: 'OK', color: '#10b981', textColor: '#052e16' };
    case 'ecosystem_listed':
      return { text: 'DOC', color: '#6366f1', textColor: '#ffffff' };
    case 'trusted_custom':
      return { text: 'OK', color: '#0ea5e9', textColor: '#082f49' };
    case 'danger':
      return { text: '!!!', color: '#ef4444', textColor: '#ffffff' };
    case 'warning':
      return { text: '!', color: '#f59e0b', textColor: '#451a03' };
    default:
      return { text: '', color: '#475569', textColor: '#ffffff' };
  }
}

async function updateTabBadge(tabId: number, url?: string): Promise<DomainAssessment | null> {
  if (!url) {
    await chrome.action.setBadgeText({ tabId, text: '' });
    return null;
  }

  const settings = await getSettings();
  const assessment = assessUrl(url, settings);
  const { text, color, textColor } = badgeStyleForStatus(assessment.status);

  try {
    await chrome.action.setBadgeText({ tabId, text });
    if (text) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color });
      await chrome.action.setBadgeTextColor?.({ tabId, color: textColor });
    }
    await chrome.action.setTitle({
      tabId,
      title: `Midnight Guard — ${assessment.title}`,
    });
  } catch {
    // Tab may have closed before badge update completed
  }

  return assessment;
}

async function refreshActiveTab(): Promise<void> {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (activeTab?.id !== undefined) {
    await updateTabBadge(activeTab.id, activeTab.url);
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'loading' || changeInfo.status === 'complete') {
    void updateTabBadge(tabId, changeInfo.url ?? tab.url);
  }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  void chrome.tabs.get(tabId).then((tab) => updateTabBadge(tabId, tab.url)).catch(() => {});
});

chrome.storage.onChanged.addListener(() => {
  void refreshActiveTab();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'GET_TAB_ASSESSMENT') {
    void (async () => {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const settings = await getSettings();
      const url = activeTab?.url ?? '';
      const assessment = assessUrl(url, settings);
      sendResponse({ assessment, settings });
    })();
    return true;
  }

  if (message?.type === 'REFRESH_BADGE') {
    void refreshActiveTab().then(() => sendResponse({ ok: true }));
    return true;
  }

  return false;
});
