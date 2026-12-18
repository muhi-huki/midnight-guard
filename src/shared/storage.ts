import { DEFAULT_SETTINGS, type GuardSettings } from './types';
import { normalizeHostname } from './detector';

const STORAGE_KEY = 'midnightGuardSettings';

export async function getSettings(): Promise<GuardSettings> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) {
    return { ...DEFAULT_SETTINGS };
  }
  const result = await chrome.storage.local.get(STORAGE_KEY);
  const stored = result[STORAGE_KEY] as Partial<GuardSettings> | undefined;
  return {
    bannerEnabled: stored?.bannerEnabled ?? DEFAULT_SETTINGS.bannerEnabled,
    walletGuardEnabled: stored?.walletGuardEnabled ?? DEFAULT_SETTINGS.walletGuardEnabled,
    allowlist: Array.isArray(stored?.allowlist) ? stored.allowlist : [],
    blocklist: Array.isArray(stored?.blocklist) ? stored.blocklist : [],
  };
}

export async function saveSettings(settings: GuardSettings): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.storage?.local) return;
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}

export async function addToAllowlist(hostname: string): Promise<GuardSettings> {
  const norm = normalizeHostname(hostname);
  const settings = await getSettings();
  settings.blocklist = settings.blocklist.filter((d) => normalizeHostname(d) !== norm);
  if (!settings.allowlist.includes(norm)) {
    settings.allowlist.push(norm);
  }
  await saveSettings(settings);
  return settings;
}

export async function addToBlocklist(hostname: string): Promise<GuardSettings> {
  const norm = normalizeHostname(hostname);
  const settings = await getSettings();
  settings.allowlist = settings.allowlist.filter((d) => normalizeHostname(d) !== norm);
  if (!settings.blocklist.includes(norm)) {
    settings.blocklist.push(norm);
  }
  await saveSettings(settings);
  return settings;
}

export async function removeFromLists(hostname: string): Promise<GuardSettings> {
  const norm = normalizeHostname(hostname);
  const settings = await getSettings();
  settings.allowlist = settings.allowlist.filter((d) => normalizeHostname(d) !== norm);
  settings.blocklist = settings.blocklist.filter((d) => normalizeHostname(d) !== norm);
  await saveSettings(settings);
  return settings;
}
