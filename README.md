# RxGuard

**A local-first AI medication manager and drug interaction checker. Bring your own key, keep your data.**

[![CI](https://github.com/YOUR_USERNAME/rxguard/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR_USERNAME/rxguard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](./LICENSE)

**Live demo:** coming soon

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/YOUR_USERNAME/rxguard)

> **Not medical advice.** RxGuard is an informational tool. It can be wrong or incomplete. Always consult a pharmacist or doctor before starting, stopping or changing any medication. **In an emergency, call your local emergency services.**

---

## Screenshots

| Hero                                                | Interaction graph                                                       |
| --------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Hero with 3D capsules](docs/screenshots/hero.png) | ![3D interaction network graph](docs/screenshots/interaction-graph.png) |

| Schedule                                              | Wallet card                                                |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| ![Daily dose timeline](docs/screenshots/schedule.png) | ![Printable wallet card](docs/screenshots/wallet-card.png) |

_Captured from the demo mode build. Replace with fresh captures in `docs/screenshots/` as the UI evolves._

## Features

- **Add medications** by typed search with autocomplete from the NIH **RxNorm / RxNav** API, or by **scanning a pill-bottle label** photo. A vision LLM extracts the drug, strength, dose and frequency, and you confirm before saving.
- **Interaction checker** that checks every pair of medications. It grounds the model in **openFDA drug label** sections (drug interactions, warnings, contraindications, boxed warnings and more). Findings are structured with a severity (major, moderate or minor), the mechanism, what to do, and a citation of the label section each one relies on. Citations are checked against the label text actually sent. Anything not backed by a label is flagged as general knowledge.
- **Food, alcohol and supplement notes**, plus a **condition-aware check** that uses an optional profile (age, pregnancy, kidney and liver function, allergies and conditions).
- **Interactive 3D interaction network**: each medication is a glowing node, and edges are coloured by severity (rose for major, amber for moderate, green for minor). Hover or click a node or edge for details, or use the equivalent accessible list.
- **Schedule and reminders**: a daily dose timeline, browser notification reminders while the app is open, and an adherence check-off history stored in IndexedDB.
- **Generic and cost tips**, streamed from the LLM and clearly labelled as general information.
- **Wallet card**: a printable medication list that you can save as a PDF for doctor visits.
- **Demo mode** with a sample list (warfarin, aspirin, omeprazole and atorvastatin) and precomputed results, so it works with no API key.
- **Polish**: light, dark and system themes, a command palette (`Ctrl/Cmd + K`), toasts, skeleton loaders, error boundaries, request cancellation, retries with backoff, and a 3D quality toggle (auto, high, low or off) that downgrades automatically when the frame rate drops. It respects `prefers-reduced-motion`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Your browser (everything runs here)"]
    UI["Next.js static UI<br/>features/* + components/ui"]
    Stores["zustand stores<br/>meds, profile, settings, analysis, ui"]
    AI["lib/ai provider layer<br/>generateJSON / streamText + zod"]
    KS["lib/crypto/keystore<br/>AES-GCM, device key in IndexedDB"]
    Cache["lib/storage/cache<br/>IndexedDB TTL cache"]
    IDB[("IndexedDB: keys, cache, adherence")]
    LS[("localStorage: encrypted keys, preferences")]
    UI <--> Stores
    UI --> AI
    AI --> KS
    KS --> IDB
    KS --> LS
    Cache --> IDB
  end
  UI -- "drug search" --> RxNav["NIH RxNav / RxNorm"]
  UI -- "label sections" --> FDA["openFDA drug labels"]
  RxNav -.-> Cache
  FDA -.-> Cache
  AI -- "direct HTTPS, your key" --> LLM["Anthropic / OpenAI / Gemini / OpenRouter / Ollama"]
