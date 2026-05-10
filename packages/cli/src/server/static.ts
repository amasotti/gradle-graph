import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import staticPlugin from '@fastify/static'
import type { FastifyInstance } from 'fastify'
import { logger } from '../util/logger.js'
import { EMBEDDED_UI_BUNDLE } from './ui-embedded.generated.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const DEFAULT_HOME_DIR = homedir()
const EXTRACTION_MARKER = '.gradle-graph-ui-ready'

export interface EmbeddedUiFile {
  relativePath: string
  contentsBase64: string
}

export interface EmbeddedUiBundle {
  buildId: string
  files: ReadonlyArray<EmbeddedUiFile>
}

export function hasEmbeddedUi(bundle: EmbeddedUiBundle = EMBEDDED_UI_BUNDLE): boolean {
  return bundle.files.length > 0
}

export function embeddedUiCacheDir(
  bundle: EmbeddedUiBundle = EMBEDDED_UI_BUNDLE,
  homeDir = DEFAULT_HOME_DIR
): string | null {
  if (!hasEmbeddedUi(bundle)) return null
  return join(homeDir, '.cache', 'gradle-graph', 'ui', bundle.buildId)
}

export function ensureEmbeddedUi(
  bundle: EmbeddedUiBundle = EMBEDDED_UI_BUNDLE,
  homeDir = DEFAULT_HOME_DIR
): string | null {
  const cacheDir = embeddedUiCacheDir(bundle, homeDir)
  if (cacheDir === null) return null

  const markerPath = join(cacheDir, EXTRACTION_MARKER)
  if (existsSync(markerPath)) return cacheDir

  mkdirSync(cacheDir, { recursive: true })
  for (const file of bundle.files) {
    const outPath = join(cacheDir, file.relativePath)
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, Buffer.from(file.contentsBase64, 'base64'))
  }
  writeFileSync(markerPath, bundle.buildId)
  return cacheDir
}

export function uiDistCandidates(baseDir = HERE): string[] {
  return [
    resolve(baseDir, '../../ui'),
    resolve(baseDir, '../../ui-dist'),
    resolve(baseDir, '../../../ui/dist'),
    resolve(baseDir, '../../../../packages/ui/dist'),
  ]
}

export function findUiDist(
  baseDir = HERE,
  bundle: EmbeddedUiBundle = EMBEDDED_UI_BUNDLE,
  homeDir = DEFAULT_HOME_DIR
): string | null {
  const embeddedRoot = ensureEmbeddedUi(bundle, homeDir)
  if (embeddedRoot !== null) return embeddedRoot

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
