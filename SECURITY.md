# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.2.x   | Yes       |
| 0.1.x   | No        |

## Reporting a vulnerability

Please **do not open a public issue** for security problems. Use GitHub's **private vulnerability reporting** instead: go to the repository's **Security** tab, then **Report a vulnerability** (`/security/advisories/new`).

Please include the affected version or commit, the steps to reproduce, the impact, and any suggested fix. We aim to acknowledge reports within 72 hours and to share a remediation plan within 14 days. We credit reporters unless they ask us not to.

## How RxGuard handles API keys (BYOK)

RxGuard has **no backend**. It is a static site, and every request to an AI provider goes directly from your browser to that provider.

1. **Entry.** You paste a key in the Settings drawer. The key is never sent to any RxGuard server, because there is none.
2. **Device key.** On first use, the app generates an AES-GCM 256-bit `CryptoKey` with WebCrypto (`crypto.subtle.generateKey`) and `extractable: false`. It is stored in IndexedDB (database `rxguard`, store `keys`). Because it is non-extractable, its raw bytes cannot be read by JavaScript, including RxGuard's own code.
3. **Encryption at rest.** Each provider key is encrypted with a fresh random 96-bit IV. Only the envelope `{ v: 1, iv, ct }` (base64) is written to `localStorage` under `rxguard.keys.v1`.
4. **Use.** When a request is made, the key is decrypted in memory and placed in that provider's auth header (or, for Gemini, its API key parameter). It is not logged, persisted in plain text, or included in error reports.
5. **Removal.** **Clear keys** deletes `rxguard.keys.v1` and the device `CryptoKey`. **Settings → Delete all my data** removes everything RxGuard stored: localStorage, IndexedDB, the keys, Cache Storage and the service worker.
6. **Backups.** Exported backup files never contain API keys, but they do contain your health information in plain JSON. Store them like any other medical document.

## Threat model

**In scope (mitigated)**

- Keys readable in plain text from `localStorage`, browser profile backups, or a casual look in DevTools.
- Keys leaking to third parties: the CSP `connect-src` in `render.yaml` limits outbound connections to the known provider, RxNav and openFDA endpoints.
- Clickjacking (`frame-ancestors 'none'`, `X-Frame-Options: DENY`) and MIME sniffing (`nosniff`).
- Model output injection: all LLM output is parsed as data, validated with zod, and rendered through React's escaping. It is never inserted as HTML.
- Imported backups are untrusted input: they are size-limited, parsed as JSON, validated with zod and previewed before anything is written.
- The service worker only handles same-origin GET requests and never caches requests to AI providers, RxNav or openFDA.
- Donation addresses are asserted exactly in a unit test. Only trust the addresses on rxguard.app or github.com/drmedhealth/rxguard; forks may change them.

**Out of scope (not fully mitigated)**

- **XSS on the RxGuard origin.** Script running in the page can ask WebCrypto to decrypt keys, even though it cannot export the device key. Mitigations: no third-party scripts, no `dangerouslySetInnerHTML` with untrusted data, and a restrictive CSP. Report any XSS as a vulnerability.
- **Malicious or compromised browser extensions** with page access.
- **Shared or compromised devices and OS accounts.** Anyone using your browser profile can use the stored key. Use **Clear keys** on shared machines, and set spending limits on your provider account.
- **Provider-side handling** of the data you send. Your medication list, profile and label photos are processed under your chosen provider's terms. Use Ollama if you need fully local inference.

## Safe defaults for self-hosters

- Keep the security headers from `render.yaml` (or the equivalent) when deploying elsewhere.
- If you add a custom Ollama host, add only that exact origin to `connect-src`.
- Do not add analytics or third-party scripts without updating the CSP and this document.
