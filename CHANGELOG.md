# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/YOUR_USERNAME/rxguard/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/YOUR_USERNAME/rxguard/releases/tag/v0.1.0
