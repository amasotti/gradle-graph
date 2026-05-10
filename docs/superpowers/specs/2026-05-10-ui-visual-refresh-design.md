# UI Visual Refresh Design

Date: 2026-05-10
Status: Approved for planning
Scope: UI-only visual refresh for the existing graph experience

## Goal

Refresh the current UI so the live application feels closer to the quality and atmosphere of the README banner. The main problem is not missing functionality. The main problem is that the current graph canvas and surrounding UI look plain, flat, and generic compared with the project identity already established in `docs/banner.svg`.

This phase does not add major new product features from phases 11 or 12. It focuses on visual quality, graph readability, and a more intentional desktop-first experience.

## Decisions Already Made

- Desktop-first is the correct target. This is a local Gradle CLI companion, not a mobile product.
- The graph remains the hero. The layout should stay graph-dominant rather than panel-dominant.
- Labels stay visible on all nodes by default.
- Search and filtering by package name or substring remain part of the experience in this phase.
- The chosen visual direction is "Neon Observatory".

## Non-Goals

- No dependency insight "why" panel in this phase.
- No multi-config redesign beyond visual treatment of the existing controls.
- No wire format changes.
- No changes to the extraction, enrichment, or server pipeline unless required by UI rendering.
- No speculative parser, adapter, or graph-model refactors.

## Design Direction

The refresh should translate the banner language into the product UI:

- dark field instead of white application chrome
- subtle grid or atmospheric background behind the graph
- glowing node treatment with depth and hierarchy
- monospaced graph labels and technical accents
- stronger visual separation between direct, transitive, module, conflict, and outdated nodes
- lighter, glassier supporting surfaces so the graph remains dominant

The result should feel like a graph instrument panel rather than a CRUD dashboard.

## UX Outcomes

After the refresh, a user opening the app should perceive:

- the graph as the primary surface within one second
- a clear visual hierarchy between modules, important dependencies, and long-tail nodes
- visible search and filter controls that do not visually overpower the canvas
- a detail panel that is useful but secondary
- conflict and outdated states that read as intentional signals rather than ad hoc borders

## Scope of Changes

### 1. App Shell

Rework the application shell into a desktop-first composition:

- full-height dark canvas background
- floating top control bar instead of a flat white header strip
- right-side inspector retained, but visually lighter and partially translucent
- compact legend integrated into the main experience instead of a heavy footer bar

The shell should optimize for wide screens. It does not need to spend space protecting a small-screen mobile layout.

### 2. Graph Canvas

Refresh the Cytoscape presentation layer while keeping current graph behavior intact:

- dark observatory-style canvas background
- softened, lower-contrast edges with better layering behind nodes
- node fills that borrow from the banner palette rather than using flat gray/teal/blue only
- glow or shadow treatment on key node classes
- selected path and active node states that stand out clearly without washing out the rest of the graph
- better handling for dense labels through typography, contrast, text backgrounds, and spacing choices

The graph should remain readable when all labels are shown. This matters more than visual novelty.

### 3. Top Controls

The current top bar is functionally adequate but visually generic. Replace it with a floating observatory control cluster:

- project name and graph summary treated as a compact status header
- search input visually emphasized as a first-class control
- configuration filter preserved, but styled as a deliberate control rather than a default HTML form
- existing type filters either moved upward or visually harmonized with the new shell
- layout switching controls integrated into the same design language

Search behavior remains substring matching on package identifiers. This is a retention requirement, not an experiment.

### 4. Detail Panel

Keep the right inspector because it supports graph-dominant interaction well. Restyle it so it feels secondary to the graph:

- dark or translucent panel surface
- cleaner hierarchy between artifact name, group, version, metadata, and system facts
- clearer emphasis for outdated and conflict states
- project summary empty state that feels designed rather than placeholder-like

The panel should look like an instrument readout, not a white document sidebar.

### 5. Legend and Contextual Aids

The current footer legend consumes a full band of space while looking low-value. Replace it with a lighter contextual treatment:

- compact chips, pills, or floating legend cluster
- visual samples that match the actual node styling
- counts only where they add real value, such as outdated nodes

The legend should support the graph, not frame the whole application.

## Information Architecture

Primary surface:

- graph canvas

Secondary surfaces:

- floating controls
- right inspector
- compact legend

This ordering should be visible both spatially and visually. Supporting controls should not compete with the graph for attention.

## Technical Approach

Implementation should stay within the existing UI architecture:

- `App.vue` for shell composition
- `GraphCanvas.vue` for canvas overlays and layout controls
- `FilterBar.vue` for the top control cluster
- `DetailPanel.vue` for inspector refresh
- `Legend.vue` for contextual legend restyle or relocation
- `useCytoscape.ts` for graph styling and interaction presentation

Avoid introducing a large new component system or external design dependency. This is a focused product polish pass on the current Vue and Tailwind setup.

## Expected Code Changes

Likely work areas:

- reorganize layout containers in `App.vue`
- redesign control markup and classes in `FilterBar.vue`
- redesign inspector markup and classes in `DetailPanel.vue`
- refactor `Legend.vue` into a lighter visual aid
- update Cytoscape stylesheet rules and possibly layout tuning in `useCytoscape.ts`
- add or refine supporting utility classes in UI styles if needed

No shared type changes are expected.

## Constraints

- Keep current search/filter behavior working.
- Keep all node labels visible by default.
- Preserve current selection behavior and detail loading behavior.
- Do not make the graph feel slower or more cluttered in dense cases.
- Do not change the API contract.
- Do not introduce mobile-first constraints that compromise the desktop layout.

## Risks

### Label Density

Showing labels on all nodes can make a richer visual treatment collapse into noise. The implementation must prioritize label legibility over decorative effects.

### Over-Styling

The "Neon Observatory" direction can become theatrical and reduce clarity. The implementation should keep the graph atmospheric, but the chrome restrained.

### Contrast Problems

Dark themes often hide edges, metadata, and secondary text. The final palette must preserve readability for long work sessions.

## Testing and Validation

This phase needs both functional and experiential validation:

- existing component tests should keep passing after markup changes
- add or update UI tests only where behavior changes
- run `pnpm typecheck`
- run `pnpm test`
- verify the refreshed UI against a real Gradle project, not only test fixtures
- verify that search still filters by package substring as before
- verify that selected-node inspection remains stable
- verify that all-node labels remain readable on a realistically dense graph

## Why Phase 11 and 12 Are Deferred

Phase 11 and 12 are not rejected. They are deferred because the current product gap is presentation quality, not workflow depth. Adding conflict-focus logic or dependency insight on top of a visually weak graph would improve capability without addressing the first impression problem already visible in the README-to-app comparison.

Once the visual refresh lands, the next planning step can evaluate:

- whether conflict-focused filtering from phase 11 now feels worth adding
- whether the detail panel has enough clarity to justify phase 12 insight content

## Recommended Next Plan

The implementation plan should break this work into a small number of UI-focused tasks:

1. Shell and layout refresh
2. Cytoscape visual restyle
3. Control, legend, and inspector restyle
4. Verification against a real Gradle project

That sequencing keeps the graph visible early and reduces the risk of spending time polishing supporting chrome before the canvas itself improves.
