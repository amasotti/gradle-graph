import type { CytoscapeGraph, DependencyInsightReport, GraphNode } from '@gradle-graph/shared'

export class ApiError extends Error {
  status: number
  detail?: string
  constructor(status: number, message: string, detail?: string) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { accept: 'application/json' } })
  if (!res.ok) {
    let detail: string | undefined
    try {
      const body = (await res.json()) as { title?: string; detail?: string }
      detail = body.detail
      throw new ApiError(res.status, body.title ?? res.statusText, detail)
    } catch (err) {
      if (err instanceof ApiError) throw err
      throw new ApiError(res.status, res.statusText)
    }
  }
  return (await res.json()) as T
}

export function fetchGraph(): Promise<CytoscapeGraph> {
  return getJson<CytoscapeGraph>('/api/graph')
}

export function fetchNode(id: string): Promise<GraphNode> {
  return getJson<GraphNode>(`/api/node/${encodeURIComponent(id)}`)
}

export function fetchInsight(id: string, cfg: string): Promise<DependencyInsightReport> {
  const params = new URLSearchParams({ cfg })
  return getJson<DependencyInsightReport>(`/api/insight/${encodeURIComponent(id)}?${params}`)
}
