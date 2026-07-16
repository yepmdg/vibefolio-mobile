# Store Submission Guide — vibefolio mobile

Step-by-step path from this repo to the Apple App Store and Google Play. The app was designed for store compliance from day one: read-only, no trading, no data collection, prominent "not financial advice" disclaimers, model downloaded post-install (binary stays small).

---

## 0. Prerequisites

| Item | Cost | Where |
|------|------|-------|
| Apple Developer Program | $99/year | https://developer.apple.com/programs/enroll/ |
| Google Play Console (one-time) | $25 | https://play.google.com/console/signup |
| Expo account + EAS CLI | free tier is enough | `npm i -g eas-cli && eas login` |
| Hosted privacy policy URL | free | Publish `PRIVACY_POLICY.md` (GitHub Pages of this repo works: Settings → Pages) |

Link the project to EAS once:

```bash
eas init          # creates the EAS project and writes projectId into app.json
```

---

## 1. Apple App Store

### 1.1 Certificates & build

```bash
eas build --profile production --platform ios
```

EAS manages signing automatically (it will prompt to create the distribution certificate and provisioning profile with your Apple ID). Bundle ID: `com.yepmdg.vibefolio` — register it when prompted, or pre-register in developer.apple.com → Identifiers.

### 1.2 App Store Connect listing

Create the app in https://appstoreconnect.apple.com → My Apps → "+":

- **Name:** vibefolio — AI stock research
- **Primary category:** Finance
- **Secondary category:** Education (reinforces the positioning)
- **Age rating questionnaire:** answer "Yes" to *unrestricted web access?* No. Gambling? No. → results in **4+**; there is no objectionable content. (Some finance apps choose 17+ voluntarily; not required here since the app gives educational analysis only.)
- **Privacy → Data collection:** declare **"Data Not Collected"** for every category — truthful because there is no server, no analytics, no accounts. Privacy policy URL: your hosted PRIVACY_POLICY.md.
- **App description** — must say clearly (reviewers check finance apps for this):
  - "Educational research tool. Not financial advice."
  - "Read-only: the app cannot place trades or move money."
  - "IBKR connection uses Interactive Brokers' report-only Flex Web Service token."
  - "AI runs entirely on your device; no cloud AI, no account, no data collection."
  - Mention the ~1.1 GB optional model download over Wi-Fi.
- **Export compliance:** already answered in the binary via `ITSAppUsesNonExemptEncryption: false` (standard HTTPS only).

### 1.3 Screenshots

Required sets (use the iOS Simulator from a dev build, `Cmd+S` to capture):

- 6.9" (iPhone 16 Pro Max class) — mandatory
- 6.5" (iPhone 15 Plus class) — recommended
- Suggested shots: 1) Portfolio + regime card, 2) Watchlist with sparklines, 3) Advisor with a terminal-card output **showing the disclaimer footer**, 4) History, 5) first-launch disclaimer screen (shows compliance intent).

### 1.4 Submit

```bash
eas submit --platform ios     # set ascAppId in eas.json or answer the prompt
```

Then in App Store Connect: add build to the version, fill in review notes, submit.

**Review notes to include (important for finance apps):**
> This app is an educational analysis tool. It cannot execute trades — the Interactive Brokers integration uses the Flex Web Service, a report-download-only token API. No account is required. The AI model runs on-device (llama.cpp); the model file is downloaded from Hugging Face on first use with user consent. A demo is possible without any IBKR credentials: the Watchlist, Regime and Advisor (verdict) features work with public market data.

### 1.5 Rejection risks & how this app avoids them

