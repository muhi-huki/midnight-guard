import { assessUrl } from '../shared/detector';
import { getSettings } from '../shared/storage';
import type { DomainAssessment, GuardSettings, WalletGuardDecision, WalletGuardEvent } from '../shared/types';

const HOST_ID = 'midnight-guard-shadow-host';

let shadowRoot: ShadowRoot | null = null;
let currentAssessment: DomainAssessment | null = null;
let currentSettings: GuardSettings | null = null;
let bannerDismissed = false;
let activeModal: { requestId: string; finish: (allow: boolean) => void } | null = null;

function getClosedShadowRoot(): ShadowRoot {
  if (shadowRoot && shadowRoot.host.isConnected) {
    return shadowRoot;
  }

  const existingHost = document.getElementById(HOST_ID);
  if (existingHost) existingHost.remove();

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.all = 'initial';
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '100%';
  host.style.zIndex = '2147483647';
  host.style.pointerEvents = 'none';
  (document.documentElement || document.body).appendChild(host);

  // Closed shadow root prevents page scripts from reading or clicking UI inside it
  shadowRoot = host.attachShadow({ mode: 'closed' });
  return shadowRoot;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderBanner(assessment: DomainAssessment): void {
  // Only render top banner in the top-level window (avoid stacking in iframes)
  if (window !== window.top) return;
  if (bannerDismissed) return;
  if (assessment.status !== 'danger' && assessment.status !== 'warning') return;

  const root = getClosedShadowRoot();
  const existing = root.getElementById('mg-banner');
  if (existing) existing.remove();

  const isDanger = assessment.status === 'danger';
  const bg = isDanger ? '#7f1d1d' : '#78350f';
  const border = isDanger ? '#ef4444' : '#f59e0b';
  const badgeBg = isDanger ? '#ef4444' : '#f59e0b';
  const badgeText = isDanger ? 'PHISHING WARNING' : 'UNVERIFIED DOMAIN';

  const container = el('div');
  container.id = 'mg-banner';

  const style = document.createElement('style');
  style.textContent = `
    .mg-bar {
      pointer-events: auto;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: ${bg};
      color: #f8fafc;
      border-bottom: 2px solid ${border};
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.35);
      font-size: 13px;
      line-height: 1.4;
    }
    .mg-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .mg-badge {
      background: ${badgeBg};
      color: #0f172a;
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.04em;
      padding: 3px 8px;
      border-radius: 999px;
    }
    .mg-reason {
      color: #e2e8f0;
    }
    .mg-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .mg-btn {
      cursor: pointer;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
    }
    .mg-btn-primary {
      background: #38bdf8;
      color: #0f172a;
    }
    .mg-btn-primary:hover {
      background: #7dd3fc;
    }
    .mg-btn-ghost {
      background: rgba(255,255,255,0.14);
      color: #f8fafc;
    }
    .mg-btn-ghost:hover {
      background: rgba(255,255,255,0.24);
    }
  `;

  const bar = el('div', 'mg-bar');
  bar.setAttribute('role', 'alert');

  const left = el('div', 'mg-left');
  left.append(
    el('span', 'mg-badge', badgeText),
    el('strong', undefined, 'Midnight Guard:'),
    el('span', 'mg-reason', assessment.reasons[0] ?? assessment.title)
  );

  const actions = el('div', 'mg-actions');
  if (assessment.recommendedUrl) {
    const officialLink = el('a', 'mg-btn mg-btn-primary', 'Go to Official Site');
    officialLink.href = assessment.recommendedUrl;
    officialLink.rel = 'noopener noreferrer';
    actions.appendChild(officialLink);
  }

  const dismissBtn = el('button', 'mg-btn mg-btn-ghost', 'Dismiss');
  dismissBtn.type = 'button';
  dismissBtn.addEventListener('click', () => {
    bannerDismissed = true;
    container.remove();
  });
  actions.appendChild(dismissBtn);

  bar.append(left, actions);
  container.append(style, bar);
  root.appendChild(container);
}

function createMetaRow(keyText: string, valText: string): HTMLDivElement {
  const row = el('div', 'mg-row');
  row.append(el('span', 'mg-key', keyText), el('span', 'mg-val', valText));
  return row;
}

function showWalletConfirmModal(
  event: WalletGuardEvent,
  assessment: DomainAssessment
): Promise<boolean> {
  // If a previous prompt is still open, explicitly reject it before replacing it
  if (activeModal) {
    activeModal.finish(false);
  }

  return new Promise((resolve) => {
    const root = getClosedShadowRoot();
    const existing = root.getElementById('mg-wallet-modal');
    if (existing) existing.remove();

    const isDanger = assessment.status === 'danger';
    const accent = isDanger ? '#ef4444' : assessment.status === 'warning' ? '#f59e0b' : '#38bdf8';
    const statusLabel =
      assessment.status === 'danger'
        ? 'HIGH PHISHING RISK'
        : assessment.status === 'warning'
        ? 'UNVERIFIED SUSPICIOUS DOMAIN'
        : 'UNLISTED SITE';

    const overlay = el('div');
    overlay.id = 'mg-wallet-modal';

    const style = document.createElement('style');
    style.textContent = `
      .mg-backdrop {
        pointer-events: auto;
        position: fixed;
        inset: 0;
        background: rgba(2, 6, 23, 0.78);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .mg-card {
        width: 100%;
        max-width: 440px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid ${accent};
        border-radius: 14px;
        padding: 20px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
      }
      .mg-pill {
        display: inline-block;
        background: ${accent};
        color: #0f172a;
        font-size: 11px;
        font-weight: 800;
        padding: 3px 9px;
        border-radius: 999px;
        margin-bottom: 10px;
      }
      .mg-title {
        margin: 0 0 8px 0;
        font-size: 17px;
        font-weight: 700;
      }
      .mg-desc {
        margin: 0 0 14px 0;
        font-size: 13px;
        color: #cbd5e1;
        line-height: 1.5;
      }
      .mg-meta {
        background: #1e293b;
        border-radius: 8px;
        padding: 10px 12px;
        font-size: 12px;
        margin-bottom: 16px;
        display: grid;
        gap: 6px;
      }
      .mg-row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
      }
      .mg-key {
        color: #94a3b8;
      }
      .mg-val {
        color: #f8fafc;
        font-weight: 600;
        text-align: right;
        word-break: break-all;
      }
      .mg-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
      }
      .mg-btn {
        cursor: pointer;
        border: none;
        border-radius: 8px;
        padding: 9px 14px;
        font-size: 13px;
        font-weight: 600;
      }
      .mg-block {
        background: #ef4444;
        color: #fff;
      }
      .mg-allow {
        background: #334155;
        color: #f8fafc;
      }
    `;

    const backdrop = el('div', 'mg-backdrop');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');

    const card = el('div', 'mg-card');
    card.append(
      el('span', 'mg-pill', statusLabel),
      el('h2', 'mg-title', 'Midnight Wallet Request Intercepted')
    );

    const desc = el('p', 'mg-desc');
    desc.append(
      el('strong', undefined, assessment.hostname || window.location.hostname),
      document.createTextNode(
        ` is requesting a Midnight wallet action. ${
          assessment.reasons[0] ?? 'Verify this domain carefully before proceeding.'
        }`
      )
    );
    card.appendChild(desc);

    const meta = el('div', 'mg-meta');
    meta.append(
      createMetaRow('Wallet', event.walletName),
      createMetaRow('Action', event.summary)
    );
    if (event.networkId) {
      meta.appendChild(createMetaRow('Network', event.networkId));
    }
    card.appendChild(meta);

    let settled = false;
    const finish = (allow: boolean) => {
      if (settled) return;
      settled = true;
      if (activeModal?.requestId === event.requestId) {
        activeModal = null;
      }
      overlay.remove();
      resolve(allow);
    };

    activeModal = { requestId: event.requestId, finish };

    const actions = el('div', 'mg-actions');
    const allowBtn = el('button', 'mg-btn mg-allow', 'Allow Once');
    allowBtn.type = 'button';
    allowBtn.addEventListener('click', () => finish(true));

    const blockBtn = el('button', 'mg-btn mg-block', 'Block Request');
    blockBtn.type = 'button';
    blockBtn.addEventListener('click', () => finish(false));

    actions.append(allowBtn, blockBtn);
    card.appendChild(actions);
    backdrop.appendChild(card);
    overlay.append(style, backdrop);
    root.appendChild(overlay);
  });
}

async function evaluatePage(): Promise<void> {
  currentSettings = await getSettings();
  currentAssessment = assessUrl(window.location.href, currentSettings);

  if (currentSettings.bannerEnabled) {
    if (document.documentElement) {
      renderBanner(currentAssessment);
    } else {
      window.addEventListener('DOMContentLoaded', () => {
        if (currentAssessment) renderBanner(currentAssessment);
      });
    }
  }
}

window.addEventListener('message', (ev) => {
  if (ev.source !== window) return;
  const raw = ev.data as { type?: string; requestId?: string } | undefined;
  if (!raw?.type) return;

  if (raw.type === 'MIDNIGHT_WALLET_TIMEOUT' && raw.requestId) {
    if (activeModal?.requestId === raw.requestId) {
      activeModal.finish(false);
    }
    return;
  }

  if (raw.type !== 'MIDNIGHT_WALLET_REQUEST') return;
  const data = raw as WalletGuardEvent;

  void (async () => {
    const settings = currentSettings ?? (await getSettings());
    const assessment = currentAssessment ?? assessUrl(window.location.href, settings);

    // Automatically allow if wallet guard is disabled or site is verified / ecosystem / trusted / local dev
    const autoAllow =
      !settings.walletGuardEnabled ||
      assessment.status === 'verified' ||
      assessment.status === 'ecosystem_listed' ||
      assessment.status === 'trusted_custom' ||
      assessment.status === 'local_dev';

    const allow = autoAllow ? true : await showWalletConfirmModal(data, assessment);

    const decision: WalletGuardDecision = {
      type: 'MIDNIGHT_WALLET_DECISION',
      requestId: data.requestId,
      allow,
    };
    window.postMessage(decision, '*');
  })();
});

void evaluatePage();
