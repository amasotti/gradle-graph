import type { CytoscapeGraph } from '@gradle-graph/shared'
import cytoscape, { type Core, type ElementDefinition, type LayoutOptions } from 'cytoscape'
// @ts-expect-error — no shipped types
import fcose from 'cytoscape-fcose'
import { onBeforeUnmount, type Ref, ref, watch } from 'vue'

export type LayoutName = 'fcose' | 'concentric' | 'breadthfirst'

let registered = false
function ensureRegistered(): void {
  if (registered) return
  cytoscape.use(fcose)
  registered = true
}

const STYLE: cytoscape.StylesheetStyle[] = [
  {
    selector: 'node',
    style: {
      'background-color': '#90a4ba',
      label: 'data(label)',
      'font-size': 10,
      'font-family': '"IBM Plex Mono", "SFMono-Regular", monospace',
      color: '#dbe7f3',
      'text-valign': 'bottom',
      'text-margin-y': 6,
      'text-outline-color': '#07111b',
      'text-outline-width': 3,
      width: 'data(size)',
      height: 'data(size)',
      'border-width': 1,
      'border-color': '#102235',
      // @ts-expect-error — valid Cytoscape props not in shipped types
      'shadow-blur': 10,
      'shadow-color': '#08111c',
      'shadow-opacity': 0.45,
      'shadow-offset-x': 0,
      'shadow-offset-y': 2,
    },
  },
  {
    selector: 'node[?isModule]',
    style: {
      'background-color': '#15803d',
      'border-color': '#86efac',
      shape: 'round-rectangle',
    },
  },
  {
    selector: 'node[depth <= 1][!isModule]',
    style: { 'background-color': '#2563eb', 'border-color': '#93c5fd' },
  },
  {
    selector: 'node[depth = 2]',
    style: { 'background-color': '#7c3aed', 'border-color': '#c4b5fd' },
  },
  {
    selector: 'node[?isOutdated]',
    style: { 'border-width': 2, 'border-color': '#facc15', 'border-style': 'dashed' },
  },
  {
    selector: 'node[?hasConflict]',
    style: { 'border-width': 3, 'border-color': '#fb923c', 'border-style': 'solid' },
  },
  {
    selector: 'node:selected',
    style: {
      'border-width': 3,
      'border-color': '#7dd3fc',
      // @ts-expect-error — valid Cytoscape props not in shipped types
      'shadow-blur': 18,
      'shadow-color': '#38bdf8',
      'shadow-opacity': 0.75,
      'shadow-offset-x': 0,
      'shadow-offset-y': 0,
    },
  },
  {
    selector: 'edge',
    style: {
      width: 1.2,
      'line-color': '#365069',
      'curve-style': 'bezier',
      'target-arrow-shape': 'triangle',
      'target-arrow-color': '#365069',
      opacity: 0.48,
    },
  },
  {
    selector: '.active-edge',
    style: {
      width: 2.4,
      'line-color': '#7dd3fc',
      'target-arrow-color': '#7dd3fc',
      opacity: 1,
    },
  },
  {
    selector: 'node.faded',
    style: {
      'background-opacity': 0.24,
      'text-opacity': 0.42,
      opacity: 0.32,
    },
  },
  {
    selector: 'edge.faded',
    style: { opacity: 0.08 },
  },
  {
    selector: '.hidden',
    style: { display: 'none' },
  },
]

function layoutOptions(name: LayoutName): LayoutOptions {
  switch (name) {
    case 'concentric':
      return {
        name: 'concentric',
        animate: false,
        concentric: (n: cytoscape.NodeSingular) => -((n.data('depth') as number) ?? 99),
        levelWidth: () => 1,
        minNodeSpacing: 30,
        avoidOverlap: true,
      } as unknown as LayoutOptions
    case 'breadthfirst':
      return {
        name: 'breadthfirst',
        animate: false,
        directed: true,
        spacingFactor: 1.1,
        avoidOverlap: true,
        padding: 20,
      } as LayoutOptions
    default:
      return {
        name: 'fcose',
        quality: 'default',
        randomize: false,
        animate: false,
        nodeRepulsion: 15000,
        idealEdgeLength: 120,
        edgeElasticity: 0.45,
        gravity: 0.2,
        nodeSeparation: 140,
        packComponents: true,
        tile: true,
        uniformNodeDimensions: false,
      } as unknown as LayoutOptions
  }
}

function nodeSize(weight: number): number {
  return Math.sqrt(weight) * 8 + 12
}

function toElements(graph: CytoscapeGraph): ElementDefinition[] {
  const els: ElementDefinition[] = []
  for (const n of graph.elements.nodes) {
    els.push({
      group: 'nodes',
      data: { ...n.data, size: nodeSize(n.data.weight) },
    })
  }
  for (const e of graph.elements.edges) {
    els.push({ group: 'edges', data: e.data })
  }
  return els
}

export interface UseCytoscapeOpts {
  container: Ref<HTMLElement | null>
  graph: Ref<CytoscapeGraph | null>
  visibleIds: Ref<Set<string>>
  onSelect: (id: string | null) => void
}

export function useCytoscape(opts: UseCytoscapeOpts) {
  ensureRegistered()
  const cy = ref<Core | null>(null)
  const currentLayout = ref<LayoutName>('fcose')

  function destroy(): void {
    if (cy.value !== null) {
      cy.value.destroy()
      cy.value = null
    }
  }

  function runLayout(name?: LayoutName): void {
    const instance = cy.value
    if (instance === null) return
    if (name !== undefined) currentLayout.value = name
    const visible = instance.elements().not('.hidden')
    visible.layout(layoutOptions(currentLayout.value)).run()
  }

  watch(
    [opts.container, opts.graph],
    ([container, graph]) => {
      destroy()
      if (container === null || graph === null) return
      const instance = cytoscape({
        container,
        elements: toElements(graph),
        style: STYLE,
        layout: layoutOptions(currentLayout.value),
        wheelSensitivity: 0.2,
      })
      instance.on('tap', 'node', (evt) => opts.onSelect(evt.target.id() as string))
      instance.on('tap', (evt) => {
        if (evt.target === instance) opts.onSelect(null)
      })
      cy.value = instance
    },
    { immediate: true, flush: 'post' }
  )

  watch(
    () => opts.visibleIds.value,
    (ids) => {
      const instance = cy.value
      if (instance === null) return
      instance.batch(() => {
        instance.nodes().forEach((n) => {
          if (ids.has(n.id())) n.removeClass('hidden')
          else n.addClass('hidden')
        })
        instance.edges().forEach((e) => {
          const visible = ids.has(e.source().id()) && ids.has(e.target().id())
          if (visible) e.removeClass('hidden')
          else e.addClass('hidden')
        })
      })
    }
  )

  function select(id: string | null): void {
    const instance = cy.value
    if (instance === null) return
    instance.batch(() => {
      instance.elements().unselect()
      instance.elements().removeClass('faded').removeClass('active-edge')
      if (id === null) return
      const node = instance.getElementById(id)
      if (node.length === 0) return
      node.select()
      const subtree = node.successors().union(node)
      instance.elements().difference(subtree).addClass('faded')
      subtree.edges().addClass('active-edge')
    })
    if (id !== null) {
      const node = instance.getElementById(id)
      if (node.length > 0) {
        instance.animate({ center: { eles: node }, zoom: 1.2 }, { duration: 300 })
      }
    }
  }

  onBeforeUnmount(destroy)
  return { cy, select, runLayout, currentLayout }
}
