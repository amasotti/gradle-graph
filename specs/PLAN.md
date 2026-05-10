# gradle-graph — Implementation Plan

**Goal:** TypeScript CLI that parses Gradle dependency output, enriches metadata, and serves an interactive Vue 3 + Cytoscape.js graph UI.

Reference: `specs/SPECS.md` for full design. `AGENTS.md` for working conventions.

---

## Phase 0 — Monorepo Scaffolding

- [ ] Root `package.json` with pnpm workspace scripts (`build`, `test`, `typecheck`, `lint`, `format`)
- [ ] `pnpm-workspace.yaml` pointing to `packages/*`
- [ ] Root `tsconfig.json` with project references to `shared`, `cli`, `ui`
- [ ] `.gitignore`, biome v2 is our linter and formatter, add configs and ignore file
- [ ] `packages/shared/` package skeleton (`package.json`, `tsconfig.json`, `src/index.ts`)
- [ ] `packages/cli/` package skeleton (`package.json`, `tsconfig.json`, vitest config)
- [ ] `packages/ui/` package skeleton (`package.json`, `vite.config.ts`, `index.html`)
- [ ] Verify `pnpm install` resolves workspace deps and `pnpm typecheck` passes on empty stubs

---

## Phase 1 — Shared Types

- [x] Define all core interfaces in `packages/shared/src/types.ts`:
  `NodeId`, `GraphNode`, `GraphEdge`, `Graph`, `NodeMetadata`, `License`,
  `ModuleInfo`, `Warning`, `RawNode`, `RawEdge`, `RawGraph`, `ExtractOpts`
- [x] Export all types from `packages/shared/src/index.ts`
- [x] Build shared package; confirm `cli` and `ui` can import from `@gradle-graph/shared`

---

## Phase 2 — CLI Utilities

- [x] `packages/cli/src/util/logger.ts` — pino logger, `--verbose` level switching, log-file rotation
- [x] `packages/cli/src/util/exec.ts` — `spawn` wrapper: streams stdout/stderr, rejects on non-zero exit, surfaces Gradle stderr verbatim
- [x] `packages/cli/src/util/gradle-detect.ts` — locate `gradlew`, read project name from `settings.gradle.kts`, enumerate submodules
- [x] Unit tests for `gradle-detect` (fixture directory trees, missing `gradlew` path)

---

## Phase 3 — Adapter Interface + Text Parser

- [x] `packages/cli/src/adapters/types.ts` — `DependencySource` interface (`name`, `isAvailable`, `extract`)
- [x] Capture real `./gradlew :dependencies` output for Gradle 7, 8, 9 into `packages/cli/tests/fixtures/` (normal, BOM-driven, version-conflict, multi-module, project-dep, `(*)` truncation, `(n)` marker cases)
- [x] `packages/cli/src/adapters/gradle-text.ts` — section splitter, tree-line regex, two-pass `(*)` resolver, `(c)` skip, warning emission
- [x] `packages/cli/tests/adapters/gradle-text.test.ts` — one test per fixture, assert node count, edge count, conflict flags, warnings

---

## Phase 4 — Graph Model

- [x] `packages/cli/src/model/coords.ts` — GAV parse/format helpers, `parseGAV`, `formatGAV`, `toNodeId`
- [x] `packages/cli/src/model/graph.ts` — `buildGraph()` (dedup nodes, compute `depth`, `modules[]`, `hasVersionConflict`), `toCytoscape()` (wire format per `SPECS.md §7.2`)
- [x] Unit tests for `buildGraph` and `toCytoscape` using synthetic `RawGraph` inputs

---

## Phase 5 — Metadata Enrichment

