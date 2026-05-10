# gradle-graph

[![CI](https://github.com/amasotti/gradle-graph/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/amasotti/gradle-graph/actions/workflows/ci.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A520-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/pnpm-workspace-f69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

<p align="center">
  <img src="docs/banner.svg" alt="gradle-graph banner" width="100%"/>
</p>

Interactive dependency graph for Gradle projects — runs locally, opens in your browser, exits when you're done.

Point it at any Gradle project:

```bash
gradle-graph /path/to/your/gradle/project
```

It runs `./gradlew :module:dependencies`, enriches each dependency with metadata from deps.dev / Maven Central, and serves a force-directed graph at `http://127.0.0.1:7777`. Click a node for version info, licenses, and whether you're behind.

No sign-up. No telemetry. Nothing leaves your machine except metadata lookups to deps.dev.

---

## Requirements

- Node.js ≥ 20, pnpm 11 (`corepack enable`)
- A Gradle project with a working `./gradlew` (Gradle 8+ assumed)

---

## Quickstart

```bash
pnpm install && pnpm build
node dist/cli/index.js /path/to/your/gradle/project
```

Browser opens automatically. `Ctrl-C` stops the server.

---

## Options

```
gradle-graph [path] [options]

  -c, --config <name...>    Gradle configurations (default: runtimeClasspath)
  -m, --module <name...>    Limit to specific modules
  --port <number>           Server port (auto-increments 7777–7799 if taken)
  --no-open                 Don't open browser
  --no-cache                Bypass enrichment cache
  --offline                 Skip network calls (local Gradle cache only)
  --gradle-cmd <cmd>        Replace ./gradlew (see below)
  --gradle-args <args>      Extra args forwarded to gradlew
  --json                    Print Cytoscape JSON to stdout, skip server
  -v, --verbose             Debug logs
```

Project-level defaults go in `.gradle-graph.json` or `.gradle-graph.yml` at the project root. CLI flags override.

### Configurations worth knowing

| Configuration | Shows |
|---|---|
| `runtimeClasspath` | What ships at runtime _(default)_ |
| `compileClasspath` | Compile-time only — excludes runtime-only libs |
| `testRuntimeClasspath` | Runtime + test deps (JUnit, Testcontainers, …) |
| `testCompileClasspath` | Test compile surface; useful for auditing test API leaks |
| `annotationProcessor` | Kapt/APT processors — often surprisingly large |

Pass multiple at once; the UI lets you switch between them:

```bash
gradle-graph . -c runtimeClasspath testRuntimeClasspath
```

### Private repos / secrets

```bash
gradle-graph . --gradle-cmd "doppler run -- ./gradlew"
gradle-graph . --gradle-cmd "./scripts/ci-gradlew.sh"
```

---

## The graph

Nodes are sized by **in-degree** — how many other dependencies pull this one in. Visual encoding:

| Style | Meaning |
|---|---|
| Gray | External dependency |
| Teal / rounded | Your own Gradle module |
| Yellow dashed border | Outdated (newer version available) |
| Orange solid border | Version conflict |

**Filters** — narrow by configuration, text search, or type (direct / transitive / conflict / outdated).

**Detail panel** — click any node: version, licenses, description, repo link, publish date.

---

## Development

```bash
# Two terminals
pnpm --filter @gradle-graph/cli dev -- ./path/to/gradle-project  # API on :7777
pnpm --filter @gradle-graph/ui dev                               # Vite on :5173

pnpm typecheck
pnpm test
pnpm test:integration   # requires INTEGRATION=1
pnpm build              # shared → cli → ui; assembled into dist/cli + dist/ui
pnpm build:bun          # standalone Bun-compiled binary in artifacts/
pnpm lint && pnpm format
```

API spot checks while the server is running:

```bash
curl -s http://127.0.0.1:7777/api/health
curl -s http://127.0.0.1:7777/api/graph | jq '.meta'
curl -s "http://127.0.0.1:7777/api/node/com.example:lib:1.0" | jq
```

---

## Project layout

```
packages/
├── shared/   TypeScript types — single source of truth
├── cli/      Gradle adapter, enrichment pipeline, Fastify server
└── ui/       Vue 3 + Pinia + Cytoscape.js (fcose layout)
```

For the full design: [`docs/architecture.md`](docs/architecture.md) · [`SPECS.md`](SPECS.md)

---

> **Status:** MVP (v0.1). Core pipeline is stable. Roadmap in `SPECS.md §18`.
