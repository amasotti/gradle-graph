# gradle-graph

Interactive visualizer for the **external dependency graph** of a Gradle/Kotlin project. CLI parses
`./gradlew dependencies`, enriches each `group:artifact:version` with metadata (deps.dev → Maven Central POM → local
Gradle cache), and serves a Vue 3 + Cytoscape.js dashboard on `http://127.0.0.1:7777`.

> **Status:** MVP (v0.1.0). Single-config text adapter, deps.dev enrichment, force-directed graph with detail panel. See
`specs/PLAN.md` for roadmap.

---

## Requirements

- Node.js ≥ 24
- pnpm 11 (`corepack enable` works)
- A Gradle project with a working `./gradlew` (Gradle 6.x–9.x)

---

## Quickstart (from source)

```bash
pnpm install
pnpm build
node packages/cli/dist/index.js /path/to/your/gradle/project
```

Browser opens at `http://127.0.0.1:7777`. `Ctrl-C` in the terminal stops the server.

### Common flags

```
gradle-graph [path] [options]

  -c, --config <name...>    Gradle configurations (default: runtimeClasspath)
  -m, --module <name...>    Limit to specific modules
  --port <number>           Server port (auto-increments 7777-7799 if taken)
  --no-open                 Do not open browser
  --no-cache                Bypass enrichment cache
  --offline                 Skip network enrichment (local Gradle cache + on-disk cache only)
  --gradle-args <args>      Extra args forwarded to gradlew (whitespace-split)
  --gradle-cmd <cmd>        Replace ./gradlew with a custom invocation, e.g.
                            "doppler run -- ./gradlew" or "./scripts/ci-wrapper.sh"
  --json                    Print Cytoscape JSON to stdout, do not start server
  -v, --verbose             Verbose logs
```

A `.gradle-graph.json` / `.gradle-graph.yml` at the project root supplies defaults; CLI flags override.

#### Useful Gradle configurations

The `-c` flag accepts any Gradle configuration name. Useful ones beyond the default:

| Configuration          | What it shows                                                              |
| ---------------------- | -------------------------------------------------------------------------- |
| `runtimeClasspath`     | What ships at runtime — the default                                        |
| `compileClasspath`     | Compile-time deps only; excludes runtime-only libs (JDBC drivers, Logback) |
| `testRuntimeClasspath` | Runtime + test deps (JUnit, MockK, Testcontainers)                         |
| `testCompileClasspath` | Test compile surface; useful to audit test-scoped API exposure             |
| `annotationProcessor`  | Kapt/APT processors only — often surprisingly large                        |

You can pass multiple configurations at once. The graph then shows all of them, and the configuration dropdown in the UI lets you switch between views:

```bash
# See runtime vs test surface side-by-side
gradle-graph . -c runtimeClasspath testRuntimeClasspath

# Audit annotation processor overhead
gradle-graph . -c annotationProcessor
```

#### Projects with secrets or custom env

Some projects need env vars injected before Gradle can resolve dependencies (e.g. private artifact repos). Use
`--gradle-cmd`:

```bash
# Doppler secret injection
gradle-graph . --gradle-cmd "doppler run -- ./gradlew"

# AWS CodeArtifact or custom wrapper
gradle-graph . --gradle-cmd "./scripts/setup-env-then-gradlew.sh"
```

---

## Testing the MVP

### 1. Verify the build & unit tests

```bash
pnpm install
pnpm typecheck                 # all packages clean
pnpm test                      # 125 CLI + 5 UI tests
pnpm build                     # produces packages/cli/dist + packages/cli/ui-dist
node packages/cli/dist/index.js --help   # smoke
```

### 2. Run against a real Gradle project

Pick any Gradle project with a working wrapper. Examples that work well:

- A Spring Boot starter (`spring init --dependencies=web,data-jpa demo`)
- Any Kotlin/JVM repo you have locally

```bash
node packages/cli/dist/index.js /path/to/gradle-project
```

What you should see:

- Terminal: `gradle-graph serving on http://127.0.0.1:7777`
- Browser auto-opens (skip with `--no-open`)
- Force-directed graph renders, modules in **teal**, direct deps in **blue**, transitives in **slate gray**
- **Top bar:** project name, configuration dropdown, search box, node/edge counts
- **Click a node:** right panel populates with description, license, repo, homepage, published date, configurations,
  in-degree, depth
- **Filter / search:** typing filters the graph; switching configuration narrows visibility
- **Empty selection:** right panel shows project summary (nodes / edges / conflicts / configurations)

### 3. Quick non-Gradle smoke (no Gradle needed)

Drive the UI against the dev server with mock data via `--json` to confirm the parser+model end of the pipeline:

```bash
# Inspect the wire format
node packages/cli/dist/index.js /path/to/gradle-project --json | jq '.meta'
node packages/cli/dist/index.js /path/to/gradle-project --json | jq '.elements.nodes | length'
```

### 4. Frontend dev (hot reload)

Two terminals:

```bash
# Terminal A: CLI on :7777 (serves /api/*; UI assets are also served from ui-dist)
pnpm --filter @gradle-graph/cli dev -- /path/to/gradle-project

# Terminal B: Vite on :5173 (proxies /api → :7777)
pnpm --filter @gradle-graph/ui dev
```

Open `http://localhost:5173`. Edits to Vue components hot-reload.

### 5. API spot checks

With the server running:

```bash
curl -s http://127.0.0.1:7777/api/health
curl -s http://127.0.0.1:7777/api/graph | jq '.meta'
curl -s http://127.0.0.1:7777/api/node/<group>:<artifact>:<version> | jq
```

Wire format: `specs/SPECS.md §7.2`.

### 6. What "good" looks like (acceptance signals)

- [ ] CLI exits 0 with `--help`
- [ ] `pnpm test` → 130 passing
- [ ] CLI run against a real project: graph renders within budget (cold parse + enrich, 250 nodes < 8s —
  `specs/SPECS.md §16`)
- [ ] Clicking a node populates the detail panel
- [ ] `--json` prints valid JSON; `jq '.elements.nodes | length' > 0`
- [ ] `--offline` works without internet (uses local Gradle cache POMs)
- [ ] `--port 8080` honored; `--no-open` suppresses browser

---

## Project layout

```
packages/
├── shared/   Wire-format types (Graph, Node, Edge, Metadata) — single source of truth
├── cli/      Adapters, enrichment, Fastify server, static handler
└── ui/       Vue 3 + Pinia + Cytoscape.js (fcose layout)
```

See `AGENTS.md` for working conventions and `specs/SPECS.md` for the full design.

---

## Scripts

| Script                                     | What                                               |
|--------------------------------------------|----------------------------------------------------|
| `pnpm install`                             | install workspace deps                             |
| `pnpm build`                               | shared → ui → embed UI dist into CLI → cli         |
| `pnpm test`                                | unit + component tests                             |
| `pnpm test:integration`                    | integration tests (gated by `INTEGRATION=1`)       |
| `pnpm typecheck`                           | builds shared, then `tsc --noEmit` across packages |
| `pnpm lint` / `pnpm format` / `pnpm check` | Biome v2                                           |

---

## Roadmap

`specs/PLAN.md` — phases 11–18 cover multi-config + conflict highlighting, `dependencyInsight` "why" panel, init-script
adapter, OSV advisories, license report, module-isolated views, static HTML export, Playwright E2E.
