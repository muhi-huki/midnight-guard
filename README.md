# Midnight Guard — Community Phishing Shield

A lightweight, open-source Manifest V3 browser extension for the **Midnight Network** ecosystem.

> **Disclaimer:** Midnight Guard is an independent community-built tool and is **not affiliated with or endorsed by the Midnight Foundation**.

## Features
- **Two-Tier Trust Directory:**
  - **Verified Official** (green `OK`): `midnight.network`, `docs.midnight.network`, `midnight.foundation`, `midnight.city`, `midnight.gd` (including `claim.midnight.gd`, `redeem.midnight.gd`, `sm.midnight.gd`), `midnighttge.io`, `lace.io`, `github.com/midnightntwrk`, and `github.com/LFDT-Minokawa`.
  - **Listed in Midnight Docs** (indigo `DOC`): community tools referenced in Midnight docs (`midnightexplorer.com`, `midnight.subscan.io`, `1am.xyz`, `midnight.domains`).
- **Lookalike & Phishing Detection:** Detects typosquatting, visual confusables (`midnlght.network`, `m1dnight.network`, `1arn.xyz`, `l4ce.io`), phonetic spoofs (`midnite.network`), subdomain spoofing (`midnight.network.evil.com`), embedded `@` credential URLs (`https://midnight.network@evil.com`), punycode (`xn--`), and scam lure domains (`midnight-glacier-claim.xyz`), without false alarms on unrelated sites like `palace.io` or `midnight.com`.
- **`window.midnight` Wallet Prompt Guard (Extra Warning Layer):** Wraps Midnight DApp Connector API calls (v4.x `connect`, `balanceUnsealedTransaction`, `balanceSealedTransaction`, `submitTransaction`, and legacy v3.x `enable`) across frames using plain bound wrapper objects (compatible with frozen objects and ES private fields), a closed Shadow DOM modal, and **fail-closed** 60s timeouts.
  - *Security note:* Because `wallet-guard.js` runs in the page's JavaScript world, treat this prompt as an **extra warning layer**, not a hard lock. Your wallet's own native approval dialog is always the authoritative security boundary.
- **Paste-a-URL Checker:** Verify suspicious links from X, Discord, or Telegram directly inside the popup, with the **real destination hostname** highlighted before you open them.

## Build & Test
```bash
npm install
npm run typecheck
npm test
npm run build         # Chromium (dist/)
npm run build:firefox # Firefox 128+ (dist-firefox/)
npm run build:all     # Both targets
npm run package       # Store .zip bundles + AMO source zip in release/
```

## Load in Browser
- **Chrome / Brave / Edge:** Open `chrome://extensions` -> enable **Developer mode** -> **Load unpacked** -> select `dist/`.
- **Firefox:** Open `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on** -> select `dist-firefox/manifest.json`.
