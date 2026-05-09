import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createServer } from '../../src/server/server.js'

describe('static handler', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'gg-static-'))
    mkdirSync(join(dir, 'assets'), { recursive: true })
    writeFileSync(join(dir, 'index.html'), '<html><body>SPA</body></html>')
    writeFileSync(join(dir, 'assets', 'app.js'), 'console.log(1)')
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('serves index.html for /, asset for /assets/*, SPA fallback for unknown route, JSON 404 for /api/*', async () => {
    const { registerStatic } = await import('../../src/server/static.js')

    const app = createServer()
    await registerStatic(app, { root: dir })
    await app.ready()

    const root = await app.inject({ method: 'GET', url: '/' })
    expect(root.statusCode).toBe(200)
    expect(root.body).toContain('SPA')

    const asset = await app.inject({ method: 'GET', url: '/assets/app.js' })
    expect(asset.statusCode).toBe(200)
    expect(asset.body).toContain('console.log(1)')

    const spa = await app.inject({ method: 'GET', url: '/some/route' })
    expect(spa.statusCode).toBe(200)
    expect(spa.body).toContain('SPA')

    const apiMiss = await app.inject({ method: 'GET', url: '/api/missing' })
    expect(apiMiss.statusCode).toBe(404)
    expect(apiMiss.headers['content-type']).toContain('application/json')

    await app.close()
  })

  it('returns 503 when UI dist is absent', async () => {
    const { registerStatic } = await import('../../src/server/static.js')

    const app = createServer()
    await registerStatic(app, { root: null })
    await app.ready()

    const res = await app.inject({ method: 'GET', url: '/' })
    expect(res.statusCode).toBe(503)
    await app.close()
  })
})