```

There is no RxGuard server. The production build is a static export (`out/`) that any static host can serve. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data flow, storage map, error taxonomy and testing strategy.

## Bring Your Own Key (BYOK)

RxGuard never ships with an API key, and it never proxies your requests.

1. Open **Settings** (the gear in the header, or `Ctrl/Cmd + K`, then "Settings").
2. Pick a provider, paste your key and optionally change the model name.
3. Press **Test connection**. **Clear keys** removes every stored key and the device encryption key.

Keys are encrypted with **AES-GCM (256-bit)** using a non-extractable `CryptoKey` that is generated on your device and held in IndexedDB. Only the ciphertext envelope (`{ v, iv, ct }`) is written to `localStorage` (`rxguard.keys.v1`). When a call is made, the key is decrypted in memory and sent **only** to the provider you selected, directly from your browser.

### Provider matrix

| Provider                | Default model               | Vision (label scan) | Structured output method                                                                           | Key needed | CORS / notes                                          |
| ----------------------- | --------------------------- | ------------------- | -------------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------- |
| **Anthropic** (default) | `claude-opus-5-5`           | Yes                 | `output_config.format` JSON schema (official `@anthropic-ai/sdk`, streamed, server-side fallbacks) | Yes        | Browser access enabled via `dangerouslyAllowBrowser`. |
| OpenAI                  | `gpt-5.5`                   | Yes                 | Chat Completions `response_format: json_schema` (strict)                                           | Yes        | Browser calls supported.                              |
| Google Gemini           | `gemini-3.8-flash`          | Yes                 | `generateContent` with `responseMimeType: application/json` and `responseJsonSchema`               | Yes        | Browser calls supported.                              |
| OpenRouter              | `anthropic/claude-opus-5.5` | Depends on model    | OpenAI-compatible `json_schema`                                                                    | Yes        | Browser calls supported.                              |
| Ollama (local)          | `llama3.2-vision`           | With a vision model | `/api/chat` with `format` JSON schema                                                              | No         | Requires `OLLAMA_ORIGINS` (see below).                |

Every model response is validated with **zod**. If validation fails, RxGuard retries once and tells the model which fields were invalid. Provider errors are mapped to clear messages: an invalid key (401/403), rate limits (429), provider outages, refusals, truncated output, and CORS hints for Ollama.

### Provider setup

- **Anthropic**: create a key at <https://console.anthropic.com/>. The default model is `claude-opus-5-5`.
- **OpenAI**: create a key at <https://platform.openai.com/api-keys>.
- **Google Gemini**: create a key at <https://aistudio.google.com/apikey>.
- **OpenRouter**: create a key at <https://openrouter.ai/keys>. Use any model slug that supports JSON schema output.
- **Ollama**: install from <https://ollama.com>, then run `ollama pull llama3.2-vision`. The base URL defaults to `http://localhost:11434` and can be changed in Settings.

Ollama rejects browser requests from origins it does not trust. Set `OLLAMA_ORIGINS` to the origin that serves RxGuard, then restart Ollama:

```bash
# macOS (menu bar app)
launchctl setenv OLLAMA_ORIGINS "http://localhost:3000,https://your-site.onrender.com"
# then quit and reopen Ollama

# Linux (systemd)
sudo systemctl edit ollama.service
# add:  [Service]
#       Environment="OLLAMA_ORIGINS=http://localhost:3000,https://your-site.onrender.com"
sudo systemctl daemon-reload && sudo systemctl restart ollama

# Any OS, foreground
OLLAMA_ORIGINS="http://localhost:3000" ollama serve
```

```powershell
# Windows (PowerShell): set a user environment variable, then restart Ollama from the tray
[Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "http://localhost:3000,https://your-site.onrender.com", "User")
```

> **CSP note:** the Render deployment sends a Content-Security-Policy whose `connect-src` allows `localhost:11434` and `127.0.0.1:11434`. If you point Ollama at another host, for example a LAN machine, add that origin to `connect-src` in [`render.yaml`](render.yaml).

## Privacy model

- **No backend for user data.** Your medications, profile, analysis results and adherence history stay in your browser (localStorage and IndexedDB).
- **Direct calls only.** The browser talks directly to RxNav, openFDA and the LLM provider you chose. Drug names and label excerpts reach openFDA and RxNav. Your medication list, the optional profile and any label photo reach your LLM provider, under that provider's own data policy.
- **No analytics or tracking scripts.**
- **Delete everything** at any time: use **Clear keys** in Settings, or clear the site data in your browser.

### Threat model (summary)

