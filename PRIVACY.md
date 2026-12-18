# Privacy Policy — Midnight Guard

**Last Updated:** December 2026

Midnight Guard is a 100% local-first browser extension designed to help users verify official Midnight Network links and detect phishing websites.

## Data Collection
**Midnight Guard does not collect, store, log, or transmit any personal data, browsing history, wallet addresses, or transaction details.**

- All domain verification, phishing heuristics, and `window.midnight` wallet prompt checks run **entirely locally** inside your browser.
- The extension makes **zero external network requests** and contains **no analytics, telemetry, ads, or third-party tracking scripts**.
- User preferences (such as banner/wallet-guard toggles and custom allowlist/blocklist domains) are stored solely in local browser storage (`chrome.storage.local`) on your device and never leave your browser.

## Permissions Used
- **`tabs`**: Used locally to read the active tab's URL and update the toolbar trust badge (`OK`, `!`, `!!!`).
- **`storage`**: Used locally to save your extension settings and custom allowlist/blocklist.
- **Host access (`http://*/*`, `https://*/*`)**: Required so the extension can display warning banners on arbitrary lookalike/phishing domains and guard `window.midnight` wallet calls before an unverified page interacts with your wallet.

## Contact
If you have questions or want to report a phishing domain or security issue, please open an issue on the project's GitHub repository.
