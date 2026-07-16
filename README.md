# vibefolio mobile

The mobile companion of [vibefolio](https://github.com/yepmdg/vibefolio) — the local-AI stock-analysis pipeline. Where the desktop screens the Russell 1000, runs bull/bear LLM debates and builds a 15-stock portfolio, the mobile app is **adapted to a phone**: read-only IBKR portfolio sync, a small watchlist with live quotes and news, a deterministic market-regime gate, and short on-device AI analyses with a ~1.7B-parameter model.

> **Educational tool. Not financial advice.** The app is read-only: it cannot place trades or move money. AI output can be wrong. Do your own research.

## Features

| Tab | What it does |
|-----|--------------|
| **Portfolio** (home) | Your real IBKR portfolio via the **Flex Web Service** — pure HTTPS, token-based, structurally read-only. Positions, total value, cash, unrealized P&L, labelled "as of prior close" (Flex is end-of-day by design). Plus the **market regime card**: SPY vs 200-day trend, 3-month momentum, 21-day vol — deterministic, no LLM. |
| **Watchlist** | 5–30 tickers with live quotes, day change, 52-week sparkline, and 7-day news headlines from Yahoo Finance public endpoints. |
| **Advisor** | On-device LLM analysis with **llama.rn** (llama.cpp) + Qwen3 1.7B GGUF, downloaded on first use from Hugging Face (~1.1 GB — never bundled in the binary). Two actions: **Evaluate my portfolio** (positions + live quotes + regime → short rebalance analysis) and **quick bull/bear verdict** per watchlist stock (one combined call, ~200 tokens). Optional **Connect to desktop** mode calls a vibefolio desktop instance on your LAN for full-power analysis. |
| **History** | Past AI evaluations as terminal cards, stored locally in AsyncStorage. |

Every AI output carries the disclaimer footer. The first launch requires accepting the educational-use notice.

## Architecture

```
vibefolio-mobile/
├── app/                      # expo-router routes
│   ├── _layout.tsx           # fonts, store hydration, first-launch disclaimer gate
│   ├── (tabs)/               # Portfolio · Watchlist · Advisor · History
│   └── settings.tsx          # IBKR credentials (secure store), desktop URL
├── src/
│   ├── lib/
│   │   ├── ibkrFlex.ts       # Flex Web Service client — SendRequest → poll GetStatement,
│   │   │                     #   fast-xml-parser, error codes 1003/1012/1015/1020 →
│   │   │                     #   credentialsInvalid (TS port of desktop pipeline/ibkr_api.py)
│   │   ├── yahoo.ts          # quotes + 1y closes (v8 chart) and 7-day news (v1 search)
│   │   ├── regime.ts         # deterministic regime gate (TS port of pipeline/regime.py)
│   │   ├── llm.ts            # llama.rn integration, model download, Expo Go feature-detect
│   │   ├── prompts.ts        # mobile-adapted rebalance + combined bull/bear/judge prompts
│   │   ├── desktop.ts        # LAN desktop client (/hardware, /regime, /ibkr/sync)
│   │   └── format.ts         # money/percent/date helpers
│   ├── store/                # zustand: settings, portfolio, watchlist, history, llm, regime
│   ├── components/           # Card, TerminalCard, Sparkline, RegimeCard, PositionRow, …
│   └── theme/tokens.ts       # design tokens (colors, fonts, spacing, disclaimer text)
├── scripts/generate-assets.js  # SVG "v~" glyph → icon/splash PNGs (sharp)
├── app.json / eas.json       # store config: com.yepmdg.vibefolio, EAS build profiles
└── src/lib/__tests__/        # Jest: Flex XML fixture, regime classification, Yahoo parsing
```

**Design language** (matches the desktop redesign): white `#F7F8FA` background, white cards with hairline `#E5E8EE` borders and 10px radius, near-black ink `#14171C`, ultramarine accent `#0A4DBF`, print-ledger green/red `#0E7B46`/`#C0392B`. All numbers in IBM Plex Mono; body IBM Plex Sans; headings Space Grotesk. The one dark element: ink-black `#0F1115` **terminal cards** for AI output.

## Running it

### Expo Go (quick preview)

```bash
npm install
npm start          # scan the QR with Expo Go
```

Everything works in Expo Go **except on-device AI** — llama.rn is a native module, so the Advisor tab shows "requires a development build" and offers desktop mode instead. Portfolio sync, watchlist, regime, history and desktop mode all work.

### Development build (full app, incl. on-device AI)

```bash
npx expo prebuild                 # generates ios/ + android/ with llama.rn linked
npx expo run:ios                  # or: npx expo run:android
```

or with EAS:

```bash
npm i -g eas-cli && eas login
eas build --profile development --platform ios     # dev client
npm start                                          # connect the dev client
```

The llama.rn config plugin is wired in `app.json`; on production iOS builds it adds the extended-memory entitlements the model needs.

### Tests & typecheck

```bash
npm test            # Jest — Flex XML parsing, regime classification, Yahoo parsing
npm run typecheck   # tsc --noEmit (strict)
```

## IBKR setup (one-time, ~10 min)

1. Log in to IBKR Client Portal → **Performance & Reports → Flex Queries**.
2. Create an **Activity Flex Query** with sections **Open Positions**, **Cash Report**, **Net Asset Value (NAV)**; period *Last Business Day*; format XML; dates `yyyyMMdd`. Note the **Query ID**.
3. Same page → **Flex Web Service Configuration** → enable → **Generate New Token**.
4. Enter token + Query ID in the app's Settings. They are stored in the device secure store (Keychain/Keystore).

Notes: data is end-of-day (prior close) — IBKR does not expose real-time positions over Flex. The token grants report reading only; it cannot trade. Works with IBKR Pro and Lite.

## Connect to desktop (optional)

Run vibefolio desktop on your LAN (`python3 app.py`, port 5001), then set `http://<your-computer-ip>:5001` in Settings and flip the toggle in the Advisor tab. Portfolio evaluation then uses the desktop's big local model (`/ibkr/sync`), and the regime card prefers the desktop's `/regime` endpoint. Requires phone and computer on the same network; desktop endpoints from vibefolio v2+.

## Building for the stores

See **[STORE_SUBMISSION.md](./STORE_SUBMISSION.md)** for the full step-by-step. Short version:

```bash
eas build --profile production --platform ios
eas build --profile production --platform android
eas submit --platform ios
eas submit --platform android
```

Bundle IDs are `com.yepmdg.vibefolio` on both platforms. Android permissions: INTERNET only. Privacy policy to host: [PRIVACY_POLICY.md](./PRIVACY_POLICY.md) (no data collection — everything stays on device).

## Relationship to the desktop pipeline

| Desktop (vibefolio) | Mobile adaptation |
|---|---|
| Screens 500+ tickers, 8 data sources | Small user-curated watchlist, Yahoo only |
| Bull + bear + judge, 150+ LLM calls on a 17 GB model | One combined bull/bear/verdict call, ~200 tokens, 1.7B model |
| `pipeline/ibkr_api.py` (Python, ElementTree) | `src/lib/ibkrFlex.ts` (TypeScript, fast-xml-parser) — same two-step Flex flow, same field mapping, same error-code handling |
| `pipeline/regime.py` (yfinance + pandas) | `src/lib/regime.ts` — same SMA200/momentum/vol math and thresholds, Yahoo chart data |
| `REBALANCE_PROMPT` in `pipeline/ibkr.py` | `MOBILE_REBALANCE_PROMPT` — same methodology, ~220-word output cap |
| Full HTML reports | History tab of terminal cards |

## Disclaimer

Educational / experimental project. **Not financial advice.** LLM stock analysis has not been shown to reliably beat index investing. Past performance does not predict future results.
