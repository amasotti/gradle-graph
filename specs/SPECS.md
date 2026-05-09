# gradle-graph — Specification

## 1. Purpose

`gradle-graph` is a TypeScript CLI tool that produces an interactive, browser-based visualization of the **external
dependency graph** of a Gradle project. It targets Gradle/Kotlin projects specifically (not a generic build-system tool)
and prioritizes a Radar-style force-directed UI with rich on-click metadata over static or text-based output.

**Out of scope (v1):**

- Module-only graphs (modules appear as roots; intra-module relationships are not the focus)
- Non-Gradle build systems (Maven, sbt, npm)
- Persistent server / multi-user mode
- Authentication, sharing links, or hosted deployment

**In scope (v1):**

- Parse Gradle dependency output for one or more configurations
- Enrich each external dependency node with metadata (license, repo, description)
- Spawn a local Vite-served Vue 3 dashboard with a Cytoscape canvas and a detail side panel
- Adapter pattern for data sources (text parser primary, init-script adapter as v1.1 stretch)
- Per-node "why is this here?" lookup powered by `dependencyInsight`

## 2. User flow

```
$ npx gradle-graph ./my-spring-project

[gradle-graph] Detected Gradle project at /home/toni/code/my-spring-project
[gradle-graph] Running ./gradlew :dependencies --configuration runtimeClasspath
[gradle-graph] Parsed 247 nodes, 612 edges from runtimeClasspath
[gradle-graph] Enriching metadata via deps.dev (cached: 180, fetched: 67)
[gradle-graph] Server ready on http://localhost:7777
[gradle-graph] Opening browser...
```

The browser opens. The user sees a force-directed graph. Clicking a node opens the detail panel. Filters in the top bar
allow toggling configurations, hiding test deps, highlighting version conflicts. Closing the browser does not stop the
server; `Ctrl-C` in the terminal does.

## 3. Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│  CLI (Node.js + TypeScript)                                      │
│                                                                  │
│  ┌────────────┐   ┌──────────────┐   ┌────────────────────────┐  │
│  │  adapters/ │──▶│ enrichment/  │──▶│       server/          │  │
│  │            │   │              │   │  (Fastify, port 7777)  │  │
│  │ - text     │   │ - deps.dev   │   │                        │  │
│  │ - insight  │   │ - pom-cache  │   │  GET  /api/graph       │  │
│  │ - init.kts │   │ - cache fs   │   │  GET  /api/node/:id    │  │
│  │   (v1.1)   │   │              │   │  GET  /api/insight/:id │  │
│  └────────────┘   └──────────────┘   │  GET  /  (static UI)   │  │
│                                       └────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                                                ▲
                                                │ HTTP
                                                ▼
