import type { ExtractOpts, RawGraph } from '@gradle-graph/shared'

export interface DependencySource {
  name: string
  isAvailable(projectPath: string): Promise<boolean>
  extract(opts: ExtractOpts): Promise<RawGraph>
}
