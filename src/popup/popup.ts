import { assessUrl } from '../shared/detector';
import { OFFICIAL_REGISTRY } from '../shared/registry';
import {
  addToAllowlist,
  addToBlocklist,
  getSettings,
  removeFromLists,
  saveSettings,
} from '../shared/storage';
import type { DomainAssessment, GuardSettings, TrustStatus } from '../shared/types';

function badgeLabel(status: TrustStatus): string {
  switch (status) {
    case 'verified':
      return 'Verified Official';
    case 'ecosystem_listed':
      return 'Listed in Docs';
    case 'trusted_custom':
      return 'Trusted (Custom)';
    case 'local_dev':
      return 'Local Dev';
    case 'warning':
      return 'Caution';
    case 'danger':
      return 'Phishing Alert';
    default:
      return 'Unlisted';
  }
}

function renderStatusCard(assessment: DomainAssessment, settings: GuardSettings): void {
  const card = document.getElementById('status-card')!;
  const badge = document.getElementById('status-badge')!;
  const host = document.getElementById('status-host')!;
  const title = document.getElementById('status-title')!;
  const reasonsEl = document.getElementById('status-reasons')!;
  const actionsEl = document.getElementById('status-actions')!;

  card.className = `status-card status-${assessment.status}`;
  badge.textContent = badgeLabel(assessment.status);
  host.textContent = assessment.hostname || 'Browser page';
  title.textContent = assessment.title;

  reasonsEl.replaceChildren();
  for (const reason of assessment.reasons) {
    const li = document.createElement('li');
    li.textContent = reason;
    reasonsEl.appendChild(li);
  }

  actionsEl.replaceChildren();
  if (assessment.recommendedUrl && (assessment.status === 'danger' || assessment.status === 'warning')) {
    const officialBtn = document.createElement('a');
    officialBtn.className = 'btn btn-primary';
    officialBtn.textContent = 'Open Official Site';
    officialBtn.href = assessment.recommendedUrl;
    officialBtn.target = '_blank';
    officialBtn.rel = 'noopener noreferrer';
    actionsEl.appendChild(officialBtn);
  }

  if (
    assessment.hostname &&
    assessment.status !== 'verified' &&
    assessment.status !== 'ecosystem_listed' &&
    assessment.status !== 'local_dev'
  ) {
    const inAllow = settings.allowlist.includes(assessment.hostname);
    const inBlock = settings.blocklist.includes(assessment.hostname);

    if (inAllow || inBlock) {
      const resetBtn = document.createElement('button');
      resetBtn.className = 'btn btn-ghost';
      resetBtn.textContent = inAllow ? 'Remove from Allowlist' : 'Unblock Domain';
      resetBtn.addEventListener('click', async () => {
        await removeFromLists(assessment.hostname);
        await refreshAll();
      });
      actionsEl.appendChild(resetBtn);
    } else {
      const trustBtn = document.createElement('button');
      trustBtn.className = 'btn btn-ghost';
      trustBtn.textContent = 'Trust Domain';
      trustBtn.addEventListener('click', async () => {
        await addToAllowlist(assessment.hostname);
        await refreshAll();
      });

      const blockBtn = document.createElement('button');
      blockBtn.className = 'btn btn-danger';
      blockBtn.textContent = 'Block Domain';
      blockBtn.addEventListener('click', async () => {
        await addToBlocklist(assessment.hostname);
        await refreshAll();
      });

      actionsEl.appendChild(trustBtn);
      actionsEl.appendChild(blockBtn);
    }
  }
}

function renderOfficialLinks(filter = ''): void {
  const container = document.getElementById('official-list')!;
  const q = filter.trim().toLowerCase();
  const entries = OFFICIAL_REGISTRY.filter(
    (e) =>
      !q ||
      e.name.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      e.hostname.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q)
  );

  container.replaceChildren();
  if (entries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-note';
    empty.textContent = 'No official links match your filter.';
    container.appendChild(empty);
    return;
  }

  for (const entry of entries) {
    const link = document.createElement('a');
    link.className = 'link-item';
    link.href = entry.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';

    const left = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'link-name';
    name.textContent = entry.name;
    const desc = document.createElement('div');
    desc.className = 'link-desc';
    desc.textContent = entry.description;
    left.appendChild(name);
    left.appendChild(desc);

    const cat = document.createElement('span');
    cat.className = 'link-cat';
    cat.textContent = entry.tier === 'official' ? entry.category : 'docs';

    link.appendChild(left);
    link.appendChild(cat);
    container.appendChild(link);
  }
}

