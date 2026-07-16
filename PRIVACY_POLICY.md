# vibefolio mobile — Privacy Policy

**Effective date:** 16 July 2026

vibefolio mobile ("the app") is an educational stock-research companion published by yepmdg. This policy explains what data the app handles. The short version: **we collect nothing.**

## No data collection

- The app has **no server, no analytics, no advertising SDKs, no crash reporting, and no user accounts**.
- We do not collect, receive, store, sell, or share any personal data. We cannot see anything you do in the app.
- All app data — watchlist, AI evaluation history, cached portfolio snapshots, settings — is stored **only on your device** and is deleted when you uninstall the app.

## Credentials

- Your Interactive Brokers **Flex Web Service token and Query ID** are stored exclusively in your device's secure storage (iOS Keychain / Android Keystore via `expo-secure-store`).
- These credentials are transmitted only **directly to Interactive Brokers over HTTPS** to retrieve your own portfolio report. They are never sent anywhere else.
- The Flex token is structurally **read-only**: it can retrieve reports but cannot place trades or move money.

## Network connections

The app connects only to:

1. **Yahoo Finance** (`query1.finance.yahoo.com`) — public market quotes and news headlines for tickers you choose.
2. **Interactive Brokers** (`ndcdyn.interactivebrokers.com`) — your own portfolio report, only if you configure Flex credentials.
3. **Hugging Face** (`huggingface.co`) — a one-time download of the open-source AI model file (~1.1 GB), only if you enable on-device AI.
4. **Your own computer** (optional) — if you configure "Connect to desktop", the app talks to the vibefolio desktop application on your local network at an address you provide.

No other network calls are made. Requests to these services necessarily expose your IP address to them, as with any internet request; their own privacy policies apply to their services.

## On-device AI

All AI analysis runs **locally on your phone** (or on your own computer in desktop mode). Your portfolio and watchlist data are never sent to any cloud AI service.

## Children

The app is not directed at children and provides no social or communication features.

## Changes

If this policy changes, the updated version will be published at the same URL and the effective date will be updated.

## Contact

Questions: open an issue at `https://github.com/yepmdg/vibefolio-mobile` or contact the publisher through the store listing.
