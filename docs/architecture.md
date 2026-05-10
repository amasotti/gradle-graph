# Architecture

`gradle-graph` is a local-only tool: no server, no accounts, no telemetry. 
It runs one pipeline per invocation, serves the result in a local browser session, and exits when you close it. The only outbound traffic is to `deps.dev` for dependency metadata — and that is skippable with `--offline`.

---

## Packages

Three packages in a pnpm workspace:

| Package | Role |
|---|---|
| `@gradle-graph/shared` | TypeScript type definitions only — the single source of truth for all data shapes. No runtime code. |
| `@gradle-graph/cli` | The executable: Gradle invocation, parsing, enrichment, Fastify HTTP server, static file serving. |
| `@gradle-graph/ui` | Vue 3 SPA: Cytoscape.js canvas, filters, detail panel. Bundled into the CLI at build time. |

Cross-package imports: `@gradle-graph/shared` only. Within a package: relative. The UI has no knowledge of Gradle; the CLI has no Vue components. Shared types are the contract.

---

## End-to-End Pipeline

```mermaid
flowchart TD
    A([gradle-graph /path/to/project]) --> B[Parse CLI args + config file]
    B --> C[GradleTextAdapter\nspawns gradlew :module:dependencies\nper module × configuration]
    C --> D[Text parser\nbuilds RawGraph\nnodes + edges + warnings]
    D --> E[Graph builder\nBFS depth · in-degree · dedup]
    E --> F[Enrichment pipeline\n8 concurrent · per non-module node]
    F --> G[toCytoscape\nCytoscapeGraph wire format]
    G --> H[Fastify server on :7777]
    H --> I[Browser opens]
    I --> J[Vue SPA fetches /api/graph]
    J --> K[Cytoscape renders\nfcose layout]
    K --> L([User interacts\nfilters · selects nodes · changes layout])
    L --> M[/api/node/:id\nnode detail on click]

    style F fill:#1e3a5f,color:#e2e8f0
    style H fill:#1e3a5f,color:#e2e8f0
```

Each stage is strictly sequential. The server starts only after enrichment completes; the UI is read-only after that.

---

## The Adapter Pattern

All Gradle extraction goes through `DependencySource` (`packages/cli/src/adapters/types.ts`):

```typescript
interface DependencySource {
  name: string
  isAvailable(projectPath: string): Promise<boolean>
  extract(opts: ExtractOpts): Promise<RawGraph>
}
```

The only current implementation is `GradleTextAdapter`, which shells out to `gradlew :module:dependencies --console=plain` and parses the tree output line by line. Parser lives in `gradle-text.ts`; every behaviour change requires a fixture in `packages/cli/tests/fixtures/`.

New adapters (e.g. an init-script adapter for faster extraction) slot in behind this interface without touching the enrichment, server, or UI layers.

---

## Enrichment Chain

Enrichment runs after parsing, before the server starts. Each non-module node goes through a waterfall of four sources. The first hit wins; failures fall through. Enrichment errors never crash the pipeline — a node can always end at `{ status: 'unavailable' }`.

```mermaid
flowchart LR
    N([node: group:artifact:version]) --> A

    A{Disk cache\n~/.cache/gradle-graph/\ng/a/v.json} -->|hit| Z([done])
    A -->|miss| B

    B{Local Gradle POM\n~/.gradle/caches/\nmodules-2/...} -->|found| W[write cache]
    B -->|not found| C
    W --> Z

    C{deps.dev API\nmetadata + latest version} -->|ok| V[write cache]
    C -->|unavailable / offline| D
    V --> Z

    D{Maven Central POM\nrepo1.maven.org} -->|ok| U[write cache]
    D -->|unavailable| E([status: unavailable])
    U --> Z

    style A fill:#1e3a5f,color:#e2e8f0
    style B fill:#1e3a5f,color:#e2e8f0
    style C fill:#1e3a5f,color:#e2e8f0
    style D fill:#1e3a5f,color:#e2e8f0
```

**Concurrency:** `p-limit(8)` — 8 nodes in-flight at once. All network calls time out at 10 seconds.

**Cache files** are JSON at `~/.cache/gradle-graph/<group>/<artifact>/<version>.json`. They never expire (GAV is immutable in Maven Central). Invalidation is by bumping `_v` in the schema. Latest-version lookups (`_latest.json`) have a 24-hour TTL.

