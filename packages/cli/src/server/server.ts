import { type FastifyBaseLogger, type FastifyInstance, fastify } from 'fastify'
import { logger } from '../util/logger.js'

export const PORT_RANGE_START = 7777
export const PORT_RANGE_END = 7799

export function createServer(): FastifyInstance {
  return fastify({ loggerInstance: logger as unknown as FastifyBaseLogger })
}

export async function startServer(
  app: FastifyInstance,
  preferredPort: number = PORT_RANGE_START
): Promise<number> {
  const start = Math.max(PORT_RANGE_START, preferredPort)
  for (let port = start; port <= PORT_RANGE_END; port++) {
    try {
      await app.listen({ port, host: '127.0.0.1' })
      return port
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'EADDRINUSE') {
        logger.debug({ port }, 'port in use, trying next')
        continue
      }
      throw err
    }
  }
  throw new Error(
    `No free port in range ${PORT_RANGE_START}-${PORT_RANGE_END}. Free a port or pass --port <n>.`
  )
}

export function attachShutdown(app: FastifyInstance): void {
  const close = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'shutting down')
    await app.close()
    process.exit(0)
  }
  process.once('SIGINT', () => void close('SIGINT'))
  process.once('SIGTERM', () => void close('SIGTERM'))
}
