# RxGuard architecture

RxGuard is a **static, client-only** Next.js 16 (App Router) application. `next build` with `output: "export"` emits plain HTML, CSS and JS into `out/`. There are no API routes, no server actions and no server-side storage. All computation, storage and network calls happen in the user's browser.

## 1. Layers

```
src/
├─ app/                 Routes (/, /privacy, /terms, /support, 404), globals.css (design tokens), icons, OG image, sitemap, robots
├─ components/
│  ├─ ui/               Design-system primitives: Button, Card, Badge, Field, Drawer, Tabs, Skeleton, EmptyState, ErrorBoundary…
│  └─ layout/           Header, Footer, ThemeToggle, DisclaimerBanner, CommandPalette (cmdk), Workspace, Providers
├─ features/            One folder per product area, each split into components/ (UI) and lib/ (pure logic)
│  ├─ hero/             3D capsule hero scene
│  ├─ meds/             RxNav search/autocomplete, label scanner, medication editor
│  ├─ interactions/     openFDA grounding, pair generation, severity mapping, 3D network graph, findings
│  ├─ schedule/         Dose timeline, reminders, adherence history
│  ├─ profile/          Condition-aware profile form
│  ├─ tips/             Streamed generic & cost tips
│  ├─ wallet-card/      Printable wallet card (+ optional card details)
│  ├─ settings/         BYOK settings drawer, onboarding card, first-run guide
│  ├─ data/             Backup/restore (versioned JSON) and "Delete all my data"
│  ├─ support/          QR code rendering and copy button for /support
│  └─ demo/             Demo sandbox, sample medications and precomputed results
├─ domain/schemas.ts    Every zod schema and inferred domain type, in one place
├─ stores/              zustand stores: meds, profile, settings, analysis, adherence, ui
└─ lib/
   ├─ ai/               Provider abstraction and adapters
   ├─ crypto/           Encrypted key store
   ├─ storage/          IndexedDB wrapper and TTL cache
   └─ http/             fetchWithRetry (exponential backoff and AbortSignal)
```

**Rules of thumb**

- `lib/` and `features/*/lib/` are pure TypeScript with no React. They are unit tested directly.
- Components read from and write to stores. They do not call `fetch` themselves. Feature `lib/` functions do.
- Domain types come only from `domain/schemas.ts` (`z.infer`). No `any`.
- Solid colours only: every colour is a CSS variable token defined for both light and dark themes in `globals.css`.

## 2. Interaction check data flow

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant UI as Interactions UI
  participant S as analysis store
  participant RX as RxNav (cached 30d)
  participant FDA as openFDA (cached 7d)
  participant G as grounding (pure)
  participant AI as lib/ai provider
  participant LLM as LLM provider

  U->>UI: Check interactions
  UI->>S: start(AbortController)
  Note over RX: ingredients are resolved when a med is added, then cached
  S->>RX: ingredients for each med (related tty=IN)
  RX-->>S: ingredient names
  S->>FDA: label sections per ingredient
  FDA-->>S: boxed_warning, contraindications, drug_interactions, warnings, ...
  S->>G: generate pairs and extract relevant excerpts
  G-->>S: grounding bundle (med ids, excerpts per section)
  S->>AI: generateJSON(InteractionReportSchema, messages)
  AI->>LLM: direct HTTPS with the user's key
  LLM-->>AI: JSON
  AI->>AI: repair + zod validate (one retry with feedback)
  AI-->>S: typed report
  S->>G: verify citations, normalise severity, sort, dedupe
  S-->>UI: findings, lifestyle notes, condition alerts