- [x] `packages/cli/src/enrichment/cache.ts` — read/write `~/.cache/gradle-graph/<g>/<a>/<v>.json`, schema `_v` field, version-bump invalidation
- [x] `packages/cli/src/enrichment/pom-cache.ts` — scan `~/.gradle/caches/modules-2/files-2.1/` for matching POM, extract description + licenses + scm URL
- [x] `packages/cli/src/enrichment/deps-dev.ts` — `GET https://api.deps.dev/v3/systems/maven/packages/<g>:<a>/versions/<v>`, map to `NodeMetadata`
- [x] `packages/cli/src/enrichment/enricher.ts` — orchestrate cache → local POM → deps.dev → Maven Central chain, `p-limit(8)` concurrency, failure = `{ status: 'unavailable' }`
- [x] Unit tests for cache read/write (temp dir), enricher fallthrough chain (mock HTTP)

---

## Phase 6 — HTTP Server

- [x] `packages/cli/src/server/server.ts` — Fastify instance, port discovery (7777→7799), graceful shutdown
- [x] `packages/cli/src/server/routes.ts` — `GET /api/health`, `GET /api/graph`, `GET /api/node/:id`; RFC 7807 error schema
- [x] `packages/cli/src/server/static.ts` — serve `dist/ui/` as static assets, SPA fallback to `index.html` _(deferred to Phase 8 — UI dist does not exist yet)_
- [x] `packages/cli/tests/server/routes.test.ts` — inject requests, assert response shapes and status codes

---

## Phase 7 — CLI Entry

- [x] `packages/cli/src/index.ts` — `commander.js` setup with all flags from `SPECS.md §10`
- [x] Config file loading: `.gradle-graph.json` / `.gradle-graph.yml`, CLI flags override
- [x] Pipeline wiring: detect → extract → enrich → build graph → start server → open browser (honours `--no-open`)
- [x] `--json` mode: print graph to stdout, no server
- [x] `--offline` mode: skip deps.dev + Maven Central, local cache only

---

## Phase 8 — UI Foundation

- [x] `packages/ui/src/types/graph.ts` — re-export from `@gradle-graph/shared`
- [x] `packages/ui/src/api/client.ts` — typed `fetchGraph()`, `fetchNode(id)` wrappers
- [x] `packages/ui/src/stores/graph.ts` — Pinia store: raw graph, selected node, loading/error state
- [x] `packages/ui/src/composables/useGraphData.ts` — calls `fetchGraph()`, populates store on mount
- [x] `packages/ui/src/composables/useFilters.ts` — filter state (single config for MVP), derived element visibility
- [x] `packages/ui/src/composables/useCytoscape.ts` — `cy` instance lifecycle, recreate on dataset change, show/hide on filter change (never remove elements)

---

## Phase 9 — UI Components (MVP)

- [x] `packages/ui/src/components/GraphCanvas.vue` — Cytoscape host, fcose layout params from `SPECS.md §9.4`, node visual encoding (colour, size) from `SPECS.md §9.3`
- [x] `packages/ui/src/components/DetailPanel.vue` — node detail view (artifact, group, version, description, license, repo, homepage, published, configurations, in-degree, depth); project summary when no node selected
- [x] `packages/ui/src/components/FilterBar.vue` — single-config dropdown (MVP), search box stub
- [x] `packages/ui/src/components/Legend.vue` — colour/size legend per `SPECS.md §9.2`
- [x] `packages/ui/src/App.vue` — layout shell: FilterBar top, GraphCanvas centre-left, DetailPanel right, Legend bottom
- [x] Component tests (`@vue/test-utils` + vitest): DetailPanel renders all metadata fields; FilterBar emits correct events

---

## Phase 10 — Build + Distribution

- [ ] `pnpm build` sequence: `shared` → `cli` → `ui`; UI `dist/` is copied into CLI package before CLI build
- [ ] `bin/gradle-graph` shim pointing to `dist/cli/index.js`
- [ ] Smoke test: `node dist/cli/index.js --help` exits 0 with expected output
- [ ] Verify `npx .` against a local Gradle project opens browser and renders graph

---

**MVP checkpoint — v0.1.0 tag**

---

