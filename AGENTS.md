# AGENTS.md

Operational guide for AI coding agents (Claude Code, Cursor, Copilot, etc.) working in this repository. Read this **before** any other file in the repo. The full design lives in `SPECS.md`; this file is the short, opinionated "how to work here" companion.

## Project at a glance

`gradle-graph` is a TypeScript CLI that visualizes the **external dependency graph** of a Gradle project in an interactive Vue 3 + Cytoscape.js dashboard. The CLI extracts dependencies (default adapter parses `./gradlew dependencies` text output), enriches each `group:artifact:version` with metadata (deps.dev → Maven Central POM → local Gradle cache), and serves a local web UI on `:7777`.

- **Language:** TypeScript strict, Node.js ≥ 20
- **Package manager:** pnpm (workspaces)
- **Frontend:** Vue 3 `<script setup>`, Vite, Pinia, Tailwind, Cytoscape.js
- **Backend:** Fastify, pino, p-limit
- **Tests:** vitest (unit + integration), Playwright (E2E, v1.1+)
- **Targets:** Gradle/Kotlin projects only. Not a generic build-system tool.

## Repo structure

```
packages/
├── shared/   Shared TS types (Graph, Node, Edge, Metadata) — single source of truth
├── cli/      Node CLI: adapters, enrichment, server
└── ui/       Vue 3 frontend
```

Always edit types in `packages/shared/src/types.ts` and import from `@gradle-graph/shared` in both `cli` and `ui`. Never duplicate type definitions across packages.

## Cardinal rules

1. **Do not refactor speculatively.** This is an early-stage project. If you're tempted to "clean up" code that isn't directly in scope of the task, don't. Add a TODO if you must.
2. **The text parser is load-bearing.** Any change to `packages/cli/src/adapters/gradle-text.ts` must be accompanied by a fixture-based test. Never change the parser without first looking at `packages/cli/tests/fixtures/`. If you encounter a parsing bug, the fix is "add a fixture that reproduces it, then make the parser handle it" — not "guess at the regex."
3. **Adapter pattern is sacred.** All dependency-source code lives behind `DependencySource` (see `packages/cli/src/adapters/types.ts`). Do not bypass it. Do not import Gradle-specific code into the server, enrichment, or UI layers.
4. **Wire format is contract.** The shape returned by `GET /api/graph` (Cytoscape elements + meta) is documented in `SPECS.md §7.2`. Breaking changes require a schema version bump and a UI version compatibility check.
5. **Network calls are best-effort.** Enrichment failures must not crash the pipeline. Always fall through the source chain (cache → local POM → deps.dev → Maven Central) and end at `{ status: 'unavailable' }`.
6. **Cache keys are immutable.** GAV (group:artifact:version) is immutable in Maven Central. Cached metadata at `~/.cache/gradle-graph/<g>/<a>/<v>.json` does not expire. Invalidation is by `_v` schema bump only.

## What goes where

| Concern | Location |
|---|---|
| Parsing Gradle output | `packages/cli/src/adapters/gradle-text.ts` |
| Per-node "why" lookup | `packages/cli/src/adapters/gradle-insight.ts` |
| Spawning gradle | `packages/cli/src/util/exec.ts` (always go through this) |
| HTTP API routes | `packages/cli/src/server/routes.ts` |
| Wire-format conversion | `packages/cli/src/model/graph.ts` (`toCytoscape()` lives here) |
| Vue components | `packages/ui/src/components/` |
| Cytoscape lifecycle | `packages/ui/src/composables/useCytoscape.ts` |
| Filter logic | `packages/ui/src/composables/useFilters.ts` |
| API client | `packages/ui/src/api/client.ts` |
| Shared types | `packages/shared/src/types.ts` |

If you can't decide where new code goes, prefer creating a new file in the most specific subdirectory over expanding an existing file beyond ~300 lines.

## Development workflow

```bash
# install
pnpm install

# dev (two terminals)
pnpm --filter @gradle-graph/cli dev -- ./path/to/some/gradle-project   # CLI on :7777
pnpm --filter @gradle-graph/ui dev                                      # Vite on :5173 (proxies /api → :7777)

# run tests
pnpm test                       # all unit + frontend
pnpm test:integration           # gated by INTEGRATION=1, runs real Gradle

# build for release
pnpm build                      # builds shared → cli → ui (in order); UI dist is bundled into CLI

# typecheck only
pnpm typecheck

# lint + format
pnpm lint
pnpm format
```