function renderListChips(containerId: string, domains: string[]): void {
  const container = document.getElementById(containerId)!;
  container.replaceChildren();

  if (domains.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'empty-note';
    empty.textContent = 'None added yet.';
    container.appendChild(empty);
    return;
  }

  for (const domain of domains) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = domain;

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.title = `Remove ${domain}`;
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', async () => {
      await removeFromLists(domain);
      await refreshAll();
    });

    chip.appendChild(removeBtn);
    container.appendChild(chip);
  }
}

function renderSettings(settings: GuardSettings): void {
  const bannerToggle = document.getElementById('toggle-banner') as HTMLInputElement;
  const walletToggle = document.getElementById('toggle-wallet-guard') as HTMLInputElement;

  bannerToggle.checked = settings.bannerEnabled;
  walletToggle.checked = settings.walletGuardEnabled;

  renderListChips('allowlist-items', settings.allowlist);
  renderListChips('blocklist-items', settings.blocklist);
}

async function refreshAll(): Promise<void> {
  const response = (await chrome.runtime.sendMessage({ type: 'GET_TAB_ASSESSMENT' })) as
    | { assessment: DomainAssessment; settings: GuardSettings }
    | undefined;

  const settings = response?.settings ?? (await getSettings());
  const assessment = response?.assessment ?? assessUrl('', settings);

  renderStatusCard(assessment, settings);
  renderSettings(settings);
  await chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' }).catch(() => {});
}

function setupTabs(): void {
  const tabs = document.querySelectorAll<HTMLButtonElement>('.tab');
  const panels = document.querySelectorAll<HTMLElement>('.panel');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      panels.forEach((panel) => {
        panel.classList.toggle('active', panel.id === `panel-${target}`);
      });
    });
  });
}

function setupUrlChecker(): void {
  const input = document.getElementById('check-input') as HTMLInputElement;
  const btn = document.getElementById('check-btn') as HTMLButtonElement;
  const resultEl = document.getElementById('check-result')!;

  const runCheck = async () => {
    let value = input.value.trim();
    if (!value) return;
    if (!/^https?:\/\//i.test(value)) {
      value = `https://${value}`;
    }

    const settings = await getSettings();
    const res = assessUrl(value, settings);
    resultEl.className = `check-result status-${res.status}`;
    resultEl.replaceChildren();

    if (res.hostname) {
      const hostEl = document.createElement('div');
      hostEl.className = 'check-host';
      hostEl.textContent = `Real host: ${res.hostname}`;
      resultEl.appendChild(hostEl);
    }

    const top = document.createElement('div');
    top.style.fontWeight = '700';
    top.style.marginBottom = '4px';
    top.textContent = `${badgeLabel(res.status)} — ${res.title}`;
    resultEl.appendChild(top);

    for (const reason of res.reasons) {
      const p = document.createElement('div');
      p.style.color = '#cbd5e1';
      p.style.marginTop = '2px';
      p.textContent = `• ${reason}`;
      resultEl.appendChild(p);
    }

    if (res.recommendedUrl) {
      const link = document.createElement('a');
      link.href = res.recommendedUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.display = 'inline-block';
      link.style.marginTop = '8px';
      link.style.color = '#38bdf8';
      link.textContent = `Official link: ${res.recommendedUrl}`;
      resultEl.appendChild(link);
    }
  };

  btn.addEventListener('click', () => void runCheck());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') void runCheck();
  });
}

function setupSettingsHandlers(): void {
  const bannerToggle = document.getElementById('toggle-banner') as HTMLInputElement;
  const walletToggle = document.getElementById('toggle-wallet-guard') as HTMLInputElement;

  bannerToggle.addEventListener('change', async () => {
    const settings = await getSettings();
    settings.bannerEnabled = bannerToggle.checked;
    await saveSettings(settings);
  });

  walletToggle.addEventListener('change', async () => {
    const settings = await getSettings();
    settings.walletGuardEnabled = walletToggle.checked;
    await saveSettings(settings);
  });
}

async function init(): Promise<void> {
  setupTabs();
  renderOfficialLinks();
  setupUrlChecker();
  setupSettingsHandlers();

  const search = document.getElementById('link-search') as HTMLInputElement;
  search.addEventListener('input', () => renderOfficialLinks(search.value));

  await refreshAll();
}

void init();