---

## Wire Format

`GET /api/graph` returns a `CytoscapeGraph` — the only API contract between CLI and UI:

```typescript
interface CytoscapeGraph {
  elements: {
    nodes: Array<{ data: CytoscapeNodeData }>
    edges: Array<{ data: CytoscapeEdgeData }>
  }
  meta: CytoscapeGraphMeta
}

interface CytoscapeNodeData {
  id: string              // "group:artifact:version"
  label: string           // artifact name (short)
  group: string
  artifact: string
  version: string
  isModule: boolean
  hasConflict: boolean    // version conflict detected by Gradle
  isOutdated: boolean     // latestVersion > version
  depth: number           // BFS depth from roots
  configurations: string[]
  weight: number          // in-degree; drives node sizing in UI
}
```

`toCytoscape()` in `packages/cli/src/model/graph.ts` is the only place that touches this conversion. Breaking changes here require a schema version bump and a UI compatibility check (see `SPECS.md §7.2`).

`GET /api/node/:id` returns a `GraphNode` (the full enriched internal model) for the detail panel. This is fetched lazily on node click, not included in the initial payload.

---

## Cytoscape Integration

The UI wraps Cytoscape in a single composable (`useCytoscape.ts`) with three responsibilities:

1. **Lifecycle** — `cy` is recreated when the dataset changes; reused when only filters change. Visibility is toggled via `display: none` (never element removal).
2. **Layout** — `fcose` (force-directed) is the default. `concentric` and `breadthfirst` are available. Layout is re-triggered explicitly, not on every state change.
3. **Selection** — tap a node → `store.selectNode(id)` → fetch `/api/node/:id` → populate `DetailPanel`. Tap background → deselect.

Node sizing: `Math.sqrt(weight) * 8 + 12` (px). Weight = in-degree. High-fan-out nodes are visually larger.

Visual encoding:

| Style | Meaning |
|---|---|
| Gray circle | External dependency |
| Teal rounded | Gradle module (your own code) |
| Blue border | Direct dependency (depth 1) |
| Yellow dashed border | Outdated (newer version available) |
| Orange solid border | Version conflict |

---

## Filtering

`useFilters.ts` computes `visibleIds: Set<string>` from three independent predicates. All three must pass:

1. **Configuration** — node must declare the active configuration (or no config filter is set).
2. **Search** — `group:artifact` contains the query string (case-insensitive).
3. **Type** — one of: `module`, `direct` (depth 1), `transitive` (depth > 1), `conflict`, `outdated`.

`visibleIds` is passed to `useCytoscape`, which applies `display: none` to hidden nodes. Edges whose source or target is hidden are hidden automatically by Cytoscape.

---

## Key Files

```
packages/shared/src/types.ts              All shared interfaces
packages/cli/src/adapters/types.ts        DependencySource contract
packages/cli/src/adapters/gradle-text.ts  Text parser (fixture-tested)
packages/cli/src/adapters/gradle-insight.ts  Per-node "why" insight (on demand)
packages/cli/src/enrichment/             Enrichment pipeline + cache I/O
packages/cli/src/model/graph.ts          Graph construction + toCytoscape()
packages/cli/src/server/routes.ts        /api/* handlers
packages/cli/src/util/exec.ts            Gradle process spawning (always go through this)
packages/ui/src/composables/useCytoscape.ts  Cytoscape lifecycle + layout
packages/ui/src/composables/useFilters.ts    Filter logic → visibleIds
packages/ui/src/stores/graph.ts          Pinia store: graph state + node detail
packages/ui/src/api/client.ts            Fetch wrappers for /api/*
```

---

## Design Constraints (v1)

These are not limitations to work around — they are explicit scope decisions:

- **External dependencies only.** No module-to-module graph. `isModule` nodes exist in the graph as anchor points but carry no metadata.
- **In-memory only.** No database. State lives in the CLI process for the duration of the session.
- **Single SPA.** No routing, no SSR, no multi-page app.
- **One layout library.** `cytoscape-fcose` only. If layout behaviour needs to change, change it; don't add a second library.
- **No hosted mode.** The server binds to `127.0.0.1` only.
