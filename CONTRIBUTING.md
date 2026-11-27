# Contributing to RxGuard

Thanks for your interest in improving RxGuard. This guide explains how to set up the project, the conventions we follow, and how to submit changes.

By participating you agree to abide by the [Code of Conduct](CODE_OF_CONDUCT.md).

## Ground rules

- **Local-first, always.** Do not add a backend that stores user data, analytics or tracking. API keys must never leave the browser except in requests to the provider the user selected.
- **Not medical advice.** Keep the disclaimer visible, and keep medical copy cautious and sourced. AI findings must stay grounded in cited label sections or be flagged as general knowledge.
- **Never commit secrets** or real personal health information, including in tests, fixtures and screenshots.
- **Security issues** go through private reporting. See [SECURITY.md](SECURITY.md).

## Getting started

```bash
git clone https://github.com/YOUR_USERNAME/rxguard.git
cd rxguard
npm install          # also installs the Husky pre-commit hook
npm run dev
```

Node.js 20.19 or newer is required.

## Before you open a pull request

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The pre-commit hook runs ESLint and Prettier on staged files through lint-staged. CI runs the same checks.

## Project conventions

- **Structure:** feature code lives in `src/features/<feature>/{components,lib}`. Shared primitives go in `src/components/ui`, global state in `src/stores` (zustand), and infrastructure in `src/lib`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- **Types:** TypeScript is in strict mode, and `any` is not allowed. Domain types are inferred from zod schemas in `src/domain/schemas.ts`. Add new schemas there.
- **Pure logic first:** put business logic in `lib/` as pure functions with unit tests. Keep components thin.
- **LLM output:** always validate it with zod through the provider layer. Do not parse model output by hand in components.
- **Styling:** use Tailwind with the CSS-variable design tokens from `globals.css`. Use only solid colours (no blended fills). Check every change in both light and dark themes.
- **Accessibility:** every control must be keyboard reachable, have a visible focus ring and a label, and meet AA contrast. Never convey severity by colour alone.
- **3D:** load canvases with `next/dynamic({ ssr: false })`, respect `prefers-reduced-motion` and the quality setting, and do not load external model files.
- **Tests:** use Vitest with React Testing Library. Mock `fetch` and the Anthropic SDK, and never call real provider APIs in tests.

## Commit messages

We loosely follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(interactions): verify label citations` or `fix(ai): map Gemini 429 to rate_limit`.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Keep each PR focused, and include tests for new logic.
3. Fill in the PR template, including light and dark screenshots for UI changes.
4. Add an entry under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for user-facing changes.

## Reporting bugs and requesting features

Use the issue templates. Do not paste API keys or personal health details.
