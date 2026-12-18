# Midnight Guard — Official Links & Phishing Shield

A lightweight, open-source Manifest V3 browser extension for the **Midnight Network** ecosystem.

## Features
- **Verified Official Link Registry:** Instant toolbar badge (`OK`) on official Midnight Network sites (`midnight.network`, `docs.midnight.network`, `midnight.foundation`, `lace.io`, `midnightexplorer.com`, `github.com/midnightntwrk`) plus a searchable official links directory in the popup.
- **Lookalike & Phishing Detection:** Detects typosquatting, visual confusables (`midnlght.network`, `m1dnight.network`), subdomain spoofing (`midnight.network.evil.com`), punycode (`xn--`), and scam lure domains (`midnight-glacier-claim.xyz`), displaying a Shadow-DOM warning banner and red `RISK` badge.
- **`window.midnight` Wallet Prompt Guard:** Wraps Midnight DApp Connector API calls (v4.x `connect`, `balanceUnsealedTransaction`, `balanceSealedTransaction`, `submitTransaction`, and legacy v3.x `enable`) and prompts for explicit confirmation before an unverified or suspicious site can talk to your wallet.
- **Paste-a-URL Checker:** Verify suspicious links from X, Discord, or Telegram directly inside the popup before opening them.

## Build & Test
```bash
npm install
npm run typecheck
npm test
npm run build         # Chromium (dist/)
npm run build:firefox # Firefox 128+ (dist-firefox/)
npm run build:all     # Both targets
```

## Load in Browser
- **Chrome / Brave / Edge:** Open `chrome://extensions` -> enable **Developer mode** -> **Load unpacked** -> select `dist/`.
- **Firefox:** Open `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on** -> select `dist-firefox/manifest.json`.