If a task asks for "run gradle-graph against project X," use the dev command above with the path. Don't `npm install -g`; don't use `npx`.

## Testing expectations

- **New parser logic:** add a fixture in `packages/cli/tests/fixtures/<scenario>.txt` capturing the real Gradle output, then a test that asserts the parsed graph. Real Gradle output, not synthetic — capture from a real project.
- **New API route:** test request and response shape in `packages/cli/tests/server/`.
- **New Vue component:** snapshot test for static rendering, interaction tests for behavior. No Cytoscape canvas snapshots.
- **Performance changes:** if you touch the parser or enricher, run against the largest fixture and confirm budgets in `SPECS.md §16` still hold.

A change without tests for changed logic is incomplete. Don't ask for permission to add tests; add them.

## Style

- TypeScript strict everywhere. No `any` without an inline `// eslint-disable-next-line` and a one-line reason.
- Prefer `interface` over `type` for object shapes; `type` for unions.
- No default exports except in Vue SFCs.
- Imports: `@gradle-graph/shared` for cross-package, relative within a package.
- Logging: always `pino` via `util/logger.ts`. Never `console.log` in committed code.
- Error messages should name the thing that failed: "Failed to parse line 47 of `:app:dependencies` output" — not "Parse error."
- Conventional commits (matches Toni's house style): `feat(parser): handle (n) not-resolved markers`.

## Things you will be tempted to do — don't

- **Don't** add a second graph layout library "for flexibility." `cytoscape-fcose` is the only layout. If it's wrong, change it; don't accumulate.
- **Don't** add new metadata sources without checking against the cache → POM → deps.dev → Maven Central chain. Adding a fifth source means bumping the chain spec in `SPECS.md §6`.
- **Don't** add a database. v1 is in-memory only. Cache files on disk are JSON, one per GAV.
- **Don't** add SSR, SSG, or any Vue Router routes beyond the single SPA. The UI is one page.
- **Don't** auto-open the browser without honoring `--no-open`.
- **Don't** swallow Gradle stderr. On failure, print it to the user verbatim — they need it.
- **Don't** invoke `dependencyInsight` for the full graph. It's per-node, on demand, triggered by clicking a node in the UI.
- **Don't** add telemetry or "anonymous usage stats." This tool runs locally. It calls deps.dev for metadata; that's the only external service.

## When you're stuck

- **Parser ambiguity:** dump the offending Gradle output to a fixture, write a failing test, then read `SPECS.md §5.2` and `https://docs.gradle.org/current/userguide/viewing_debugging_dependencies.html`. The `(*)`, `(c)`, `(n)`, and `->` markers are the gotchas.
- **Cytoscape rendering weirdness:** check `useCytoscape.ts` first. The `cy` instance is recreated on dataset change but reused on filter change — show/hide via `display: none`, not element removal.
- **Enrichment latency:** check `p-limit` concurrency and the cache hit rate logged at `debug` level.
- **A test is flaky:** it's almost certainly a parser fixture that was captured against a slightly different Gradle version. Re-capture against the version pinned in `tests/fixtures/.gradle-version`.

## What "done" looks like for a task

A task is complete when:

1. Code compiles, `pnpm typecheck` passes.
2. `pnpm test` passes (including any tests you added).
3. If you touched the parser, fixtures cover the change.
4. If you touched a public type in `@gradle-graph/shared`, the wire format in `SPECS.md §7.2` still matches (or has been updated explicitly).
5. If you touched UX, the change has been driven against a real Gradle project (see dev workflow), not just unit tests.
6. Conventional-commit message names the surface area: `feat(ui)`, `fix(parser)`, `chore(deps)`, etc.

## Out of scope — push back politely

If a task asks for any of the following, surface that it's out of v1 scope and confirm before doing it:

- Module-only graph view (Vannik-style). v1 is external deps.
- Maven, sbt, npm support. Adapter pattern allows it later; not now.
- Multi-user / hosted server mode.
- Authentication.
- Persistent storage beyond the GAV metadata cache.
- A "compare two graphs" diff mode (v0.4 roadmap).
- IDE integration / language server / VS Code extension.

## Anchors

- Spec: `SPECS.md` — read it before non-trivial work.
- Roadmap: `SPECS.md §18`.
- Performance budgets: `SPECS.md §16`.
- Wire format: `SPECS.md §7.2`.
- Adapter contract: `packages/cli/src/adapters/types.ts` (and `SPECS.md §5.1`).
