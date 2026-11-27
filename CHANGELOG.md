# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-11-27

### Safety fixes

- The demo now runs in a sandbox: sample data is swapped into memory while every write to storage is blocked, a "Demo mode - exit" banner is shown, and exiting restores your own list, profile, results and history. It no longer overwrites user data.
- A stale interaction report can no longer read as "safe": when your list or profile changes, the summary, findings, empty state and sources are hidden and only the stale notice and **Re-run** remain. The tab badge counts only current, matched findings, and label sources are filtered to the current list.
- Demo results only apply when the list and profile match the sample exactly, so an edited demo medication is treated as stale.
- Deterministic duplicate-therapy checks (no AI key needed): the same product twice, the same active ingredient in several products (e.g. Tylenol + Norco), two drugs from the same class, and the total daily acetaminophen when computable. Adding a duplicate asks for confirmation.
- Combination products keep every ingredient and strength in their names (including brand brackets and "12/24 HR ... Extended Release"), and the check fetches an FDA label for each ingredient, warning when one is missing.
- Renaming a medication clears its stale RxCUI and ingredients and marks it manual; a strength change drops the RxCUI.
- Corrected the claim "Keys and data never leave your browser" to "No RxGuard server. Data goes only to the services you choose."

### Fixed

- Adherence no longer counts today's dose before its grace window ends.
- Dose history follows a medication when its times are edited.
- Reminders fire for doses just before midnight when the tab wakes after midnight.
- A scheduled medication can no longer be saved with zero dose times.
- "Re-check with profile" runs the check; profile Reset asks for confirmation and can be undone.
- Wallet card: human-readable labels, "List updated" is the date the list last changed, findings from an out-of-date check are left off.
- Cost tips are kept across tab switches and cleared when the list changes.
- Long lists are checked in batches of 18 pairs with a progress bar; 3D graph labels no longer overlap.
- Medication search results are tied to the query they answer.
- Pluralisation ("1 medication · 0 pairs") and a visible overflow affordance on the mobile tab strip.

### Added

- Units preference (Imperial / Metric) in the profile and in Settings. It defaults to Imperial for US browsers (en-US, or the US, LR or MM region) and Metric elsewhere. Weight is entered and shown in the chosen unit, including on the wallet card, and validation messages use it too. Values are always stored in kilograms with the exact conversion (1 lb = 0.45359237 kg), and switching units converts the entered value instead of clearing it.
- The AI prompt sends weight in both units, e.g. "80 kg (176.4 lb)". Backups keep metric values plus the units preference; older backups without it still import.
- Late logging for the previous 7 days.
- Optional sex and weight in the profile, passed to the condition-aware check.
- Wallet card details: name, emergency contact, prescriber and pharmacy (printed only).
- As-needed (PRN) dose log with interval and daily-maximum warnings and history.
- Refill tracking with days left, a configurable low-supply alert and a "Refilled" action.
- Add to calendar: client-side `.ics` export of daily dose times.
- Installable PWA with an offline app-shell service worker (never caches API requests).
- Three-step first-run guide.
- Backup and restore (versioned JSON, zod-validated, preview, merge or replace; never includes API keys) and **Delete all my data**.
- `/privacy`, `/terms` (with an accessibility statement), `/support` (GitHub Sponsors, Ko-fi, Buy Me a Coffee, BTC and ETH with local QR codes) and a branded 404 page.
- Mobile header menu, "Star on GitHub" links, footer links, `favicon.ico`, PWA icons and `.github/FUNDING.yml`.
- Accessible confirm dialogs (and undo toasts) for destructive actions.

### Changed

- The site URL defaults to `https://rxguard.app`; canonical URLs are set on every page. `render.yaml` declares the custom domains.
- The settings drawer is now called "Settings" and includes a "Your data" section.

## [0.1.0] - 2026-11-27

### Added

- Medication management with RxNorm/RxNav search and autocomplete, plus label-photo scanning through a vision LLM.
- Pairwise interaction checker grounded in openFDA drug label sections, with structured findings (severity, mechanism, management) and verified label-section citations.
- Food, alcohol and supplement notes, and condition-aware alerts based on an optional profile.
- Interactive 3D interaction network graph with edges coloured by severity, plus an accessible list alternative.
- Daily dose timeline, in-app browser notification reminders, and adherence history in IndexedDB.
- Streamed generic and cost tips, labelled as general information.
- Printable wallet card (print or save as PDF).
- Demo mode with a sample medication list and precomputed results.
- BYOK provider layer for Anthropic (default, `claude-opus-5-5`), OpenAI, Google Gemini, OpenRouter and Ollama, with zod validation and JSON repair.
- AES-GCM encrypted key storage, using a non-extractable device key in IndexedDB.
- Light, dark and system themes, command palette, toasts, skeletons, error boundaries, and a 3D quality toggle with automatic downgrade.
- Static export, Render Blueprint with security headers, CI workflow, Vitest unit tests and Playwright smoke tests.

[Unreleased]: https://github.com/drmedhealth/rxguard/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/drmedhealth/rxguard/releases/tag/v0.2.0
[0.1.0]: https://github.com/drmedhealth/rxguard/tree/bfdf805dd2cdf6afa17c1a2d3c1c153396c8bec6
