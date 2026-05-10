import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import staticPlugin from '@fastify/static'
import type { FastifyInstance } from 'fastify'
import { logger } from '../util/logger.js'

const HERE = dirname(fileURLToPath(import.meta.url))

export function uiDistCandidates(baseDir = HERE): string[] {
  return [
    resolve(baseDir, '../../ui'),
    resolve(baseDir, '../../ui-dist'),
    resolve(baseDir, '../../../ui/dist'),
    resolve(baseDir, '../../../../packages/ui/dist'),
  ]
}

export function findUiDist(baseDir = HERE): string | null {
  const candidates = uiDistCandidates(baseDir)
  for (const p of candidates) {
    if (existsSync(p)) return p
  }
  return null
}

export interface StaticOpts {
  root?: string | null
}

export async function registerStatic(app: FastifyInstance, opts: StaticOpts = {}): Promise<void> {
  const root = opts.root === undefined ? findUiDist() : opts.root
  if (root === null) {
    logger.warn('UI dist not found; skipping static handler. Run `pnpm build` to enable.')
    app.get('/', async (_req, reply) => {
      reply
        .code(503)
        .header('content-type', 'text/plain')
        .send('UI assets not bundled. Build with `pnpm build` or use `vite dev`.')
    })
    return
  }

  await app.register(staticPlugin, { root, prefix: '/', wildcard: false })

  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/')) {
      reply.code(404).send({ status: 404, title: 'Not found' })
      return
    }
    reply.sendFile('index.html')
  })
}
