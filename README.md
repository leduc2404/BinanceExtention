# Binance Profile Monitor

Chrome Manifest V3 extension (`v2.0.0`) that passively monitors requests on Binance Square profile pages to extract `UserID` and `Username` metadata.

**Stack:** Chrome Extension (Manifest V3), `webRequest`, Service Worker, JavaScript · **Author:** [Lê Đức](https://leducisme.cv)

---

## Structure

- `manifest.json` — Extension manifest v3 (`webRequest`, `storage`, `tabs`, scoped to `*://*.binance.com/*`).
- `background.js` — Background service worker capturing profile identifiers.
- `popup.html`, `popup.js`, `popup.css` — Popup UI displaying extracted profile details.

## Installation (Load Unpacked)

1. Open `chrome://extensions` in Chrome or Edge.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.