┌──────────────────────────────────────────────────────────────────┐
│  Frontend (Vue 3 + Vite + Cytoscape.js)                          │
│                                                                  │
│  - Cytoscape canvas (fcose layout)                               │
│  - Top bar: configuration filter, search, conflict toggle        │
│  - Right side panel: selected node detail                        │
│  - Bottom legend: color/size encoding                            │
└──────────────────────────────────────────────────────────────────┘
```

**Process model:**

- Single Node process. CLI extracts → enriches → serves. No background workers in v1.
- Frontend is built with Vite into `dist/ui/` and served as static assets by Fastify in production. In dev, Vite runs on
  `:5173` and proxies `/api/*` to `:7777`.
- Bundled distribution: `pnpm build` produces a single npm package containing the compiled CLI + the bundled UI assets.
  `npx gradle-graph` works without separate install.

## 4. Repository layout

```
gradle-graph/
├── package.json
├── tsconfig.json
├── README.md
├── SPECS.md
├── AGENTS.md
├── pnpm-workspace.yaml
└── packages/
    ├── shared/
    │   └── src/types.ts                  Shared TS types (Graph, Node, Edge, Metadata)
    ├── cli/
    │   ├── package.json
    │   ├── src/
    │   │   ├── index.ts                  CLI entry, commander.js
    │   │   ├── adapters/
    │   │   │   ├── types.ts              DependencySource interface
    │   │   │   ├── gradle-text.ts        Parses ./gradlew dependencies
    │   │   │   ├── gradle-insight.ts     Per-node dependencyInsight
    │   │   │   └── gradle-init-script.ts (v1.1) Init-script JSON adapter
    │   │   ├── enrichment/
    │   │   │   ├── deps-dev.ts           https://api.deps.dev client
    │   │   │   ├── pom-cache.ts          ~/.gradle/caches/.../pom reader
    │   │   │   ├── cache.ts              ~/.cache/gradle-graph/<g>/<a>/<v>.json
    │   │   │   └── enricher.ts           Orchestrates: cache → POM → deps.dev
    │   │   ├── server/
    │   │   │   ├── server.ts             Fastify setup, port discovery
    │   │   │   ├── routes.ts             /api/* handlers
    │   │   │   └── static.ts             Serves UI assets
    │   │   ├── model/
    │   │   │   ├── graph.ts              GraphNode, GraphEdge, Graph types
    │   │   │   └── coords.ts             GAV (group:artifact:version) helpers
    │   │   └── util/
    │   │       ├── gradle-detect.ts      Find ./gradlew, project name, modules
    │   │       ├── logger.ts             pino, structured logs
    │   │       └── exec.ts               spawn wrapper
    │   └── tests/
    │       ├── fixtures/                 Real `dependencies` outputs
    │       └── adapters/gradle-text.test.ts
    └── ui/
        ├── package.json
        ├── vite.config.ts
        ├── index.html
        └── src/
            ├── main.ts                   Vue 3 entry
            ├── App.vue
            ├── components/
            │   ├── GraphCanvas.vue       Cytoscape host
            │   ├── DetailPanel.vue       Right-hand node detail
            │   ├── FilterBar.vue         Top bar
            │   ├── Legend.vue
            │   └── SearchBox.vue
            ├── composables/
            │   ├── useGraphData.ts       Fetches /api/graph
            │   ├── useCytoscape.ts       Wraps cy instance lifecycle
            │   └── useFilters.ts         Filter state, derived view
            ├── stores/
            │   └── graph.ts              Pinia store
            ├── api/
            │   └── client.ts             Typed fetch wrappers
            └── types/
                └── graph.ts              Re-exports from packages/shared
```

Monorepo via pnpm workspaces. The `shared` package keeps the wire-format types in one place so the UI never drifts from
the server.

## 5. Data extraction (adapters)

### 5.1 `DependencySource` interface

```typescript
export interface ExtractOpts {
    projectPath: string;
    configurations: string[];   // e.g. ['runtimeClasspath', 'testRuntimeClasspath']
    modules?: string[];         // null = all subprojects
    gradleArgs?: string[];      // pass-through extras
}

export interface RawGraph {
    modules: ModuleInfo[];
    nodes: RawNode[];           // unique by GAV across all configs
    edges: RawEdge[];
    warnings: Warning[];
}

export interface DependencySource {
    name: string;

    isAvailable(projectPath: string): Promise<boolean>;

    extract(opts: ExtractOpts): Promise<RawGraph>;
}
```

### 5.2 `GradleTextAdapter` (primary, v1)

Spawns: `./gradlew <module>:dependencies --configuration <cfg> --console=plain --no-daemon` per (module, configuration)
pair. Aggregates output.

**Parser rules:**

- Each section starts with `<configurationName> - <description>`.
- Tree lines match `^([| ]*)([+\\]---) (.+)$` where indent depth = count of `|   ` or `    ` prefixes before the
  connector.
- Coordinate line variants:
    - `group:artifact:version` — direct
    - `group:artifact:requested -> selected` — version override
    - `group:artifact -> selected` — version came from BOM/constraint
    - `group:artifact:version (*)` — subtree omitted (already shown earlier)
    - `group:artifact:version (c)` — constraint, not actual dep
    - `group:artifact:version (n)` — not resolved
    - `project :module-name` — project dependency (treated as module edge)
- `(*)`-truncated nodes: parser builds a `Map<GAV, Set<children GAV>>` from full expansions, then resolves truncations
  in a second pass.
- `(c)` lines are skipped (constraint info, not edges).
- Lines starting with `\---` are last children; `+---` are non-last children. Both are parsed identically; the
  box-drawing distinction matters only for indent inference.

**Stable across:** Gradle 6.x through 9.x. Snapshot tests cover Gradle 7, 8, 9 outputs.

**Failure modes the parser must handle:**

- `Could not resolve all dependencies for configuration` — emit a warning, skip that configuration.
- `No configuration matching ...` — warning, skip.
- Empty output for a configuration — log, continue.
- Unicode in artifact names (rare but exists) — UTF-8 throughout.

### 5.3 `GradleInsightAdapter` (per-node, v1)

Used **only on demand** when the user clicks a node and the UI calls `GET /api/insight/:id`. Spawns:

```
./gradlew <module>:dependencyInsight \
    --configuration <cfg> \
    --dependency <group:artifact> \
    --console=plain --no-daemon
```

Parses the output into a structured "why" tree showing which root dependencies pulled this node in and any
conflict-resolution reasons. Cached in-memory for the lifetime of the server process (key:
`<module>:<cfg>:<group:artifact>`).

### 5.4 `GradleInitScriptAdapter` (v1.1, deferred)

Ships an `init.gradle.kts` resource. Invocation:

```
./gradlew -I <path-to-bundled-init.gradle.kts> ggDumpGraph \
    -PggOutputFile=<temp-dir>/graph.json
```

The init script registers a `ggDumpGraph` task on `allprojects` that walks
`configurations[*].incoming.resolutionResult.root` and serializes the resolved graph to JSON. Provides:

- `requested` vs `selected` versions natively
- `selectionReason` enums (CONFLICT_RESOLUTION, FORCED, REQUESTED, etc.)
- No text parsing

**Trigger to ship:** when text-parser bug reports start citing edge cases that cleaner data would fix.

## 6. Metadata enrichment

### 6.1 Strategy

For each unique `group:artifact:version` produced by the adapter:

```
1. Check ~/.cache/gradle-graph/<group>/<artifact>/<version>.json
   ├─ hit (and not expired*) → done
   └─ miss → continue
2. Try local Gradle cache POM
   (~/.gradle/caches/modules-2/files-2.1/<group>/<artifact>/<version>/*.pom)
   ├─ found → parse, write cache, done
   └─ missing → continue
3. Fetch deps.dev:
   GET https://api.deps.dev/v3/systems/maven/packages/<group>:<artifact>/versions/<version>
   ├─ 200 → write cache, done
   └─ error → continue
4. Fetch Maven Central POM:
   https://repo1.maven.org/maven2/<group with / for .>/<artifact>/<version>/<artifact>-<version>.pom
   ├─ 200 → parse, write cache, done
   └─ 404 / network error → record `enrichment: { status: 'unavailable' }`
```

\* GAV is immutable in Maven Central, so cache TTL is effectively infinite. We invalidate on schema version bump only.

### 6.2 Metadata shape

```typescript
export interface NodeMetadata {
    description?: string;
    homepage?: string;
    repoUrl?: string;          // Best-effort: prefer scm.url, fallback url
    licenses: License[];
    publishedAt?: string;      // ISO date
    // v1.1
    advisories?: Advisory[];   // OSV-sourced, stretch
}

export interface License {
    name: string;
    url?: string;
    spdxId?: string;
}
```

### 6.3 Enrichment performance

- All enrichment runs in parallel with `p-limit` concurrency = 8.
- deps.dev is rate-limited (no published number, ~50 req/s observed safe). Concurrency cap of 8 stays well under.
- A 247-node Spring project: ~3s total enrichment cold, ~50ms warm.
- Failures are non-fatal. Nodes show "metadata unavailable" in the panel.

## 7. Graph data model

### 7.1 Internal model (server-side)

```typescript
export type NodeId = string;  // "group:artifact:version" canonical

export interface GraphNode {
    id: NodeId;
    group: string;
    artifact: string;
    requestedVersion?: string;   // From dependency declaration
    selectedVersion: string;     // After Gradle conflict resolution
    hasVersionConflict: boolean; // requested !== selected
    isModule: boolean;           // true for project: dependencies
    modules: string[];           // Which modules depend on this (root or transitive)
    configurations: string[];    // runtimeClasspath, testRuntimeClasspath, ...
    depth: number;               // Min distance from any root module
    metadata: NodeMetadata | { status: 'pending' | 'unavailable' };
}

export interface GraphEdge {
    source: NodeId;
    target: NodeId;
    configuration: string;
}

export interface Graph {
    projectName: string;
    generatedAt: string;
    modules: ModuleInfo[];
    nodes: GraphNode[];
    edges: GraphEdge[];
    warnings: Warning[];
}
```

### 7.2 Cytoscape format (wire format from `/api/graph`)

```json
{
  "elements": {
    "nodes": [
      {
        "data": {
          "id": "org.springframework:spring-core:6.1.2",
          "label": "spring-core",
          "group": "org.springframework",
          "version": "6.1.2",
          "isModule": false,
          "hasConflict": false,
          "depth": 2,
          "configurations": [
            "runtimeClasspath"
          ],
          "weight": 23
        }
      }
    ],
    "edges": [
      {
        "data": {
          "id": "e_0",
          "source": "...",
          "target": "...",
          "configuration": "runtimeClasspath"
        }
      }
    ]
  },
  "meta": {
    "projectName": "my-spring-project",
    "generatedAt": "2026-05-09T14:22:00Z",
    "configurations": [
      "runtimeClasspath",
      "testRuntimeClasspath"
    ],
    "warnings": []
  }
}
```

`weight` = in-degree, used for node sizing.

## 8. HTTP API

Server runs on first available port starting at 7777.

| Method | Path                                    | Purpose                                                      |
|--------|-----------------------------------------|--------------------------------------------------------------|
| GET    | `/api/graph`                            | Full graph (Cytoscape format), paginated only if >5000 nodes |
| GET    | `/api/node/:id`                         | Single node detail incl. full metadata                       |
| GET    | `/api/insight/:id?cfg=runtimeClasspath` | On-demand `dependencyInsight` "why" tree                     |
| GET    | `/api/health`                           | `{ status: 'ok' }`                                           |
| GET    | `/`                                     | Vue SPA                                                      |
| GET    | `/assets/*`                             | Vite static assets                                           |

Errors follow RFC 7807 problem+json:

```json
{
  "type": "https://gradle-graph/errors/insight-failed",
  "title": "dependencyInsight invocation failed",
  "status": 500,
  "detail": "...",
  "node": "org.springframework:spring-core:6.1.2"
}
```

## 9. Frontend (Vue 3 + Vite + Cytoscape)

### 9.1 Stack

- Vue 3 with `<script setup>` + Composition API
- TypeScript strict
- Vite for dev/build
- Pinia for global state (filters, selected node, raw graph)
- Cytoscape.js with `cytoscape-fcose` layout plugin
- Tailwind CSS for styling
- `lucide-vue-next` for icons

### 9.2 Layout

```
┌─────────────────────────────────────────────────────────────────────┐
│  FilterBar:  [⚙ Configurations ▾] [🔍 search]  [⚠ conflicts only ☐] │
├──────────────────────────────────────────────────────┬──────────────┤
│                                                       │              │
│                                                       │ DetailPanel  │
│         GraphCanvas                                   │              │
│         (Cytoscape, fcose)                            │  Selected:   │
│                                                       │  spring-core │
│                                                       │  6.1.2       │
│                                                       │              │
│                                                       │  License: …  │
│                                                       │  Repo: link  │
│                                                       │  Why? ▸      │
│                                                       │              │
├──────────────────────────────────────────────────────┴──────────────┤
│  Legend: ● module  ● direct dep  ● transitive  ⚠ version conflict   │
└─────────────────────────────────────────────────────────────────────┘
```

When no node is selected, the right panel shows project-level summary stats: total deps, configurations indexed,
conflicts found, license breakdown.

### 9.3 Node visual encoding

- **Color:** module (project) = teal; direct dep = blue; transitive = gray; conflict = orange overlay ring
- **Size:** `Math.sqrt(weight) * 8 + 12` px (in-degree based)
- **Label:** `artifact` only (group on hover); for modules, the module name
- **Edge:** thin gray line, opacity 0.4; on node hover, highlight 1-hop edges

### 9.4 Layout

`cytoscape-fcose` with parameters tuned for ~500 nodes:

```javascript
{
    name: 'fcose',
        quality
:
    'default',
        randomize
:
    false,
        animate
:
    false,           // Animation hurts on large graphs
        nodeRepulsion
:
    8000,
        idealEdgeLength
:
    80,
        edgeElasticity
:
    0.45,
        gravity
:
    0.25,
        packComponents
:
    true,
}
```

### 9.5 Filters

- **Configurations:** multi-select, AND logic (a node is shown if it appears in ≥1 selected configuration).
- **Search:** substring match on `group:artifact`, fuzzy match via `fuse.js` if perf allows. Selected match centers the
  camera and selects the node.
- **Conflicts only:** filter to nodes where `hasConflict === true` plus their immediate predecessors.
- **Module focus:** click a module node → option to "isolate" → graph is filtered to that module's transitive closure.

Filter state lives in Pinia. Cytoscape elements are not re-created on filter change; they're shown/hidden via
`.style('display', 'none')` for performance.

### 9.6 Detail panel content

When a node is selected:

```
spring-core
org.springframework — 6.1.2

Description: Spring Core (paragraph)

License: Apache-2.0
Repository: github.com/spring-projects/spring-framework  ↗
Homepage: spring.io  ↗
Published: 2023-12-21

Configurations: runtimeClasspath, testRuntimeClasspath
Depended on by: 23 nodes
Depth: 2

[ Show why this is here ]   ← triggers /api/insight/:id, expandable tree
```

When a node has a version conflict:

```
⚠ Version conflict
  Requested: 6.0.5
  Selected:  6.1.2  (by Gradle conflict resolution)
```

## 10. CLI

Built with `commander.js`. Usage:

```
gradle-graph [path] [options]

Arguments:
  path                       Path to Gradle project root (default: .)

Options:
  -c, --config <name...>     Gradle configurations to extract
                             (default: runtimeClasspath)
  -m, --module <name...>     Limit to specific modules (default: all subprojects)
  --port <number>            Server port (default: 7777, next free if taken)
  --no-open                  Do not open browser automatically
  --no-cache                 Bypass enrichment cache
  --offline                  Skip network enrichment (use Gradle cache POMs only)
  --adapter <name>           text | init-script (default: text)
  --gradle-args <args>       Extra args passed to gradle (quoted string)
  -v, --verbose              Verbose logs
  --json                     Print graph JSON to stdout instead of serving UI
  -h, --help                 Show help
```

`--json` mode is for scripting and CI usage (e.g. piping to `jq`). It does not start a server.

## 11. Configuration / config file

A `.gradle-graph.json` (or `.gradle-graph.yml`) at the project root, if present, supplies defaults:

```json
{
  "configurations": [
    "runtimeClasspath",
    "testRuntimeClasspath"
  ],
  "modules": [
    "app",
    "core"
  ],
  "adapter": "text",
  "enrichment": {
    "skipGroups": [
      "com.mycompany.internal"
    ]
  }
}
```

CLI flags override file settings.

## 12. Caching

- **Enrichment cache:** `~/.cache/gradle-graph/<group>/<artifact>/<version>.json`. One file per GAV. Schema-versioned at
  the top: `{ "_v": 1, ... }`. Bump invalidates.
- **Graph cache (v1.1):** an optional `--cache-graph` flag persists the parsed `RawGraph` to
  `<projectPath>/.gradle-graph/graph.json`. Useful when re-opening the UI without re-running Gradle. Hash key =
  `mtime(build.gradle.kts) + mtime(settings.gradle.kts) + configurations`.

## 13. Logging

- `pino` with `pino-pretty` in TTY mode.
- Levels: `trace` (parser internals), `debug` (HTTP, enrichment), `info` (CLI lifecycle), `warn` (recoverable: missing
  metadata, parser oddities), `error` (fatal).
- `--verbose` switches default level to `debug`.
- Log file: `~/.cache/gradle-graph/logs/<timestamp>.log` (rotated, last 5 kept).

## 14. Errors and degraded modes

| Scenario                             | Behavior                                                              |
|--------------------------------------|-----------------------------------------------------------------------|
| `./gradlew` not found                | Fatal. Suggest `gradle wrapper` or `--gradle <path>`.                 |
| Gradle execution fails               | Fatal. Print Gradle stderr verbatim, exit 1.                          |
| One configuration fails to resolve   | Warning. Other configurations proceed. UI shows warning banner.       |
| All configurations fail              | Fatal.                                                                |
| deps.dev unreachable                 | Degrade to local cache + Maven Central POM.                           |
| Maven Central unreachable            | Degrade to local Gradle cache POMs only.                              |
| All metadata sources unreachable     | Graph still renders. Detail panel shows "metadata unavailable".       |
| Port 7777 in use                     | Auto-increment to next free port up to 7799.                          |
| `dependencyInsight` fails for a node | Detail panel "Why?" section shows error inline, graph remains usable. |

## 15. Testing strategy

- **Unit tests** (vitest) for the text parser. Fixture-based: real `dependencies` outputs from Gradle 7, 8, 9, captured
  into `tests/fixtures/`. ~20 fixtures covering normal, BOM-driven, conflict-resolved, multi-module, project-dep cases.
- **Integration tests** (vitest + a small fixture Gradle project) for the full extract → enrich → serve pipeline. Runs
  Gradle for real; gated behind `INTEGRATION=1` env var.
- **Frontend component tests** (vitest + @vue/test-utils) for `DetailPanel`, `FilterBar`. Cytoscape canvas is not
  unit-tested (snapshot tests would be brittle).
- **E2E** (Playwright, v1.1) — one test that opens the UI on a fixture project, clicks a node, asserts the panel
  content.

CI runs unit + frontend tests on push, integration nightly.

## 16. Performance budgets

| Metric                         | Budget                           |
|--------------------------------|----------------------------------|
| Cold parse + enrich, 250 nodes | < 8s                             |
| Warm parse + enrich, 250 nodes | < 2s                             |
| First paint (UI) on 500 nodes  | < 1.5s                           |
| fcose layout, 500 nodes        | < 2s                             |
| fcose layout, 2000 nodes       | < 8s (acceptable; show progress) |
| Filter toggle latency          | < 100ms                          |
| Memory (server, 500 nodes)     | < 200MB                          |

If a project exceeds 5000 nodes, the UI shows a warning and offers an "aggregate by group" mode that collapses
same-group nodes into a single super-node.

## 17. Distribution

- Published to npm as `gradle-graph`.
- Single package, no separate UI package on npm. UI assets are pre-built into `dist/ui/`.
- Engine: `node >= 20`.
- Binary: `bin/gradle-graph` shim resolves to compiled `dist/cli/index.js`.
- Also publish a Docker image: `ghcr.io/<owner>/gradle-graph:latest`. Mount the project directory; pass-through Gradle
  execution requires the host's Gradle wrapper, so the Docker mode is "extract from already-generated `dependencies`text
  via stdin." Useful for CI, not for primary local use.

## 18. Roadmap

| Version | Scope                                                                                                   |
|---------|---------------------------------------------------------------------------------------------------------|
| 0.1.0   | Text adapter, deps.dev enrichment, single configuration, Cytoscape UI, detail panel without "why"       |
| 0.2.0   | Multi-configuration filtering, version-conflict highlighting, on-demand `dependencyInsight` "why" panel |
| 0.3.0   | Init-script adapter, OSV.dev advisory overlay, license aggregation report tab                           |
| 0.4.0   | Module-isolated views, "diff two graphs" mode for PR review, static export to standalone HTML           |
| 1.0.0   | Stable schema, documented adapter SDK for third-party adapters, full Playwright E2E suite               |

## 19. Open questions deferred to implementation

- Should `runtimeClasspath` be the default, or auto-detect (`runtimeClasspath` if Java/Kotlin, `releaseRuntimeClasspath`
  if Android)? — Likely both, with Android detection.
- Static HTML export format: single file with embedded JSON, or self-contained zip with assets? — Decide in 0.4.
- Gradle version-catalog integration (`libs.versions.toml`): worth surfacing alias names in the UI? — Probably yes,
  deferred to 0.3.