```

In demo mode without a key, steps 3 to 12 are replaced by the precomputed report in `features/demo`, but only while the list and profile match the sample exactly (compared by `inputKey`).

**Combination products.** Labels are fetched per ingredient (deduplicated across the list) and merged for grounding; each ingredient's text gets its own excerpt budget. An ingredient with no label is reported in `labelGaps`.

**Batching.** Pairs are sent in batches of `PAIRS_PER_BATCH` (18) with at most two calls in flight; findings are merged per pair (most severe wins) and progress is reported to the UI.

**Stale reports.** `useCurrentReport()` withholds a report whose `medIds` or `inputKey` no longer match the list and profile: the panel shows only the stale notice and Re-run, the tab badge and wallet card ignore it.

**Deterministic checks.** `features/interactions/lib/duplicates.ts` flags the same product twice, a shared active ingredient (normalised: salts stripped, paracetamol = acetaminophen, a small brand table for manual entries), same-class pairs and total daily acetaminophen. It runs on every render, needs no key, and is never stale.

**Grounding and citations.** Each finding must cite `{ drug, section, quote }`. The allowed sections are `boxed_warning`, `contraindications`, `drug_interactions`, `warnings`, `warnings_and_cautions`, `precautions`, `use_in_specific_populations`, `pregnancy` and `general_knowledge`. After validation, RxGuard checks that every cited section was actually present in the excerpts sent for that drug. A citation that cannot be verified is marked unverified. A `general_knowledge` citation is shown as "not label-grounded".

The NIH RxNav interaction API was discontinued in 2024 and is not used.

## 3. State stores (zustand)

| Store       | Contents                                                                                                                       | Persistence                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| `meds`      | Medication list (name, RxCUI, ingredients, strength, dose, frequency, times, source)                                           | localStorage                  |
| `profile`   | Age, pregnancy status, kidney and liver function, allergies, conditions                                                        | localStorage                  |
| `settings`  | Provider, model per provider, Ollama base URL, 3D quality, reminders, first-run guide dismissed. **Keys are not stored here.** | localStorage                  |
| `analysis`  | Latest report, status, stage, batch progress and error (the AbortController lives in `runAnalysis`)                            | Latest report in localStorage |
| `adherence` | Dose history mirror                                                                                                            | IndexedDB                     |
| `prn`       | As-needed dose log (90-day retention)                                                                                          | localStorage                  |
| `wallet`    | Optional wallet-card details (never sent to an AI model)                                                                       | localStorage                  |
| `demo`      | Whether the demo sandbox is active                                                                                             | Memory                        |
| `ui`        | Active tab, drawer and command-palette state                                                                                   | Memory                        |

**Demo sandbox.** Persisted user-data stores write through `sandboxAwareStorage` (`stores/persist.ts`), which ignores writes while `demoStore.active` is true; the adherence store keeps changes in memory. Entering the demo swaps sample data into memory; exiting rehydrates every store from storage. Settings are not sandboxed.

## 4. Storage map

**localStorage**

| Key                 | Value                                                                |
| ------------------- | -------------------------------------------------------------------- |
| `rxguard.keys.v1`   | Map of provider to an encrypted envelope `{ v: 1, iv, ct }` (base64) |
| `rxguard.*` (other) | Persisted zustand stores and the theme preference                    |

**IndexedDB: database `rxguard`**

| Object store | Contents                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------- |
| `keys`       | The device `CryptoKey` (AES-GCM 256, `extractable: false`)                                  |
| `cache`      | `{ url, value, expiresAt }`: RxNav responses (30-day TTL) and openFDA responses (7-day TTL) |
| `adherence`  | Dose check-offs `{ id: date + med + time, date, medId, time, status, takenAt }`             |

**Cache Storage:** `rxguard-shell-<build hash>` holds the app shell for offline use (see section 9).

**Clear keys** removes `rxguard.keys.v1` and deletes the device key. **Delete all my data** (Settings) removes every `rxguard.*` localStorage key and the theme, deletes the IndexedDB database, clears Cache Storage and unregisters the service worker.

**Backups** (`features/data/lib/backup.ts`) are JSON files `{ app: "rxguard", version, exportedAt, data }` with medications, profile, wallet details, dose history, the as-needed log and preferences. API keys are never included. Imports are parsed, run through `migrateBackup` (one step per future format version), validated with zod, previewed, then merged (add new items by id) or replaced.

## 5. AI layer (`src/lib/ai`)

```ts
interface LLMProvider {
  generateJSON<T>(
    schema: ZodType<T>,
    messages: ChatMessage[],
    images?: ImageInput[],
    opts?: { signal?: AbortSignal },
  ): Promise<T>;
  streamText(
    messages: ChatMessage[],
    images?: ImageInput[],
    opts?: { signal?: AbortSignal },
  ): AsyncIterable<string>;
}
```

`createProvider(config)` returns an adapter. Each adapter turns the zod schema into JSON Schema and uses that provider's native structured-output feature:

| Adapter         | Transport                                                   | JSON mode                                                       | Streaming                       |
| --------------- | ----------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------- |
| `anthropic.ts`  | `@anthropic-ai/sdk` with `dangerouslyAllowBrowser: true`    | `output_config.format` (`json_schema`), with `effort: "medium"` | `client.beta.messages.stream`   |
| `openai.ts`     | `fetch` to Chat Completions                                 | `response_format: { type: "json_schema", strict: true }`        | SSE                             |
| `openrouter.ts` | OpenAI-compatible factory at `https://openrouter.ai/api/v1` | same as OpenAI                                                  | SSE                             |
| `gemini.ts`     | `fetch` to `generateContent`                                | `responseMimeType: application/json` + `responseJsonSchema`     | `streamGenerateContent?alt=sse` |
| `ollama.ts`     | `fetch` to `/api/chat`                                      | `format: <JSON schema>`                                         | NDJSON                          |

**Anthropic specifics.** The default model is `claude-opus-5-5`. Requests use `betas: ["server-side-fallback-2026-07-01"]` with `fallbacks: "default"`. `thinking` is omitted, so the model runs adaptive thinking, and `output_config.effort` is set explicitly. No `temperature`, `top_p` or `top_k` is sent, there is no assistant prefill and no forced `tool_choice`. Long outputs are streamed and read with `finalMessage()`. `stop_reason` is checked before any content is read: `refusal` and `max_tokens` become typed errors.

**Validation and repair.** `json.ts` strips code fences, extracts the outermost JSON value and fixes trailing commas, then validates the result with zod. If validation fails, the adapter retries once. The retry appends the invalid output and a user message that lists the zod issues.