| Risk (guideline) | Mitigation already in the app |
|---|---|
| 3.1.5b / financial services scrutiny — apps facilitating trading need licenses | No trading, no orders, read-only; description + review notes state it |
| 2.1 — app appears broken without credentials | All tabs work without IBKR: watchlist, regime, verdicts run on public data |
| 5.1.1 — data collection disclosure | "Data Not Collected"; policy hosted; credentials in Keychain only |
| 2.5.2 — executing downloaded code | GGUF is **data** (model weights), not executable code — allowed; same pattern as other on-device LLM apps |
| 4.2 minimum functionality | Four functional tabs + on-device inference is well beyond a repackaged website |
| Misleading AI/finance claims | Disclaimer on first launch (must accept), in Advisor tab, in every AI output footer |
| Large binary | Model is never bundled; binary stays in the tens of MB |

---

## 2. Google Play

### 2.1 Build

```bash
eas build --profile production --platform android    # produces an .aab
```

EAS generates and stores the upload keystore. Package: `com.yepmdg.vibefolio`.

### 2.2 Play Console setup

Create the app in https://play.google.com/console → All apps → Create app (App, Free).

Complete **App content** declarations (Policy → App content):

- **Privacy policy:** your hosted URL.
- **Ads:** No ads.
- **App access:** "All functionality is available without special access" — add a note that IBKR sync is optional and reviewers can use the app without credentials.
- **Content rating questionnaire (IARC):** category Utility/Productivity/Finance; no user-generated content, no gambling → typically **Everyone / PEGI 3**.
- **Target audience:** 18+ (finance content, avoids Families policy overhead).
- **Data safety form:** No data collected, no data shared. Data is processed **on device only**; credentials stored encrypted on device (Keystore). This must match the privacy policy exactly — mismatches are the #1 Play rejection cause.
- **Financial features declaration:** Google asks finance apps whether they provide loans/banking/trading — declare **none**; the app is an informational/educational tool. It does not fall under the "stock trading" or "personal loans" policy categories because it cannot transact.
- **Government/finance compliance:** no special license needed since there is no brokerage, advice-for-fee, or payments functionality.

### 2.3 Store listing

- Short description (80 chars): "Educational AI stock research on your device. Read-only. Not financial advice."
- Full description: same compliance language as iOS (educational, read-only, on-device AI, no data collection, optional 1.1 GB model download).
- Screenshots: phone 16:9 or 9:16, minimum 2 — reuse the iOS set from an Android emulator for authenticity.
- App icon 512×512 (`assets/images/icon.png` scaled) + feature graphic 1024×500.

### 2.4 Submit

```bash
eas submit --platform android   # needs a Play service-account JSON (see below)
```

Service account: Play Console → Setup → API access → create service account in Google Cloud, grant "Release manager", download JSON, save as `play-service-account.json` (gitignored — never commit it).

First release must be created manually once in Play Console (internal testing track recommended), then `eas submit` automates uploads. **New personal developer accounts require a closed test with 12+ testers for 14 days before production access** — plan for this.

### 2.5 Play rejection risks & mitigations

| Risk | Mitigation |
|---|---|
| Data safety form mismatch | Form says "no collection", policy says the same, code does the same |
| Financial services policy | No trading/loans/payments; educational disclaimers everywhere |
| Broken-app rejection (no credentials) | Full watchlist/regime/AI demo path without IBKR |
| Large download without disclosure | In-app copy states ~1.1 GB and recommends Wi-Fi before downloading |
| Restricted permissions | Manifest requests INTERNET only (legacy storage permissions explicitly blocked in app.json) |

---

## 3. Version bumps for later releases

`eas.json` sets `appVersionSource: remote` with `autoIncrement` on production builds — EAS bumps build numbers automatically. Bump the marketing `version` in `app.json` manually per release.

## 4. Pre-submission checklist

- [ ] `npm test` and `npm run typecheck` pass
- [ ] `eas build --profile production` succeeds for both platforms
- [ ] Privacy policy live at a public URL and linked in both consoles
- [ ] Disclaimers visible in: first launch, Advisor tab, AI output footers, store descriptions
- [ ] Screenshots show the disclaimer footer in at least one AI output
- [ ] Review notes explain the read-only Flex token and the on-device model download
- [ ] `play-service-account.json` NOT committed (gitignored)