| Protects against                                                                                                            | Does not protect against                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Keys sitting in plain text in `localStorage`, browser sync or casual inspection                                             | **XSS** on the RxGuard origin: injected script could ask the browser to decrypt keys. A strict CSP, no third-party scripts and React's output escaping reduce this risk. |
| Keys being copied out of an exported `localStorage` dump (the decryption key is non-extractable and never leaves IndexedDB) | **Malicious browser extensions** with access to the page                                                                                                                 |
| Keys being sent to any server other than the selected provider                                                              | **Shared or compromised devices**: anyone using your browser profile can use the stored key. Use **Clear keys** on shared machines.                                      |

See [SECURITY.md](SECURITY.md) for details and how to report a vulnerability.

## Data sources and attribution

- **RxNorm / RxNav** (U.S. National Library of Medicine). It is used for drug name search, autocomplete and ingredient normalisation.
  _This product uses publicly available data from the U.S. National Library of Medicine (NLM), National Institutes of Health, Department of Health and Human Services; NLM is not responsible for the product and does not endorse or recommend this or any other product._
- **openFDA drug label API** (U.S. Food and Drug Administration). It provides the structured product labeling sections used as grounding.
  openFDA data is provided without warranty and **must not be relied on for medical decisions**. RxGuard is not endorsed by or affiliated with the FDA.
- The NIH RxNav drug interaction API was discontinued in 2024 and is **not** used.

Responses are cached in IndexedDB (RxNav for 30 days, openFDA for 7 days) to reduce load on these public services.

## Quick start

Requirements: Node.js 22.12 or newer (24 LTS recommended) and npm.

```bash
git clone https://github.com/YOUR_USERNAME/rxguard.git
cd rxguard
npm install
npm run dev          # http://localhost:3000
```

Production build (static export to `out/`):

```bash
npm run build
npm start            # serves ./out on http://localhost:3000
```

No environment variables are required. See [`.env.example`](.env.example) for the optional `NEXT_PUBLIC_SITE_URL`.

### Scripts

| Script                                      | Purpose                               |
| ------------------------------------------- | ------------------------------------- |
| `npm run dev`                               | Start the development server          |
| `npm run build`                             | Build the static export into `out/`   |
| `npm start`                                 | Serve `out/` locally                  |
| `npm run lint` / `lint:fix`                 | ESLint (zero warnings allowed)        |
| `npm run typecheck`                         | `tsc --noEmit`                        |
| `npm run format` / `format:check`           | Prettier                              |
| `npm test` / `test:watch` / `test:coverage` | Vitest unit tests                     |
| `npm run test:e2e`                          | Playwright smoke tests against `out/` |

## Deploy to Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/YOUR_USERNAME/rxguard)

The repository includes a [`render.yaml`](render.yaml) Blueprint for a **Static Site**. It runs `npm ci && npm run build`, publishes `./out`, and sends security headers: a CSP, `X-Frame-Options`, `Referrer-Policy`, HSTS and others. To deploy, fork the repo, replace `YOUR_USERNAME` in the button URL, and click the button. Alternatively, create a Blueprint in the Render dashboard. Optionally set `NEXT_PUBLIC_SITE_URL` to your public URL.

Any static host works, because `out/` is plain HTML, CSS and JS.

## Testing

- **Unit tests (Vitest and React Testing Library)** cover interaction pair generation, severity mapping, schedule and adherence calculations, zod schemas, the encrypted key store (using `fake-indexeddb`), each provider adapter (with a mocked SDK or `fetch`), JSON repair, and the RxNav and openFDA clients.
- **Smoke tests (Playwright)** check that the home page loads, demo mode works and the Settings drawer opens. They are optional in CI.

```bash
npm test
npx playwright install chromium && npm run build && npm run test:e2e
```

## Disclaimer

RxGuard is **not medical advice**. It is not a medical device, and it is not a substitute for a pharmacist, doctor or other qualified healthcare professional. AI output can be wrong, incomplete or out of date, and public label data may not reflect your situation. **Always consult a pharmacist or doctor** before you change how you take any medication. **In an emergency, call your local emergency services immediately.**

## Roadmap

- [ ] Installable PWA with offline support for the schedule and wallet card
- [ ] Optional encrypted export and import of the medication list
- [ ] Localisation (i18n) and more locales for drug data
- [ ] Recurring schedules beyond daily (weekly and tapering doses)
- [ ] Multi-profile support for caregivers
- [ ] More grounding sources, such as DailyMed SPL sections
- [ ] Background reminders via Web Push (opt-in, still without storing data on a server)

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md) first. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 RxGuard contributors