### Error taxonomy

All adapters throw `AIError` with a `kind` and a user-facing hint:

| Kind             | Typical cause                                       | Hint shown                                                      |
| ---------------- | --------------------------------------------------- | --------------------------------------------------------------- |
| `auth`           | 401/403                                             | The key is invalid or lacks access. Re-enter it in Settings.    |
| `rate_limit`     | 429                                                 | Rate limited. Wait and retry (requests back off automatically). |
| `network`        | DNS or offline                                      | Check your connection.                                          |
| `cors`           | Browser blocked the request (mostly Ollama)         | Set `OLLAMA_ORIGINS` to this site's origin.                     |
| `refusal`        | `stop_reason: "refusal"` or a provider safety block | The model declined. Rephrase or try another provider.           |
| `invalid_output` | JSON still invalid after the repair retry           | Try again or choose a stronger model.                           |
| `truncated`      | `max_tokens` or length finish                       | Output was cut off. Reduce the medication list or retry.        |
| `bad_request`    | 400 or 404 (for example an unknown model name)      | Check the model name.                                           |
| `server`         | 5xx or overloaded                                   | The provider had a problem. Retry later.                        |
| `aborted`        | The user cancelled                                  | No message needed.                                              |

`fetchWithRetry` retries network failures, 429 and 5xx responses with exponential backoff and jitter. It honours `Retry-After` and stops as soon as the `AbortSignal` fires.

## 6. 3D and performance

- Canvases (the hero capsules and the interaction graph) are loaded with `next/dynamic` and `ssr: false`, and each is wrapped in an error boundary. If WebGL fails, a static fallback is shown.
- Geometry is procedural (capsules from `CapsuleGeometry`). No external model files are loaded.
- The quality setting can be `auto`, `high`, `low` or `off`. In `auto`, drei's `PerformanceMonitor` drops to `low` when the frame rate falls. `low` caps the DPR at 1, turns off postprocessing bloom and renders fewer objects. `off` replaces the canvas with a static illustration.
- With `prefers-reduced-motion`, scenes render without continuous animation (`frameloop="demand"`), and framer-motion transitions are reduced.
- Theme-aware materials: colours, lights and bloom strength are read from the active theme's tokens, so the scenes read correctly in light and dark modes.

## 7. Accessibility

- The target is WCAG 2.2 AA. Colour tokens are chosen for at least 4.5:1 text contrast in both themes. Severity is never conveyed by colour alone: there is always a text label as well.
- Everything works from the keyboard: visible focus rings, a focus-trapped Drawer that closes on `Esc`, roving tabs, the command palette (`Ctrl/Cmd + K`) and `/` to focus medication search.
- The 3D graph is decorative for assistive technology (`aria-hidden`). An equivalent list of nodes and edges, each a focusable button, provides the same details.
- Form fields have programmatic labels. Async status messages use polite live regions. The disclaimer is always visible.

## 8. Testing strategy

| Level       | Tool                                                        | Scope                                                                                                                                                      |
| ----------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | Vitest                                                      | Pair generation, severity mapping, grounding and excerpt extraction, schedule and adherence maths, zod schemas, JSON repair, fetchWithRetry, the TTL cache |
| Crypto      | Vitest + `fake-indexeddb` + WebCrypto                       | Encrypt/decrypt round trip, non-extractable device key, clear keys                                                                                         |
| Adapters    | Vitest with mocked `fetch` and a mocked `@anthropic-ai/sdk` | Request shape (for example no `temperature` for Anthropic), error mapping, refusal handling, repair retry                                                  |
| API clients | Vitest with mocked `fetch`                                  | RxNav and openFDA parsing, caching, cancellation                                                                                                           |
| Components  | React Testing Library                                       | Severity badges, empty states and key UI states                                                                                                            |
| Smoke       | Playwright                                                  | Home, demo sandbox and exit, Settings drawer, theme, /privacy, /terms, /support, 404, a 390px mobile viewport                                              |

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests and the build on Node 24 (Node 20 is end-of-life). A separate e2e job runs with `continue-on-error`.

## 9. Offline (PWA)

`npm run build` runs `next build` and then `scripts/generate-sw.mjs`, which writes `out/sw.js`. Its cache name is stamped with a hash of the build's files, so each deploy replaces the previous cache on activation. The worker:

- precaches the pages (`/`, `/privacy`, `/terms`, `/support`, `/404`), `/_next/static/*`, icons and the manifest;
- serves navigations network-first, falling back to the cached page when offline;
- handles only same-origin `GET` requests, so calls to AI providers, RxNav and openFDA are never intercepted or cached.

`components/layout/ServiceWorker.tsx` registers it in production builds only. `render.yaml` serves `/sw.js` with `Cache-Control: no-cache`.

## 10. Content pages

`/privacy`, `/terms` (with the accessibility statement) and `/support` use `components/layout/PageShell.tsx` (disclaimer, header, footer). The donation configuration lives in `src/lib/support.ts`; a unit test asserts the BTC and ETH addresses exactly, and QR codes are rendered locally from `qrcode`'s module matrix as an SVG path.