## Phase 11 — Multi-Config + Conflict Highlighting (v0.2.0)

- [ ] Extend `useFilters.ts`: multi-select configuration filter (AND logic, node visible if in ≥1 selected config)
- [ ] `FilterBar.vue`: multi-select config dropdown, "conflicts only" toggle
- [ ] Graph model: `hasVersionConflict` flag already set; ensure `toCytoscape` carries it
- [ ] `GraphCanvas.vue`: orange ring overlay on conflict nodes; on "conflicts only" mode, hide non-conflict + non-predecessor nodes
- [ ] `DetailPanel.vue`: version conflict section ("Requested X → Selected Y")
- [ ] Tests: useFilters multi-config logic; conflict node visibility

---

## Phase 12 — dependencyInsight "Why" Panel (v0.2.0)

- [ ] `packages/cli/src/adapters/gradle-insight.ts` — spawn `dependencyInsight`, parse "why" tree into structured format, in-memory cache keyed by `<module>:<cfg>:<g:a>`
- [ ] `packages/cli/src/server/routes.ts`: add `GET /api/insight/:id?cfg=<cfg>` route
- [ ] `packages/ui/src/api/client.ts`: add `fetchInsight(id, cfg)` wrapper
- [ ] `DetailPanel.vue`: "Show why this is here" expandable section, triggers `/api/insight/:id`, renders tree
- [ ] Tests: insight route returns structured response; DetailPanel renders "why" tree

---

## Phase 13 — Search + Module Focus (v0.2.x)

- [ ] `packages/ui/src/components/SearchBox.vue` — substring match on `group:artifact`; center camera + select node on match
- [ ] `useFilters.ts`: "module focus" mode — when a module node is clicked, offer to isolate its transitive closure
- [ ] Wire search into `FilterBar.vue`

---

**v0.2.0 checkpoint**

---

## Phase 14 — Init-Script Adapter (v0.3.0)

- [ ] Bundle `init.gradle.kts` resource into CLI package
- [ ] `packages/cli/src/adapters/gradle-init-script.ts` — invoke `ggDumpGraph` task, parse JSON output into `RawGraph`
- [ ] Register adapter in CLI with `--adapter init-script` flag
- [ ] Tests: adapter returns correct `RawGraph` from fixture JSON output

---

## Phase 15 — License Report Tab + OSV Advisories (v0.3.0)

- [ ] Add license aggregation to `enricher.ts` — count nodes per SPDX licence ID
- [ ] New panel tab in `DetailPanel.vue` or separate `LicenseReport.vue` component
- [ ] `packages/cli/src/enrichment/osv.ts` — query `api.osv.dev` for known advisories per GAV (stretch; wrap in feature flag in config)
- [ ] Advisory overlay on graph nodes where advisories exist

---

## Phase 16 — Module-Isolated Views + Static Export (v0.4.0)

- [ ] `useFilters.ts`: "isolate module" persists across interactions (not just one click)
- [ ] `FilterBar.vue`: "Reset isolation" button
- [ ] `--json` mode: also support `--export-html` flag that writes a self-contained `graph.html` (embed JSON + minimal Cytoscape runtime)

---

**v0.4.0 checkpoint**

---

## Phase 17 — Schema Stability + Adapter SDK (v1.0.0)

- [ ] Freeze wire format; add `schemaVersion` field to `/api/graph` response
- [ ] Document `DependencySource` adapter contract in `README.md` with example custom adapter
- [ ] Validate: existing UI still works against schema v1 response (integration test)

---

## Phase 18 — E2E Suite (v1.0.0)

- [ ] Playwright config in `packages/ui/` with `baseURL` pointing to CLI server
- [ ] E2E smoke test: `npx gradle-graph ./tests/fixture-project` → UI loads, node count matches expected, click a node, assert detail panel populates
- [ ] CI: unit + component tests on every push; integration + E2E nightly (gate on `INTEGRATION=1`)

---

**v1.0.0 tag**
