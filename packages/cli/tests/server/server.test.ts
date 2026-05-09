import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createServer,
  PORT_RANGE_END,
  PORT_RANGE_START,
  startServer,
} from '../../src/server/server.js'

describe('startServer', () => {
  const apps: Array<Awaited<ReturnType<typeof createServer>>> = []

  beforeEach(() => {
    apps.length = 0
  })

  afterEach(async () => {
    for (const app of apps) {
      await app.close().catch(() => undefined)
    }
  })

  function track<T extends ReturnType<typeof createServer>>(app: T): T {
    apps.push(app)
    return app
  }

  it('binds to the preferred port when free', async () => {
    const app = track(createServer())
    const port = await startServer(app, { port: PORT_RANGE_START })
    expect(port).toBe(PORT_RANGE_START)
  })

  it('auto-increments past EADDRINUSE within range', async () => {
    const first = track(createServer())
    const firstPort = await startServer(first, { port: PORT_RANGE_START })

    const second = track(createServer())
    const secondPort = await startServer(second, { port: firstPort })

    expect(secondPort).toBe(firstPort + 1)
  })

  it('binds to an explicit port outside the auto-discover range', async () => {
    // Pick a high port unlikely to collide on a dev machine.
    const explicitPort = 19_777
    const app = track(createServer())
    const port = await startServer(app, { port: explicitPort, explicit: true })
    expect(port).toBe(explicitPort)
  })

  it('explicit mode does NOT scan the range — second listener fails', async () => {
    const explicitPort = 19_778
    const first = track(createServer())
    await startServer(first, { port: explicitPort, explicit: true })

    const second = track(createServer())
    await expect(
      startServer(second, { port: explicitPort, explicit: true })
    ).rejects.toThrow(/EADDRINUSE/)
  })

  it('throws a clear error when no port is free in the discovery range', async () => {
    // Saturate the entire 7777-7799 range, then try one more.
    const range = PORT_RANGE_END - PORT_RANGE_START + 1
    for (let i = 0; i < range; i++) {
      const app = track(createServer())
      await startServer(app, { port: PORT_RANGE_START })
    }
    const overflow = track(createServer())
    await expect(startServer(overflow, { port: PORT_RANGE_START })).rejects.toThrow(
      /No free port in range/
    )
  }, 20_000)
})
